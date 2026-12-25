-- Let people download their own data and delete their own account.
--
-- Creating these functions changes no existing data. delete_my_account() removes
-- data only when a signed-in person calls it for themselves, within ten minutes
-- of entering their password.
--
-- What happens to an institution when a member of staff deletes their account:
--   delete   nobody else works there, so it goes, with its courses
--   leave    it stays, and their courses pass to its owner (or longest-serving admin)
--   blocked  they are the only owner and only teachers would be left

-- ── Course images: people may only change files in their own folder ──────────
-- Until now any signed-in user could overwrite or delete everyone's images.

DROP POLICY IF EXISTS "Authenticated users manage course images" ON storage.objects;
DROP POLICY IF EXISTS "People manage their own course images" ON storage.objects;
CREATE POLICY "People manage their own course images" ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'courses' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'courses' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- ── Who takes over ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION app_private.institution_successor(p_institution_id uuid, p_leaving uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT m.user_id
  FROM public.institution_memberships m
  WHERE m.institution_id = p_institution_id
    AND m.user_id <> p_leaving
    AND m.status = 'active'
    AND m.role IN ('owner', 'admin')
  ORDER BY (m.role = 'owner') DESC, m.created_at, m.id
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_private.account_deletion_plan(p_user_id uuid)
RETURNS TABLE (institution_id uuid, name text, action text, is_owner boolean, successor uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT
    i.id,
    i.name,
    CASE
      WHEN NOT EXISTS (
        SELECT 1 FROM public.institution_memberships o
        WHERE o.institution_id = i.id AND o.user_id <> p_user_id
          AND o.status = 'active' AND o.role IN ('owner', 'admin', 'teacher')
      ) THEN 'delete'
      WHEN mine.is_owner AND app_private.institution_successor(i.id, p_user_id) IS NULL THEN 'blocked'
      ELSE 'leave'
    END,
    mine.is_owner,
    app_private.institution_successor(i.id, p_user_id)
  FROM (
    SELECT m.institution_id, bool_or(m.role = 'owner') AS is_owner
    FROM public.institution_memberships m
    WHERE m.user_id = p_user_id AND m.status = 'active' AND m.role IN ('owner', 'admin', 'teacher')
    GROUP BY m.institution_id
  ) mine
  JOIN public.institutions i ON i.id = mine.institution_id;
$$;

-- Courses that go with the account: personal ones, and all in institutions that go.
CREATE OR REPLACE FUNCTION app_private.account_deletion_courses(p_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT c.id
  FROM public.courses c
  WHERE (c.institution_id IS NULL AND c.teacher_id = p_user_id)
    OR c.institution_id IN (
      SELECT p.institution_id FROM app_private.account_deletion_plan(p_user_id) p WHERE p.action = 'delete'
    );
$$;

REVOKE ALL ON FUNCTION app_private.institution_successor(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.account_deletion_plan(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.account_deletion_courses(uuid) FROM PUBLIC, anon, authenticated;

-- ── Preview ─────────────────────────────────────────────────────────────────
-- `files` lists the person's images that no surviving course or program shows.
-- Supabase only lets files be removed through its storage API, so the app does that.

CREATE OR REPLACE FUNCTION public.preview_account_deletion()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  WITH plan AS (
    SELECT * FROM app_private.account_deletion_plan(auth.uid())
  ), doomed AS (
    SELECT id FROM app_private.account_deletion_courses(auth.uid()) AS id
  )
  SELECT jsonb_build_object(
    'institutions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'name', p.name,
        'action', p.action,
        'new_owner', CASE WHEN p.is_owner AND p.action = 'leave'
          THEN COALESCE(NULLIF(trim(concat_ws(' ', s.first_name, s.last_name)), ''), s.email) END
      ) ORDER BY p.name)
      FROM plan p LEFT JOIN public.users s ON s.id = p.successor
    ), '[]'::jsonb),
    'courses_deleted', (SELECT count(*) FROM doomed),
    'students_losing_access', (
      SELECT count(DISTINCT e.student_id) FROM public.enrollments e
      WHERE e.course_id IN (SELECT id FROM doomed) AND e.status = 'active'
    ),
    'courses_kept', (
      SELECT count(*) FROM public.courses c
      WHERE c.teacher_id = auth.uid() AND c.id NOT IN (SELECT id FROM doomed)
    ),
    'files', COALESCE((
      SELECT jsonb_agg(o.name)
      FROM storage.objects o
      WHERE o.bucket_id = 'courses'
        AND (storage.foldername(o.name))[1] = auth.uid()::text
        AND NOT EXISTS (
          SELECT 1 FROM public.courses c
          WHERE c.id NOT IN (SELECT id FROM doomed) AND strpos(c.course_image, o.name) > 0
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.programs g
          WHERE strpos(g.program_image, o.name) > 0
            AND g.institution_id NOT IN (SELECT p.institution_id FROM plan p WHERE p.action = 'delete')
        )
    ), '[]'::jsonb)
  )
  WHERE auth.uid() IS NOT NULL;
$$;

-- ── Deletion ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_courses uuid[];
  v_institutions uuid[];
  v_members uuid[];
  v_member uuid;
BEGIN
  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sign in to delete your account.' USING ERRCODE = '42501';
  END IF;

  -- An open session on a shared computer is not enough.
  IF NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(auth.jwt()->'amr') = 'array' THEN auth.jwt()->'amr' ELSE '[]'::jsonb END
    ) AS method
    WHERE method->>'method' = 'password'
      AND (method->>'timestamp')::numeric > extract(epoch FROM now()) - 600
  ) THEN
    RAISE EXCEPTION 'Enter your password again to delete your account.' USING ERRCODE = '42501';
  END IF;

  -- Two owners leaving at once must not each count on the other.
  PERFORM 1 FROM public.institutions i
  WHERE i.id IN (SELECT m.institution_id FROM public.institution_memberships m WHERE m.user_id = v_user_id)
  ORDER BY i.id
  FOR UPDATE;

  IF EXISTS (SELECT 1 FROM app_private.account_deletion_plan(v_user_id) p WHERE p.action = 'blocked') THEN
    RAISE EXCEPTION 'You are the only owner of an institution with other teachers. Invite an admin first, or remove the other teachers.'
      USING ERRCODE = '42501';
  END IF;

  v_courses := ARRAY(SELECT app_private.account_deletion_courses(v_user_id));
  v_institutions := ARRAY(
    SELECT p.institution_id FROM app_private.account_deletion_plan(v_user_id) p WHERE p.action = 'delete'
  );
  v_members := ARRAY(
    SELECT DISTINCT m.user_id FROM public.institution_memberships m
    WHERE m.institution_id = ANY(v_institutions) AND m.user_id <> v_user_id
  );

  -- Hand over what stays.
  UPDATE public.institution_memberships m
  SET role = 'owner'
  FROM app_private.account_deletion_plan(v_user_id) p
  WHERE p.action = 'leave' AND p.is_owner
    AND m.institution_id = p.institution_id AND m.user_id = p.successor
    AND m.role = 'admin' AND m.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM public.institution_memberships o
      WHERE o.institution_id = p.institution_id AND o.user_id = p.successor AND o.role = 'owner'
    );

  UPDATE public.courses c
  SET teacher_id = s.id,
      generation_settings = COALESCE(c.generation_settings, '{}'::jsonb) || jsonb_build_object(
        'teacher_id', s.id,
        'teacher_name', COALESCE(NULLIF(trim(concat_ws(' ', s.first_name, s.last_name)), ''), s.email)
      )
  FROM (
    SELECT k.id AS course_id, app_private.institution_successor(k.institution_id, v_user_id) AS successor
    FROM public.courses k
    WHERE k.teacher_id = v_user_id AND k.id <> ALL(v_courses)
  ) kept
  LEFT JOIN public.users s ON s.id = kept.successor
  WHERE c.id = kept.course_id;

  -- Remove the rest. Lessons, memberships, programs and invites follow by cascade.
  DELETE FROM public.enrollments e WHERE e.student_id = v_user_id OR e.course_id = ANY(v_courses);
  DELETE FROM public.courses c WHERE c.id = ANY(v_courses);
  DELETE FROM public.institutions i WHERE i.id = ANY(v_institutions);
  DELETE FROM public.institution_invites v WHERE lower(v.email) = lower(v_email);
  DELETE FROM public.users u WHERE u.id = v_user_id;
  DELETE FROM auth.users u WHERE u.id = v_user_id;

  FOREACH v_member IN ARRAY v_members LOOP
    PERFORM app_private.refresh_legacy_user_fields(v_member);
  END LOOP;
END;
$$;

-- ── Download ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.export_my_data()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT jsonb_build_object(
    'exported_at', now(),
    'account', to_jsonb(u),
    'sign_in', (
      SELECT jsonb_build_object(
        'email', a.email, 'created_at', a.created_at, 'details_given_at_sign_up', a.raw_user_meta_data - 'invite_token'
      ) FROM auth.users a WHERE a.id = u.id
    ),
    'institutions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'name', i.name, 'type', i.institution_type, 'role', m.role, 'status', m.status, 'joined_at', m.joined_at
      ))
      FROM public.institution_memberships m JOIN public.institutions i ON i.id = m.institution_id
      WHERE m.user_id = u.id
    ), '[]'::jsonb),
    'invitations_received', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'institution', i.name, 'role', v.role, 'status', v.status, 'created_at', v.created_at
      ))
      FROM public.institution_invites v JOIN public.institutions i ON i.id = v.institution_id
      WHERE lower(v.email) = lower(u.email)
    ), '[]'::jsonb),
    'courses_joined', COALESCE((
      SELECT jsonb_agg(to_jsonb(e) || jsonb_build_object('course_name', c.course_name))
      FROM public.enrollments e LEFT JOIN public.courses c ON c.id = e.course_id
      WHERE e.student_id = u.id
    ), '[]'::jsonb),
    -- Only courses they can still open: not those of an institution they were removed from.
    'courses_taught', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) || jsonb_build_object('lessons', COALESCE((
        SELECT jsonb_agg(to_jsonb(l)) FROM public.lessons l WHERE l.course_id = c.id
      ), '[]'::jsonb)))
      FROM public.courses c
      WHERE c.teacher_id = u.id
        AND (
          c.institution_id IS NULL
          OR app_private.user_has_institution_role(u.id, c.institution_id, ARRAY['owner', 'admin', 'teacher'])
        )
    ), '[]'::jsonb),
    'source_feedback', COALESCE((
      SELECT jsonb_agg(to_jsonb(f)) FROM public.atlas_source_feedback f WHERE f.teacher_id = u.id
    ), '[]'::jsonb),
    'ai_requests_per_day', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('day', g.day, 'kind', g.kind, 'requests', g.used) ORDER BY g.day)
      FROM app_private.ai_usage g WHERE g.user_id = u.id
    ), '[]'::jsonb),
    'uploaded_files', COALESCE((
      SELECT jsonb_agg(o.name) FROM storage.objects o
      WHERE o.bucket_id = 'courses' AND (storage.foldername(o.name))[1] = u.id::text
    ), '[]'::jsonb)
  )
  FROM public.users u
  WHERE u.id = auth.uid();
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.preview_account_deletion()', 'public.delete_my_account()', 'public.export_my_data()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END $$;
