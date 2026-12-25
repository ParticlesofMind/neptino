-- Phase 0: keep row level security on for every active table.
--
-- Does not recreate public.templates (dropped; template data lives in
-- courses.template_settings) and does not recreate public.students
-- (roster rows live in courses.students_overview, covered by course policies).
-- E2E keeps using the service role, which bypasses RLS. There is no
-- disable-RLS statement in this migration.

-- ── Enable and force RLS on tables that still exist ─────────────────────────

DO $$
DECLARE
  rel text;
BEGIN
  FOREACH rel IN ARRAY ARRAY[
    'public.users',
    'public.courses',
    'public.lessons',
    'public.enrollments',
    'public.encyclopedia_items',
    'public.encyclopedia_media',
    'public.atlas_sources',
    'public.atlas_source_records',
    'public.atlas_import_jobs',
    'public.atlas_entity_candidates',
    'public.atlas_asset_candidates',
    'public.atlas_product_candidates',
    'public.atlas_task_candidates',
    'public.atlas_packs',
    'public.atlas_source_feedback',
    'public.institutions',
    'public.institution_memberships',
    'public.institution_invites',
    'public.programs',
    'public.program_courses',
    'private.user_integrations'
  ]
  LOOP
    IF to_regclass(rel) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', rel);
      EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', rel);
    END IF;
  END LOOP;
END $$;

-- ── Lessons follow the recursion-safe course helpers ────────────────────────
-- Teachers can author lesson payloads. Enrolled students can read them.
-- The previous lessons_course_perm policy queried courses and enrollments
-- directly and also let students write lessons.

DROP POLICY IF EXISTS lessons_course_perm ON public.lessons;
DROP POLICY IF EXISTS lessons_teacher_all ON public.lessons;
DROP POLICY IF EXISTS lessons_student_read ON public.lessons;

CREATE POLICY lessons_teacher_all ON public.lessons
  FOR ALL
  TO authenticated
  USING ((SELECT public.is_course_teacher(course_id)))
  WITH CHECK ((SELECT public.is_course_teacher(course_id)));

CREATE POLICY lessons_student_read ON public.lessons
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_course_enrolled(course_id)));

-- ── Enrollments: a student joins as themselves; the teacher manages the roster

DROP POLICY IF EXISTS enrollments_self_view ON public.enrollments;
DROP POLICY IF EXISTS enrollments_self_insert ON public.enrollments;
DROP POLICY IF EXISTS enrollments_self_update ON public.enrollments;
DROP POLICY IF EXISTS enrollments_teacher_view ON public.enrollments;
DROP POLICY IF EXISTS enrollments_teacher_all ON public.enrollments;

CREATE POLICY enrollments_self_view ON public.enrollments
  FOR SELECT
  TO authenticated
  USING (student_id = (SELECT auth.uid()));

CREATE POLICY enrollments_self_insert ON public.enrollments
  FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY enrollments_self_update ON public.enrollments
  FOR UPDATE
  TO authenticated
  USING (student_id = (SELECT auth.uid()))
  WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY enrollments_teacher_view ON public.enrollments
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_course_teacher(course_id)));

CREATE POLICY enrollments_teacher_all ON public.enrollments
  FOR ALL
  TO authenticated
  USING ((SELECT public.is_course_teacher(course_id)))
  WITH CHECK ((SELECT public.is_course_teacher(course_id)));

-- Keep the public join-page read. Institution staff policies from
-- 20260525144249 stay in place alongside this one.

DROP POLICY IF EXISTS courses_published_join_view ON public.courses;
CREATE POLICY courses_published_join_view ON public.courses
  FOR SELECT
  TO anon, authenticated
  USING (
    visibility_settings @> '{"visible": true, "enrollment": true}'::jsonb
  );

-- ── Atlas source records are read by the teacher Atlas page ─────────────────
-- Import jobs stay service-role only: the API writes them with the admin client
-- and the table has no per-teacher owner column.

DROP POLICY IF EXISTS atlas_source_records_teacher_read ON public.atlas_source_records;
CREATE POLICY atlas_source_records_teacher_read ON public.atlas_source_records
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.users
      WHERE users.id = (SELECT auth.uid())
        AND users.role IN ('teacher', 'admin')
    )
  );

-- ── Helpers are security definer; anon does not need to call them ───────────

REVOKE ALL ON FUNCTION public.is_course_teacher(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_course_enrolled(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_course_teacher(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_course_enrolled(uuid) TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.is_course_teacher(uuid) TO service_role';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.is_course_enrolled(uuid) TO service_role';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role';
  END IF;
END $$;

-- ── Drop leftover blanket anon grants, then restore the public reads ────────

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM anon;
REVOKE CREATE ON SCHEMA public FROM anon;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON storage.objects FROM anon';
    EXECUTE 'GRANT SELECT ON storage.objects TO anon';
  END IF;
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON storage.buckets FROM anon';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.courses TO anon;
GRANT SELECT ON public.encyclopedia_items TO anon, authenticated;
GRANT SELECT ON public.encyclopedia_media TO anon, authenticated;
GRANT SELECT ON public.atlas_sources TO anon, authenticated;
GRANT SELECT ON public.atlas_packs TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enrollments TO authenticated;
GRANT SELECT ON public.atlas_source_records TO authenticated;
GRANT SELECT ON public.atlas_entity_candidates TO authenticated;
GRANT SELECT ON public.atlas_asset_candidates TO authenticated;
GRANT SELECT ON public.atlas_product_candidates TO authenticated;
GRANT SELECT ON public.atlas_task_candidates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.atlas_source_feedback TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ── Smoke check: teacher CRUD and student join with RLS enforced ────────────

DO $rls_check$
DECLARE
  smoke_teacher_id uuid := gen_random_uuid();
  smoke_student_id uuid := gen_random_uuid();
  smoke_course_id uuid;
  visible_count integer;
  lesson_count integer;
  seen_name text;
BEGIN
  IF to_regprocedure('auth.uid()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN

  INSERT INTO public.users (id, email, role)
  VALUES
    (smoke_teacher_id, smoke_teacher_id::text || '@rls-check.invalid', 'teacher'),
    (smoke_student_id, smoke_student_id::text || '@rls-check.invalid', 'student');

  PERFORM set_config('request.jwt.claim.sub', smoke_teacher_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', smoke_teacher_id)::text, true);
  SET LOCAL ROLE authenticated;
  SET LOCAL row_security = on;

  INSERT INTO public.courses (course_name, teacher_id, visibility_settings)
  VALUES (
    'RLS smoke course',
    smoke_teacher_id,
    '{"visible": false, "enrollment": false}'::jsonb
  )
  RETURNING id INTO smoke_course_id;

  UPDATE public.courses
  SET course_description = 'teacher update'
  WHERE id = smoke_course_id;

  INSERT INTO public.lessons (course_id, lesson_number, title, payload)
  VALUES (smoke_course_id, 1, 'Smoke lesson', '{}'::jsonb);

  IF NOT EXISTS (
    SELECT 1 FROM public.courses WHERE id = smoke_course_id AND course_description = 'teacher update'
  ) THEN
    RAISE EXCEPTION 'teacher could not read back the course they created';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
  SET LOCAL ROLE anon;
  SET LOCAL row_security = on;

  SELECT count(*) INTO visible_count FROM public.courses WHERE id = smoke_course_id;
  IF visible_count <> 0 THEN
    RAISE EXCEPTION 'anon read a course that is not open for joining';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', smoke_teacher_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', smoke_teacher_id)::text, true);
  SET LOCAL ROLE authenticated;
  SET LOCAL row_security = on;

  UPDATE public.courses
  SET visibility_settings = '{"visible": true, "enrollment": true}'::jsonb
  WHERE id = smoke_course_id;

  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', smoke_student_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', smoke_student_id)::text, true);
  SET LOCAL ROLE authenticated;
  SET LOCAL row_security = on;

  SELECT count(*) INTO visible_count FROM public.courses WHERE id = smoke_course_id;
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'student could not read a launched course before joining';
  END IF;

  INSERT INTO public.enrollments (student_id, course_id, status)
  VALUES (smoke_student_id, smoke_course_id, 'active');

  SELECT count(*) INTO lesson_count FROM public.lessons WHERE course_id = smoke_course_id;
  IF lesson_count <> 1 THEN
    RAISE EXCEPTION 'enrolled student could not read the lesson';
  END IF;

  BEGIN
    UPDATE public.courses SET course_name = 'hacked' WHERE id = smoke_course_id;
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
    WHEN OTHERS THEN
      IF SQLERRM NOT ILIKE '%row-level security%' AND SQLERRM NOT ILIKE '%permission denied%' THEN
        RAISE;
      END IF;
  END;

  SELECT c.course_name INTO seen_name FROM public.courses c WHERE c.id = smoke_course_id;
  IF seen_name IS DISTINCT FROM 'RLS smoke course' THEN
    RAISE EXCEPTION 'student changed a course they do not teach (name=%)', seen_name;
  END IF;

  RESET ROLE;

  DELETE FROM public.enrollments WHERE course_id = smoke_course_id;
  DELETE FROM public.lessons WHERE course_id = smoke_course_id;
  DELETE FROM public.courses WHERE id = smoke_course_id;
  DELETE FROM public.users WHERE id IN (smoke_teacher_id, smoke_student_id);

  ELSE
    RAISE NOTICE 'Skipping course RLS smoke check; auth.uid(), anon, or authenticated is unavailable.';
  END IF;
END
$rls_check$;
