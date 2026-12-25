-- Unfinished work belongs to the student alone, in the database and not only on screen.
-- And recordings can be removed together with their course, instead of staying behind.
-- Changes no existing rows.

-- ── Teachers read work through list_class_work(), which blanks drafts ───────

DROP POLICY IF EXISTS student_work_read ON public.student_work;
CREATE POLICY student_work_read ON public.student_work
  FOR SELECT
  TO authenticated
  USING (student_id = (SELECT auth.uid()));

COMMENT ON TABLE public.student_work IS
  'One student''s answer to one lesson card. Teachers read it through list_class_work; written only through save_student_work and review_student_work.';

-- Everyone's work in a course. Until it is handed in, a teacher sees that a task was started
-- but not the answer. Chats are the exception: the student is told that the teacher can read them.
CREATE OR REPLACE FUNCTION public.list_class_work(p_course_id uuid)
RETURNS SETOF public.student_work
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_chats text[];
BEGIN
  IF NOT public.is_course_teacher(p_course_id) THEN
    RAISE EXCEPTION 'You cannot read the work in this course.' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(array_agg(card->>'id'), '{}') INTO v_chats
  FROM public.lessons l, app_private.lesson_cards(l.payload) AS card
  WHERE l.course_id = p_course_id AND card->>'cardType' = 'chat';

  RETURN QUERY
  SELECT w.id, w.course_id, w.student_id, w.card_id,
    CASE
      WHEN w.status = 'handed_in' THEN w.response
      WHEN w.card_id = ANY(v_chats) THEN jsonb_build_object('messages', app_private.jsonb_list(w.response->'messages'))
      ELSE '{}'::jsonb
    END,
    w.status, w.revision, w.handed_in_at, w.feedback, w.feedback_at, w.created_at, w.updated_at
  FROM public.student_work w
  WHERE w.course_id = p_course_id;
END;
$$;

-- As before, but only for work that was handed in.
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
  WHERE w.id = p_work_id AND w.status = 'handed_in' AND public.is_course_teacher(w.course_id)
  RETURNING * INTO v_work;
  IF v_work.id IS NULL THEN
    RAISE EXCEPTION 'You cannot review this work.' USING ERRCODE = '42501';
  END IF;
  RETURN v_work;
END;
$$;

-- ── Recordings ──────────────────────────────────────────────────────────────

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
  v_student uuid;
  v_card text := split_part(p_path, '/', 3);
  v_handed_in boolean;
BEGIN
  IF p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$' THEN
    RETURN false;
  END IF;
  v_course := split_part(p_path, '/', 1)::uuid;
  v_student := split_part(p_path, '/', 2)::uuid;
  v_handed_in := EXISTS (
    SELECT 1 FROM public.student_work w
    WHERE w.course_id = v_course AND w.student_id = v_student AND w.card_id = v_card AND w.status = 'handed_in'
  );
  IF v_student IS DISTINCT FROM auth.uid() THEN
    -- Storage looks a file up before removing it, so a teacher may "see" a draft for that alone.
    RETURN NOT p_writing
      AND (v_handed_in OR COALESCE(current_setting('storage.operation', true), '') ~ '(^|\.)object\.delete(_many)?$')
      AND public.is_course_teacher(v_course);
  END IF;
  IF NOT p_writing THEN
    RETURN true;
  END IF;
  RETURN NOT v_handed_in
    AND app_private.can_study_course(v_course)
    AND EXISTS (
      SELECT 1
      FROM public.lessons l, app_private.lesson_cards(l.payload) AS card
      WHERE l.course_id = v_course AND card->>'id' = v_card AND card->>'cardType' = 'voice-recorder'
    );
EXCEPTION WHEN invalid_text_representation THEN
  RETURN false;
END;
$$;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NULL THEN
    RETURN;
  END IF;
  -- Students can remove their own recordings, and teachers those in a course they are deleting.
  DROP POLICY IF EXISTS student_recordings_remove ON storage.objects;
  CREATE POLICY student_recordings_remove ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'student-recordings' AND public.can_use_student_recording(name, false));
END $$;

-- A course that students had joined could not be deleted at all.
ALTER TABLE public.enrollments
  DROP CONSTRAINT IF EXISTS enrollments_course_id_fkey,
  ADD CONSTRAINT enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;

-- What to remove through the storage API before deleting a course or, without a course,
-- before deleting the caller's account.
CREATE OR REPLACE FUNCTION public.list_recordings_to_remove(p_course_id uuid DEFAULT NULL)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT COALESCE(array_agg(o.name ORDER BY o.name), '{}')
  FROM storage.objects o
  WHERE o.bucket_id = 'student-recordings'
    AND CASE
      WHEN p_course_id IS NOT NULL THEN
        (storage.foldername(o.name))[1] = p_course_id::text AND public.is_course_teacher(p_course_id)
      ELSE
        (storage.foldername(o.name))[2] = auth.uid()::text
        OR (storage.foldername(o.name))[1] IN (
          SELECT c::text FROM app_private.account_deletion_courses(auth.uid()) AS c
        )
    END;
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.list_class_work(uuid)', 'public.list_recordings_to_remove(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END $$;
