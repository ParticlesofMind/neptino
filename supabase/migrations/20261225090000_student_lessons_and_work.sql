-- Students can open the lessons of a course they joined, and their work is saved.
--
-- Students read lessons only through get_student_course(), which leaves out answer
-- keys and teacher notes until they hand a task in. Work is written only through
-- save_student_work() and review_student_work(), and is readable by the student who
-- did it and by whoever may edit that course.

-- ── Student work ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.student_work (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  card_id text NOT NULL,
  response jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'handed_in')),
  -- Raised on every save, so a device holding an older copy cannot overwrite a newer one.
  revision integer NOT NULL DEFAULT 1,
  handed_in_at timestamptz,
  feedback text,
  feedback_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, student_id, card_id)
);

CREATE INDEX IF NOT EXISTS idx_student_work_student ON public.student_work (student_id);

COMMENT ON TABLE public.student_work IS
  'One student''s answer to one lesson card. Written only through save_student_work and review_student_work.';

ALTER TABLE public.student_work ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_work FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_work FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.student_work TO authenticated;

DROP POLICY IF EXISTS student_work_read ON public.student_work;
CREATE POLICY student_work_read ON public.student_work
  FOR SELECT
  TO authenticated
  USING (student_id = (SELECT auth.uid()) OR public.is_course_teacher(course_id));

-- Lesson rows hold the answer keys, so students no longer read them directly.
DROP POLICY IF EXISTS lessons_student_read ON public.lessons;

-- ── Lessons without answer keys ─────────────────────────────────────────────

-- The array when the value is one, otherwise an empty array.
CREATE OR REPLACE FUNCTION app_private.jsonb_list(p_value jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_temp
AS $$
  SELECT CASE WHEN jsonb_typeof(p_value) = 'array' THEN p_value ELSE '[]'::jsonb END;
$$;

-- What a student may see of a card. Handed-in cards are returned whole, so the
-- student gets the result and the teacher's explanation.
-- A new card type that carries an answer key needs a branch here.
CREATE OR REPLACE FUNCTION app_private.card_for_student(p_card jsonb, p_handed_in text[])
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = app_private, pg_temp
AS $$
DECLARE
  v_type text := p_card->>'cardType';
  v_id text := p_card->>'id';
  v_content jsonb := p_card->'content';
  v_slots jsonb;
BEGIN
  IF jsonb_typeof(v_content) IS DISTINCT FROM 'object' THEN
    RETURN p_card;
  END IF;

  IF v_type LIKE 'layout-%' THEN
    IF jsonb_typeof(v_content->'slots') IS DISTINCT FROM 'object' THEN
      RETURN p_card;
    END IF;
    SELECT jsonb_object_agg(slot.key, (
      SELECT COALESCE(jsonb_agg(app_private.card_for_student(inner_card.value, p_handed_in) ORDER BY inner_card.ordinality), '[]'::jsonb)
      FROM jsonb_array_elements(app_private.jsonb_list(slot.value)) WITH ORDINALITY AS inner_card
    ))
    INTO v_slots
    FROM jsonb_each(v_content->'slots') AS slot;
    RETURN jsonb_set(p_card, '{content,slots}', COALESCE(v_slots, '{}'::jsonb));
  END IF;

  IF v_type = 'slides' THEN
    RETURN jsonb_set(p_card, '{content,slides}', (
      SELECT COALESCE(jsonb_agg(
        CASE WHEN jsonb_typeof(s.value) = 'object' THEN s.value - 'notes' - 'speakerNotes' ELSE s.value END
        ORDER BY s.ordinality
      ), '[]'::jsonb)
      FROM jsonb_array_elements(app_private.jsonb_list(v_content->'slides')) WITH ORDINALITY AS s
    ));
  END IF;

  IF v_id = ANY (p_handed_in) THEN
    RETURN p_card;
  END IF;

  IF v_type = 'interactive' THEN
    v_content := (v_content - 'tfCorrect' - 'sampleAnswer' - 'keywords') || jsonb_build_object('options', (
      -- For a ranking the stored order is the answer, so it is shuffled the same way every time.
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object('text', o.value->'text')
        ORDER BY CASE WHEN v_content->>'interactionType' = 'ranking' THEN md5(v_id || (o.value->>'text')) END, o.ordinality
      ), '[]'::jsonb)
      FROM jsonb_array_elements(app_private.jsonb_list(v_content->'options')) WITH ORDINALITY AS o
    ));
  ELSIF v_type IN ('sorter', 'games') THEN
    v_content := v_content || jsonb_build_object(
      'pairs', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object('term', p.value->'term') ORDER BY md5(v_id || (p.value->>'term')), p.ordinality), '[]'::jsonb)
        FROM jsonb_array_elements(app_private.jsonb_list(v_content->'pairs')) WITH ORDINALITY AS p
      ),
      'choices', (
        SELECT COALESCE(jsonb_agg(DISTINCT p.value->'match') FILTER (WHERE p.value->>'match' <> ''), '[]'::jsonb)
        FROM jsonb_array_elements(app_private.jsonb_list(v_content->'pairs')) AS p
      ),
      'items', (
        SELECT COALESCE(jsonb_agg(i.value ORDER BY md5(v_id || i.value::text), i.ordinality), '[]'::jsonb)
        FROM jsonb_array_elements(app_private.jsonb_list(v_content->'items')) WITH ORDINALITY AS i
      ),
      'fillText', regexp_replace(COALESCE(v_content->>'fillText', ''), '\[[^\]]+\]', '[ ]', 'g')
    );
  ELSIF v_type = 'voice-recorder' THEN
    v_content := v_content - 'transcript';
  END IF;

  RETURN jsonb_set(p_card, '{content}', v_content);
END;
$$;

CREATE OR REPLACE FUNCTION app_private.lesson_for_student(p_payload jsonb, p_handed_in text[])
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = app_private, pg_temp
AS $$
  SELECT jsonb_build_object('topics', COALESCE(jsonb_agg(
    topic.value || jsonb_build_object('objectives', (
      SELECT COALESCE(jsonb_agg(
        objective.value || jsonb_build_object('tasks', (
          SELECT COALESCE(jsonb_agg(
            task.value || jsonb_build_object('droppedCards', (
              SELECT COALESCE(jsonb_agg(app_private.card_for_student(card.value, p_handed_in) ORDER BY card.ordinality), '[]'::jsonb)
              FROM jsonb_array_elements(app_private.jsonb_list(task.value->'droppedCards')) WITH ORDINALITY AS card
            )) ORDER BY task.ordinality
          ), '[]'::jsonb)
          FROM jsonb_array_elements(app_private.jsonb_list(objective.value->'tasks')) WITH ORDINALITY AS task
        )) ORDER BY objective.ordinality
      ), '[]'::jsonb)
      FROM jsonb_array_elements(app_private.jsonb_list(topic.value->'objectives')) WITH ORDINALITY AS objective
    )) ORDER BY topic.ordinality
  ), '[]'::jsonb))
  FROM jsonb_array_elements(app_private.jsonb_list(p_payload->'topics')) WITH ORDINALITY AS topic;
$$;

-- Every card in a lesson, including those inside layouts.
CREATE OR REPLACE FUNCTION app_private.lesson_cards(p_payload jsonb)
RETURNS SETOF jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_temp
AS $$
  SELECT jsonb_path_query(p_payload->'topics', 'strict $.** ? (exists(@.cardType) && exists(@.id))');
$$;

-- A student can use a course while enrolled and while its teacher keeps it visible.
CREATE OR REPLACE FUNCTION app_private.can_study_course(p_course_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enrollments e
    JOIN public.courses c ON c.id = e.course_id
    WHERE e.course_id = p_course_id
      AND e.student_id = auth.uid()
      AND e.status = 'active'
      AND c.visibility_settings @> '{"visible": true}'::jsonb
  );
$$;

-- ── What the student pages read ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.list_student_courses()
RETURNS TABLE (
  id uuid,
  course_name text,
  course_description text,
  course_image text,
  teacher_name text,
  is_open boolean,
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
    COALESCE(c.visibility_settings @> '{"visible": true}'::jsonb, false),
    jsonb_array_length(app_private.jsonb_list(c.curriculum_data->'session_rows')),
    (SELECT count(*)::integer FROM public.student_work w
      WHERE w.course_id = c.id AND w.student_id = auth.uid() AND w.status = 'handed_in'),
    (SELECT count(*)::integer FROM public.student_work w
      WHERE w.course_id = c.id AND w.student_id = auth.uid() AND w.feedback IS NOT NULL),
    e.enrolled_at
  FROM public.enrollments e
  JOIN public.courses c ON c.id = e.course_id
  WHERE e.student_id = auth.uid() AND e.status = 'active'
  ORDER BY e.enrolled_at DESC;
$$;

-- The course as a student sees it. The teacher can open it too, to check how it looks.
CREATE OR REPLACE FUNCTION public.get_student_course(p_course_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_studying boolean := app_private.can_study_course(p_course_id);
  v_handed_in text[];
  v_result jsonb;
BEGIN
  IF NOT v_studying AND NOT public.is_course_teacher(p_course_id) THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(array_agg(w.card_id), '{}') INTO v_handed_in
  FROM public.student_work w
  WHERE w.course_id = p_course_id AND w.student_id = auth.uid() AND w.status = 'handed_in';

  SELECT jsonb_build_object(
    'id', c.id,
    'is_preview', NOT v_studying,
    'course_name', c.course_name,
    'course_description', c.course_description,
    'course_image', c.course_image,
    'institution', c.institution,
    'generation_settings', jsonb_build_object('teacher_name', c.generation_settings->'teacher_name'),
    'curriculum_data', jsonb_build_object(
      'session_rows', (
        SELECT COALESCE(jsonb_agg(r.value - 'notes' ORDER BY r.ordinality) FILTER (WHERE jsonb_typeof(r.value) = 'object'), '[]'::jsonb)
        FROM jsonb_array_elements(app_private.jsonb_list(c.curriculum_data->'session_rows')) WITH ORDINALITY AS r
      ),
      'module_names', c.curriculum_data->'module_names',
      'topics', c.curriculum_data->'topics',
      'objectives', c.curriculum_data->'objectives',
      'tasks', c.curriculum_data->'tasks'
    ),
    'schedule_settings', jsonb_build_object('generated_entries', c.schedule_settings->'generated_entries'),
    'template_settings', jsonb_build_object(
      'active_template_id', c.template_settings->'active_template_id',
      'templates', c.template_settings->'templates'
    ),
    'lessons', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'lesson_number', l.lesson_number,
        'title', l.title,
        'payload', app_private.lesson_for_student(l.payload, v_handed_in)
      ) ORDER BY l.lesson_number), '[]'::jsonb)
      FROM public.lessons l
      WHERE l.course_id = c.id
    )
  )
  INTO v_result
  FROM public.courses c
  WHERE c.id = p_course_id;

  RETURN v_result;
END;
$$;

-- ── Saving and reviewing ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.save_student_work(
  p_course_id uuid,
  p_card_id text,
  p_response jsonb,
  p_revision integer DEFAULT 0,
  p_hand_in boolean DEFAULT false
)
RETURNS public.student_work
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_card_type text;
  v_existing public.student_work%ROWTYPE;
  v_saved public.student_work%ROWTYPE;
BEGIN
  IF NOT app_private.can_study_course(p_course_id) THEN
    RAISE EXCEPTION 'You are not in this course, or your teacher has closed it.' USING ERRCODE = '42501';
  END IF;
  SELECT card->>'cardType' INTO v_card_type
  FROM public.lessons l, app_private.lesson_cards(l.payload) AS card
  WHERE l.course_id = p_course_id
    AND card->>'id' = p_card_id
    AND card->>'cardType' IN (
      'interactive', 'form', 'games', 'sorter', 'voice-recorder',
      'text-editor', 'code-editor', 'whiteboard', 'chat'
    )
  LIMIT 1;
  IF v_card_type IS NULL THEN
    RAISE EXCEPTION 'Your teacher has removed this task.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_response) IS DISTINCT FROM 'object'
    OR octet_length(p_response::text) > (CASE WHEN v_card_type = 'whiteboard' THEN 1048576 ELSE 262144 END)
  THEN
    RAISE EXCEPTION 'This answer is too large to save.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.student_work AS w (course_id, student_id, card_id, response, status, handed_in_at)
  VALUES (
    p_course_id, auth.uid(), p_card_id, p_response,
    CASE WHEN p_hand_in THEN 'handed_in' ELSE 'draft' END,
    CASE WHEN p_hand_in THEN now() END
  )
  ON CONFLICT (course_id, student_id, card_id) DO UPDATE SET
    response = EXCLUDED.response,
    status = EXCLUDED.status,
    handed_in_at = EXCLUDED.handed_in_at,
    revision = w.revision + 1,
    updated_at = now()
  WHERE w.status = 'draft' AND w.revision = p_revision
  RETURNING * INTO v_saved;

  IF v_saved.id IS NULL THEN
    SELECT * INTO v_existing
    FROM public.student_work w
    WHERE w.course_id = p_course_id AND w.student_id = auth.uid() AND w.card_id = p_card_id;
    IF v_existing.status = 'handed_in' THEN
      RAISE EXCEPTION 'You have already handed this in.' USING ERRCODE = '55000';
    END IF;
    -- Not 40001: the API retries a serialization failure forever.
    RAISE EXCEPTION 'This answer was changed on another device.' USING ERRCODE = 'PT409';
  END IF;
  RETURN v_saved;
END;
$$;

-- Feedback from the teacher. Reopening lets the student change the work and hand it in again.
CREATE OR REPLACE FUNCTION public.review_student_work(
  p_work_id uuid,
  p_feedback text,
  p_reopen boolean DEFAULT false
)
RETURNS public.student_work
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_feedback text := NULLIF(trim(left(COALESCE(p_feedback, ''), 5000)), '');
  v_work public.student_work%ROWTYPE;
BEGIN
  UPDATE public.student_work w
  SET feedback = v_feedback,
      feedback_at = CASE WHEN v_feedback IS NULL THEN NULL ELSE now() END,
      status = CASE WHEN p_reopen THEN 'draft' ELSE w.status END,
      handed_in_at = CASE WHEN p_reopen THEN NULL ELSE w.handed_in_at END,
      revision = w.revision + CASE WHEN p_reopen THEN 1 ELSE 0 END,
      updated_at = now()
  WHERE w.id = p_work_id AND public.is_course_teacher(w.course_id)
  RETURNING * INTO v_work;
  IF v_work.id IS NULL THEN
    RAISE EXCEPTION 'You cannot review this work.' USING ERRCODE = '42501';
  END IF;
  RETURN v_work;
END;
$$;

-- ── Voice recordings ────────────────────────────────────────────────────────
-- Stored as <course id>/<student id>/<card id>, one per task, private to the student and
-- the course's teachers. A recording cannot change once the task is handed in.

CREATE OR REPLACE FUNCTION public.can_use_student_recording(p_path text, p_writing boolean)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_course uuid;
BEGIN
  IF p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$' THEN
    RETURN false;
  END IF;
  v_course := split_part(p_path, '/', 1)::uuid;
  IF split_part(p_path, '/', 2) IS DISTINCT FROM auth.uid()::text THEN
    RETURN NOT p_writing AND public.is_course_teacher(v_course);
  END IF;
  IF NOT p_writing THEN
    RETURN true;
  END IF;
  RETURN app_private.can_study_course(v_course)
    AND EXISTS (
      SELECT 1
      FROM public.lessons l, app_private.lesson_cards(l.payload) AS card
      WHERE l.course_id = v_course
        AND card->>'id' = split_part(p_path, '/', 3)
        AND card->>'cardType' = 'voice-recorder'
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.student_work w
      WHERE w.course_id = v_course AND w.student_id = auth.uid()
        AND w.card_id = split_part(p_path, '/', 3) AND w.status = 'handed_in'
    );
EXCEPTION WHEN invalid_text_representation THEN
  RETURN false;
END;
$$;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NULL OR to_regclass('storage.buckets') IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('student-recordings', 'student-recordings', false, 6291456, ARRAY['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg'])
  ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

  DROP POLICY IF EXISTS student_recordings_read ON storage.objects;
  DROP POLICY IF EXISTS student_recordings_add ON storage.objects;
  DROP POLICY IF EXISTS student_recordings_replace ON storage.objects;
  DROP POLICY IF EXISTS student_recordings_remove ON storage.objects;

  CREATE POLICY student_recordings_read ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'student-recordings' AND public.can_use_student_recording(name, false));

  CREATE POLICY student_recordings_add ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'student-recordings' AND public.can_use_student_recording(name, true));

  CREATE POLICY student_recordings_replace ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'student-recordings' AND public.can_use_student_recording(name, true))
    WITH CHECK (bucket_id = 'student-recordings' AND public.can_use_student_recording(name, true));

  -- So that deleting an account takes the recordings with it.
  CREATE POLICY student_recordings_remove ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'student-recordings' AND (storage.foldername(name))[2] = (SELECT auth.uid())::text);
END $$;

-- ── Download and deletion of an account ─────────────────────────────────────
-- Saved work goes with the account by cascade. Files can only be removed through the
-- storage API, so the app asks for this list first.

CREATE OR REPLACE FUNCTION public.list_my_recordings()
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT COALESCE(array_agg(o.name ORDER BY o.name), '{}')
  FROM storage.objects o
  WHERE o.bucket_id = 'student-recordings' AND (storage.foldername(o.name))[2] = auth.uid()::text;
$$;

-- As in 20261225080000, with saved work and recordings added.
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
    'student_work', COALESCE((
      SELECT jsonb_agg(to_jsonb(w) || jsonb_build_object('course_name', c.course_name) ORDER BY w.updated_at)
      FROM public.student_work w JOIN public.courses c ON c.id = w.course_id
      WHERE w.student_id = u.id
    ), '[]'::jsonb),
    'voice_recordings', to_jsonb(public.list_my_recordings()),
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

-- ── Function access ─────────────────────────────────────────────────────────

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.list_student_courses()',
    'public.get_student_course(uuid)',
    'public.save_student_work(uuid, text, jsonb, integer, boolean)',
    'public.review_student_work(uuid, text, boolean)',
    'public.can_use_student_recording(text, boolean)',
    'public.list_my_recordings()',
    'public.export_my_data()'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
  FOREACH fn IN ARRAY ARRAY[
    'app_private.jsonb_list(jsonb)',
    'app_private.card_for_student(jsonb, text[])',
    'app_private.lesson_for_student(jsonb, text[])',
    'app_private.lesson_cards(jsonb)',
    'app_private.can_study_course(uuid)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
  END LOOP;
END $$;
