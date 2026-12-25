-- Make "Require enrollment approval" work.
--
-- With visibility_settings.approval on, joining makes a request ('pending') that opens
-- nothing until the teacher accepts it. A student the teacher declined or removed
-- ('declined') cannot get back in with the link; only the teacher can let them in.
-- Existing enrollments are not changed.

-- ── Joining ─────────────────────────────────────────────────────────────────

-- Students of an institution's course belong to the institution. False if it ended their access.
CREATE OR REPLACE FUNCTION app_private.add_student_to_institution(p_institution_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
BEGIN
  IF p_institution_id IS NULL THEN
    RETURN true;
  END IF;
  INSERT INTO public.institution_memberships (institution_id, user_id, role, status, joined_at)
  VALUES (p_institution_id, p_student_id, 'student', 'active', now())
  ON CONFLICT (institution_id, user_id, role) DO NOTHING;
  RETURN EXISTS (
    SELECT 1 FROM public.institution_memberships m
    WHERE m.institution_id = p_institution_id AND m.user_id = p_student_id
      AND m.role = 'student' AND m.status = 'active'
  );
END;
$$;
REVOKE ALL ON FUNCTION app_private.add_student_to_institution(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Now says what came of it: 'active', 'pending' or 'declined'.
DROP FUNCTION IF EXISTS public.join_course(uuid, text);
CREATE FUNCTION public.join_course(p_course_id uuid, p_source text DEFAULT 'link')
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_user public.users%ROWTYPE;
  v_institution_id uuid;
  v_approval boolean;
  v_current text;
  v_next text;
BEGIN
  SELECT * INTO v_user FROM public.users u WHERE u.id = auth.uid();
  IF v_user.id IS NULL THEN
    RAISE EXCEPTION 'Sign in to join this course.' USING ERRCODE = '42501';
  END IF;

  SELECT c.institution_id, c.visibility_settings @> '{"approval": true}'::jsonb
  INTO v_institution_id, v_approval
  FROM public.courses c
  WHERE c.id = p_course_id
    AND c.teacher_id IS DISTINCT FROM v_user.id
    AND c.visibility_settings @> '{"visible": true, "enrollment": true}'::jsonb;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This course is not open for joining.' USING ERRCODE = '42501';
  END IF;

  SELECT e.status::text INTO v_current
  FROM public.enrollments e
  WHERE e.course_id = p_course_id AND e.student_id = v_user.id
  FOR UPDATE;
  IF v_current = 'declined' THEN
    RETURN v_current;
  END IF;
  v_next := CASE WHEN v_approval AND v_current IS DISTINCT FROM 'active' THEN 'pending' ELSE 'active' END;

  -- Asking to join is not yet belonging to the institution.
  IF v_next = 'active' AND NOT app_private.add_student_to_institution(v_institution_id, v_user.id) THEN
    RAISE EXCEPTION 'Your access to this institution has ended. Contact the institution.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.enrollments AS e (course_id, student_id, status, enrolled_at, metadata)
  VALUES (
    p_course_id, v_user.id, v_next::public.enrollment_status, now(),
    jsonb_build_object(
      'display_name', COALESCE(NULLIF(trim(concat_ws(' ', v_user.first_name, v_user.last_name)), ''), v_user.email),
      'email', v_user.email,
      'first_name', COALESCE(v_user.first_name, ''),
      'last_name', COALESCE(v_user.last_name, ''),
      'joined_via', left(COALESCE(p_source, 'link'), 40),
      'last_joined_at', now()
    )
  )
  ON CONFLICT (student_id, course_id) DO UPDATE SET
    status = EXCLUDED.status,
    metadata = COALESCE(e.metadata, '{}'::jsonb) || EXCLUDED.metadata
  -- The teacher may have decided a moment ago.
  WHERE e.status::text <> 'declined' AND NOT (e.status::text = 'active' AND EXCLUDED.status::text = 'pending');

  SELECT e.status::text INTO v_next
  FROM public.enrollments e
  WHERE e.course_id = p_course_id AND e.student_id = v_user.id;
  RETURN v_next;
END;
$$;

-- ── The teacher decides ─────────────────────────────────────────────────────

-- Accepts requests, or students declined earlier. Declining also removes someone already in;
-- their work is kept. Returns how many changed.
CREATE OR REPLACE FUNCTION public.decide_enrollments(p_course_id uuid, p_student_ids uuid[], p_accept boolean)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_institution_id uuid;
  v_changed integer;
BEGIN
  IF NOT public.is_course_teacher(p_course_id) THEN
    RAISE EXCEPTION 'You cannot decide who joins this course.' USING ERRCODE = '42501';
  END IF;
  SELECT c.institution_id INTO v_institution_id FROM public.courses c WHERE c.id = p_course_id;

  IF p_accept AND EXISTS (
    SELECT 1 FROM public.enrollments e
    WHERE e.course_id = p_course_id AND e.student_id = ANY(p_student_ids)
      AND e.status::text IN ('pending', 'declined')
      AND NOT app_private.add_student_to_institution(v_institution_id, e.student_id)
  ) THEN
    RAISE EXCEPTION 'The institution has ended this student''s access.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.enrollments e
  SET status = (CASE WHEN p_accept THEN 'active' ELSE 'declined' END)::public.enrollment_status,
      updated_at = now()
  WHERE e.course_id = p_course_id AND e.student_id = ANY(p_student_ids)
    AND e.status::text = ANY(CASE WHEN p_accept THEN ARRAY['pending', 'declined'] ELSE ARRAY['pending', 'active'] END);
  GET DIAGNOSTICS v_changed = ROW_COUNT;
  RETURN v_changed;
END;
$$;

-- ── The student's list also shows requests that wait ────────────────────────

DROP FUNCTION IF EXISTS public.list_student_courses();
CREATE FUNCTION public.list_student_courses()
RETURNS TABLE (
  id uuid,
  course_name text,
  course_description text,
  course_image text,
  teacher_name text,
  is_open boolean,
  is_pending boolean,
  lesson_count integer,
  handed_in_count integer,
  feedback_count integer,
  joined_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT
    c.id, c.course_name::text, c.course_description::text, c.course_image::text,
    c.generation_settings->>'teacher_name',
    e.status::text = 'active' AND COALESCE(c.visibility_settings @> '{"visible": true}'::jsonb, false),
    e.status::text = 'pending',
    jsonb_array_length(app_private.jsonb_list(c.curriculum_data->'session_rows')),
    (SELECT count(*)::integer FROM public.student_work w
      WHERE w.course_id = c.id AND w.student_id = auth.uid() AND w.status = 'handed_in'),
    (SELECT count(*)::integer FROM public.student_work w
      WHERE w.course_id = c.id AND w.student_id = auth.uid() AND w.feedback IS NOT NULL),
    e.enrolled_at
  FROM public.enrollments e
  JOIN public.courses c ON c.id = e.course_id
  WHERE e.student_id = auth.uid() AND e.status::text IN ('active', 'pending')
  ORDER BY e.enrolled_at DESC;
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.join_course(uuid, text)',
    'public.decide_enrollments(uuid, uuid[], boolean)',
    'public.list_student_courses()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END $$;
