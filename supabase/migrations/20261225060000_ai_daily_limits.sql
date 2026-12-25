-- Daily limits on AI use, so open sign-up cannot run up the AI bill.
--
-- Adds new objects only; no existing data is read or changed. Counts live in
-- app_private and are reachable only through public.consume_ai_allowance.
-- To change a limit: UPDATE app_private.ai_limits SET per_person = ... WHERE kind = ...;

CREATE TABLE app_private.ai_limits (
  kind text PRIMARY KEY,
  per_person integer NOT NULL CHECK (per_person >= 0),
  -- Shared by everyone, because one person can open many accounts.
  everyone integer NOT NULL CHECK (everyone >= 0)
);

INSERT INTO app_private.ai_limits (kind, per_person, everyone) VALUES
  ('chat', 60, 2000),
  ('authoring', 60, 500);

CREATE TABLE app_private.ai_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL REFERENCES app_private.ai_limits(kind),
  day date NOT NULL,
  used integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, kind, day)
);

CREATE INDEX ai_usage_day_idx ON app_private.ai_usage (day);

CREATE TABLE app_private.ai_usage_totals (
  kind text NOT NULL REFERENCES app_private.ai_limits(kind),
  day date NOT NULL,
  used integer NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, day)
);

ALTER TABLE app_private.ai_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.ai_usage_totals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.ai_limits, app_private.ai_usage, app_private.ai_usage_totals
  FROM PUBLIC, anon, authenticated;

-- Uses up one request for the signed-in caller. Returns 'ok', 'person_limit' or
-- 'everyone_limit'; refused requests are not counted. Days are in UTC.
CREATE FUNCTION public.consume_ai_allowance(p_kind text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  caller uuid := auth.uid();
  today date := (now() AT TIME ZONE 'utc')::date;
  allowed app_private.ai_limits%ROWTYPE;
  total_used integer;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO allowed FROM app_private.ai_limits WHERE kind = p_kind;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown AI allowance' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app_private.ai_usage_totals (kind, day) VALUES (p_kind, today)
  ON CONFLICT DO NOTHING;
  IF FOUND THEN
    -- First request of the day: clear out old counts, so no cron job is needed.
    DELETE FROM app_private.ai_usage WHERE day < today - 30;
    DELETE FROM app_private.ai_usage_totals WHERE day < today - 30;
  END IF;

  -- Locking the total makes simultaneous requests take turns.
  SELECT used INTO total_used FROM app_private.ai_usage_totals
  WHERE kind = p_kind AND day = today FOR UPDATE;
  IF total_used >= allowed.everyone THEN
    RETURN 'everyone_limit';
  END IF;

  INSERT INTO app_private.ai_usage AS usage (user_id, kind, day, used)
  SELECT caller, p_kind, today, 1 WHERE allowed.per_person > 0
  ON CONFLICT (user_id, kind, day) DO UPDATE SET used = usage.used + 1
  WHERE usage.used < allowed.per_person;
  IF NOT FOUND THEN
    RETURN 'person_limit';
  END IF;

  UPDATE app_private.ai_usage_totals SET used = used + 1 WHERE kind = p_kind AND day = today;
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_allowance(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ai_allowance(text) TO authenticated;
