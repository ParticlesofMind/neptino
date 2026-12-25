-- A card sent without its answer key now says so (keyHidden). Otherwise a page that
-- knows a task is handed in, but still holds the card from before, marks it wrong.
-- Nothing else in this function changes.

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
    ), 'keyHidden', true);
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
      'fillText', regexp_replace(COALESCE(v_content->>'fillText', ''), '\[[^\]]+\]', '[ ]', 'g'),
      'keyHidden', true
    );
  ELSIF v_type = 'voice-recorder' THEN
    v_content := v_content - 'transcript';
  END IF;

  RETURN jsonb_set(p_card, '{content}', v_content);
END;
$$;
