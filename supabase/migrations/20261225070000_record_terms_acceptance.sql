-- Keep which version of the terms each person accepted at sign-up, and when.
-- Clients cannot write these columns: updates on public.users are granted per column.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;

CREATE OR REPLACE FUNCTION app_private.record_terms_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
BEGIN
  UPDATE public.users
  SET terms_version = left(NEW.raw_user_meta_data->>'terms_version', 40), terms_accepted_at = now()
  WHERE id = NEW.id AND NULLIF(NEW.raw_user_meta_data->>'terms_version', '') IS NOT NULL;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION app_private.record_terms_acceptance() FROM PUBLIC, anon, authenticated;

-- Triggers fire in name order, so this runs after on_auth_user_created adds the profile.
DROP TRIGGER IF EXISTS on_auth_user_terms ON auth.users;
CREATE TRIGGER on_auth_user_terms
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app_private.record_terms_acceptance();
