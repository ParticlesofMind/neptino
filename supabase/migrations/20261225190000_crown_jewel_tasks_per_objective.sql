-- The crown-jewel course (20261225180000) wrote each lesson's total number of tasks into session_rows[n].tasks,
-- but Neptino reads that field as tasks per objective. Every lesson of that course has one task per objective.
UPDATE public.courses
SET curriculum_data = jsonb_set(curriculum_data, '{session_rows}', (
  SELECT jsonb_agg(CASE WHEN row->>'template_id' = 'sil-lesson' AND jsonb_array_length(row->'task_names') = (row->>'topics')::int * (row->>'objectives')::int
                        THEN row || '{"tasks":1}'::jsonb ELSE row END ORDER BY ord)
  FROM jsonb_array_elements(curriculum_data->'session_rows') WITH ORDINALITY AS r(row, ord)))
WHERE id = '5776c3c6-bd86-458d-bcf1-9dfd33573ac2' AND jsonb_typeof(curriculum_data->'session_rows') = 'array';
