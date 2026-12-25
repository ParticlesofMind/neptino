-- Students read a lesson on the paper their teacher chose: its size, direction and margins.
-- Otherwise the same function as in 20261225090000.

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
    'generation_settings', jsonb_build_object(
      'teacher_name', c.generation_settings->'teacher_name',
      'page_size', c.generation_settings->'page_size',
      'page_orientation', c.generation_settings->'page_orientation',
      'margins_mm', c.generation_settings->'margins_mm'
    ),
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
