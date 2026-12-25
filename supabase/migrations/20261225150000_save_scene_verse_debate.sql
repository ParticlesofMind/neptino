-- Students can save their work on three more kinds of card: scene, verse and debate.
-- As before otherwise. CREATE OR REPLACE keeps the function's existing permissions.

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
      'text-editor', 'code-editor', 'whiteboard', 'chat',
      'scene', 'verse', 'debate'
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
