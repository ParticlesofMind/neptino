-- Accounts made with "Continue with Apple" in the iPhone app.
--
-- Apple gives an email address and perhaps a name, never whether someone teaches.
-- The app asks that straight after the first sign-in and calls finish_sign_up().
-- Creating these functions changes no existing data.

CREATE OR REPLACE FUNCTION public.finish_sign_up(
  p_first_name text,
  p_last_name text DEFAULT '',
  p_teaches boolean DEFAULT false,
  p_terms_version text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_metadata jsonb;
  v_first text := left(NULLIF(trim(COALESCE(p_first_name, '')), ''), 100);
  v_last text := left(trim(COALESCE(p_last_name, '')), 100);
  v_institution uuid;
  v_name text;
BEGIN
  -- Locked, so that two taps cannot make two workspaces.
  SELECT u.email, COALESCE(u.raw_user_meta_data, '{}'::jsonb) INTO v_email, v_metadata
  FROM auth.users u WHERE u.id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Log in to finish signing up.' USING ERRCODE = '42501';
  END IF;

  -- Signing up is finished once. Every other way of signing up sets this from the start.
  IF v_metadata ? 'signup_intent' THEN
    RETURN;
  END IF;

  UPDATE auth.users u
  SET raw_user_meta_data = v_metadata || jsonb_strip_nulls(jsonb_build_object(
    'signup_intent', CASE WHEN p_teaches THEN 'create_courses' ELSE 'learn_independently' END,
    'first_name', v_first,
    'last_name', NULLIF(v_last, ''),
    'terms_version', left(p_terms_version, 100)
  ))
  WHERE u.id = v_user_id;

  UPDATE public.users u
  SET first_name = COALESCE(v_first, u.first_name),
      last_name = COALESCE(NULLIF(v_last, ''), u.last_name),
      updated_at = now()
  WHERE u.id = v_user_id;

  IF p_teaches AND NOT EXISTS (
    SELECT 1 FROM public.institution_memberships m
    WHERE m.user_id = v_user_id AND m.role IN ('owner', 'admin', 'teacher') AND m.status = 'active'
  ) THEN
    v_name := COALESCE(NULLIF(trim(concat_ws(' ', v_first, v_last)), ''), split_part(v_email, '@', 1)) || ' Studio';

    INSERT INTO public.institutions (name, slug, institution_type, created_by)
    VALUES (v_name, app_private.next_institution_slug(v_name), 'independent', v_user_id)
    RETURNING id INTO v_institution;

    INSERT INTO public.institution_memberships (institution_id, user_id, role, status, joined_at)
    VALUES
      (v_institution, v_user_id, 'owner', 'active', now()),
      (v_institution, v_user_id, 'admin', 'active', now()),
      (v_institution, v_user_id, 'teacher', 'active', now());

    PERFORM app_private.refresh_legacy_user_fields(v_user_id);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.finish_sign_up(text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_sign_up(text, text, boolean, text) TO authenticated;

-- The same function as before, except that a fresh sign-in with Apple counts like a fresh password:
-- people without a password must be able to delete their account too.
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

  -- An open session on a shared computer is not enough, unless signing up with Apple was never finished:
  -- that account holds nothing yet, and someone who turns out to be too young must be able to leave.
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = v_user_id
      AND u.raw_app_meta_data->>'provider' = 'apple'
      AND NOT COALESCE(u.raw_user_meta_data, '{}'::jsonb) ? 'signup_intent'
      AND NOT EXISTS (SELECT 1 FROM public.enrollments e WHERE e.student_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM public.institution_memberships m WHERE m.user_id = u.id)
  ) AND NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(auth.jwt()->'amr') = 'array' THEN auth.jwt()->'amr' ELSE '[]'::jsonb END
    ) AS method
    WHERE method->>'method' IN ('password', 'oauth')
      AND (method->>'timestamp')::numeric > extract(epoch FROM now()) - 600
  ) THEN
    RAISE EXCEPTION 'Log in again to delete your account.' USING ERRCODE = '42501';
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
