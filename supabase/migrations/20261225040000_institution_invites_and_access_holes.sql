-- Close self-service privilege escalation and add institution invitations.
--
-- Writes to memberships, invitations and enrollments go through the
-- SECURITY DEFINER functions below. Clients keep read access only.

-- ── Profiles: role and email are not self-editable ──────────────────────────

REVOKE ALL ON public.users FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.users FROM authenticated;
GRANT SELECT ON public.users TO authenticated;
GRANT UPDATE (first_name, last_name, language, updated_at) ON public.users TO authenticated;

-- Unused by the app, and it accepted any account id from any caller.
DROP FUNCTION IF EXISTS public.ensure_user_profile(uuid, text, text);

-- Internal helpers are only callable by the functions that own them.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.has_institution_role(uuid, text[]) TO authenticated;

-- The admin role comes from setting up an institution, never from metadata.
CREATE OR REPLACE FUNCTION app_private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  signup_intent text := NEW.raw_user_meta_data->>'signup_intent';
  requested_role text := NEW.raw_user_meta_data->>'user_role';
  first_name_value text := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'first_name', '')), '');
  last_name_value text := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'last_name', '')), '');
  requested_institution text := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'institution_name', '')), '');
  requested_type text := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'institution_type', '')), '');
  invite_token text := NEW.raw_user_meta_data->>'invite_token';
  valid_role public.user_role := 'student'::public.user_role;
  inst_id uuid;
  inst_name text;
BEGIN
  IF signup_intent = 'setup_institution' THEN
    valid_role := 'admin'::public.user_role;
  ELSIF signup_intent = 'create_courses' THEN
    valid_role := 'teacher'::public.user_role;
  ELSIF requested_role IN ('student', 'teacher') THEN
    valid_role := requested_role::public.user_role;
  END IF;

  INSERT INTO public.users (id, email, first_name, last_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(first_name_value, split_part(NEW.email, '@', 1)),
    COALESCE(last_name_value, ''),
    valid_role
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    first_name = COALESCE(EXCLUDED.first_name, public.users.first_name),
    last_name = COALESCE(EXCLUDED.last_name, public.users.last_name),
    role = EXCLUDED.role,
    updated_at = now();

  IF signup_intent = 'create_courses' THEN
    inst_name := COALESCE(
      requested_institution,
      NULLIF(trim(concat_ws(' ', first_name_value, last_name_value)), '') || ' Studio',
      split_part(NEW.email, '@', 1) || ' Studio'
    );

    INSERT INTO public.institutions (name, slug, institution_type, created_by)
    VALUES (inst_name, app_private.next_institution_slug(inst_name), 'independent', NEW.id)
    RETURNING id INTO inst_id;

    INSERT INTO public.institution_memberships (institution_id, user_id, role, status, joined_at)
    VALUES
      (inst_id, NEW.id, 'owner', 'active', now()),
      (inst_id, NEW.id, 'admin', 'active', now()),
      (inst_id, NEW.id, 'teacher', 'active', now())
    ON CONFLICT (institution_id, user_id, role) DO NOTHING;

    PERFORM app_private.refresh_legacy_user_fields(NEW.id);
  ELSIF signup_intent = 'setup_institution' THEN
    inst_name := COALESCE(requested_institution, split_part(NEW.email, '@', 1) || ' Organization');

    IF requested_type NOT IN (
      'independent',
      'private_school',
      'public_school',
      'higher_education',
      'tutoring_center',
      'training_provider',
      'nonprofit',
      'company',
      'other'
    ) THEN
      requested_type := 'other';
    END IF;

    INSERT INTO public.institutions (name, slug, institution_type, created_by)
    VALUES (inst_name, app_private.next_institution_slug(inst_name), requested_type, NEW.id)
    RETURNING id INTO inst_id;

    INSERT INTO public.institution_memberships (institution_id, user_id, role, status, joined_at)
    VALUES
      (inst_id, NEW.id, 'owner', 'active', now()),
      (inst_id, NEW.id, 'admin', 'active', now())
    ON CONFLICT (institution_id, user_id, role) DO NOTHING;

    PERFORM app_private.refresh_legacy_user_fields(NEW.id);
  END IF;

  PERFORM app_private.accept_pending_invite(NEW.id, NEW.email, invite_token);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_private.handle_new_user() FROM PUBLIC;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- ── Memberships: read-only for clients ──────────────────────────────────────

DROP POLICY IF EXISTS memberships_admin_insert ON public.institution_memberships;
DROP POLICY IF EXISTS memberships_admin_update ON public.institution_memberships;
REVOKE ALL ON public.institution_memberships FROM anon, authenticated;
GRANT SELECT ON public.institution_memberships TO authenticated;

-- Institutions are created by sign-up, and only descriptive fields change later.
DROP POLICY IF EXISTS institutions_self_insert ON public.institutions;
REVOKE ALL ON public.institutions FROM anon, authenticated;
GRANT SELECT ON public.institutions TO authenticated;
GRANT UPDATE (name, legal_name, brand_name, website_url, logo_url) ON public.institutions TO authenticated;

-- ── Courses: the course's own teacher and institution admins can edit ───────

CREATE OR REPLACE FUNCTION public.is_course_teacher(course_uuid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.courses c
    WHERE c.id = course_uuid
      AND (
        (c.institution_id IS NULL AND c.teacher_id = auth.uid())
        OR (
          c.teacher_id = auth.uid()
          AND app_private.has_institution_role(c.institution_id, ARRAY['owner', 'admin', 'teacher'])
        )
        OR app_private.has_institution_role(c.institution_id, ARRAY['owner', 'admin'])
      )
  );
$$;
COMMENT ON FUNCTION public.is_course_teacher(uuid) IS
  'Can the current user edit this course: its teacher while still in the institution, or an institution admin.';

-- Course rows hold the roster, so neither visitors nor enrolled students read
-- them directly. The join page uses get_join_course() instead.
DROP POLICY IF EXISTS courses_published_join_view ON public.courses;
DROP POLICY IF EXISTS courses_member_select ON public.courses;
DROP POLICY IF EXISTS courses_staff_write ON public.courses;
REVOKE ALL ON public.courses FROM anon;

CREATE POLICY courses_member_select ON public.courses
  FOR SELECT
  TO authenticated
  USING (
    (institution_id IS NULL AND teacher_id = auth.uid())
    OR app_private.has_institution_role(institution_id, ARRAY['owner', 'admin', 'teacher'])
  );

CREATE POLICY courses_staff_write ON public.courses
  FOR ALL
  TO authenticated
  USING (
    (institution_id IS NULL AND teacher_id = auth.uid())
    OR (
      teacher_id = auth.uid()
      AND app_private.has_institution_role(institution_id, ARRAY['owner', 'admin', 'teacher'])
    )
    OR app_private.has_institution_role(institution_id, ARRAY['owner', 'admin'])
  )
  WITH CHECK (
    (institution_id IS NULL AND teacher_id = auth.uid())
    OR (
      teacher_id = auth.uid()
      AND app_private.has_institution_role(institution_id, ARRAY['owner', 'admin', 'teacher'])
    )
    OR app_private.has_institution_role(institution_id, ARRAY['owner', 'admin'])
  );

-- ── Joining a course ────────────────────────────────────────────────────────

-- The table has an updated_at trigger but never had the column, so every update failed.
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP POLICY IF EXISTS enrollments_self_insert ON public.enrollments;
DROP POLICY IF EXISTS enrollments_self_update ON public.enrollments;

CREATE OR REPLACE FUNCTION public.get_join_course(p_course_id uuid)
RETURNS TABLE (id uuid, course_name text, course_description text, is_teacher boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT c.id, c.course_name::text, c.course_description::text, COALESCE(c.teacher_id = auth.uid(), false)
  FROM public.courses c
  WHERE c.id = p_course_id
    AND c.visibility_settings @> '{"visible": true, "enrollment": true}'::jsonb;
$$;

CREATE OR REPLACE FUNCTION public.join_course(p_course_id uuid, p_source text DEFAULT 'link')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_user public.users%ROWTYPE;
  v_institution_id uuid;
BEGIN
  SELECT * INTO v_user FROM public.users u WHERE u.id = auth.uid();
  IF v_user.id IS NULL THEN
    RAISE EXCEPTION 'Sign in to join this course.' USING ERRCODE = '42501';
  END IF;

  SELECT c.institution_id INTO v_institution_id
  FROM public.courses c
  WHERE c.id = p_course_id
    AND c.teacher_id IS DISTINCT FROM v_user.id
    AND c.visibility_settings @> '{"visible": true, "enrollment": true}'::jsonb;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This course is not open for joining.' USING ERRCODE = '42501';
  END IF;

  IF v_institution_id IS NOT NULL THEN
    INSERT INTO public.institution_memberships AS m (institution_id, user_id, role, status, joined_at)
    VALUES (v_institution_id, v_user.id, 'student', 'active', now())
    ON CONFLICT (institution_id, user_id, role) DO NOTHING;

    IF NOT EXISTS (
      SELECT 1 FROM public.institution_memberships m
      WHERE m.institution_id = v_institution_id AND m.user_id = v_user.id
        AND m.role = 'student' AND m.status = 'active'
    ) THEN
      RAISE EXCEPTION 'Your access to this institution has ended. Contact the institution.' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.enrollments AS e (course_id, student_id, status, enrolled_at, metadata)
  VALUES (
    p_course_id, v_user.id, 'active', now(),
    jsonb_build_object(
      'display_name', COALESCE(NULLIF(trim(concat_ws(' ', v_user.first_name, v_user.last_name)), ''), v_user.email),
      'email', v_user.email,
      'first_name', COALESCE(v_user.first_name, ''),
      'last_name', COALESCE(v_user.last_name, ''),
      'joined_via', left(COALESCE(p_source, 'link'), 40),
      'last_joined_at', now()
    )
  )
  ON CONFLICT (student_id, course_id) DO UPDATE SET
    status = 'active',
    metadata = COALESCE(e.metadata, '{}'::jsonb) || EXCLUDED.metadata;
END;
$$;

-- ── Invitations ─────────────────────────────────────────────────────────────

-- Owners can invite admins; owners and admins can invite teachers.
-- Returns the token once. Only its hash is stored.
CREATE OR REPLACE FUNCTION public.create_institution_invite(
  p_institution_id uuid,
  p_email text,
  p_role text DEFAULT 'teacher'
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_email text := lower(trim(COALESCE(p_email, '')));
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
BEGIN
  IF p_role IS NULL OR p_role NOT IN ('teacher', 'admin') THEN
    RAISE EXCEPTION 'Invitations can be for a teacher or an admin.' USING ERRCODE = '22023';
  END IF;
  IF NOT app_private.has_institution_role(
    p_institution_id,
    CASE WHEN p_role = 'admin' THEN ARRAY['owner'] ELSE ARRAY['owner', 'admin'] END
  ) THEN
    RAISE EXCEPTION 'You do not have permission to send this invitation.' USING ERRCODE = '42501';
  END IF;
  IF v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RAISE EXCEPTION 'Enter a valid email address.' USING ERRCODE = '22023';
  END IF;

  -- A new link replaces any earlier one for the same person and role.
  UPDATE public.institution_invites i
  SET status = 'revoked', updated_at = now()
  WHERE i.institution_id = p_institution_id
    AND lower(i.email) = v_email
    AND i.role = p_role
    AND i.status = 'pending';

  INSERT INTO public.institution_invites (institution_id, email, role, token_hash, invited_by, expires_at)
  VALUES (
    p_institution_id, v_email, p_role,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    auth.uid(), now() + interval '14 days'
  );

  RETURN v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_institution_invites(p_institution_id uuid)
RETURNS TABLE (id uuid, email text, role text, expires_at timestamptz, expired boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT i.id, i.email, i.role, i.expires_at, i.expires_at <= now()
  FROM public.institution_invites i
  WHERE i.institution_id = p_institution_id
    AND i.status = 'pending'
    AND app_private.has_institution_role(p_institution_id, ARRAY['owner', 'admin'])
  ORDER BY i.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.revoke_institution_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
BEGIN
  UPDATE public.institution_invites i
  SET status = 'revoked', updated_at = now()
  WHERE i.id = p_invite_id
    AND i.status = 'pending'
    AND app_private.has_institution_role(
      i.institution_id,
      CASE WHEN i.role = 'admin' THEN ARRAY['owner'] ELSE ARRAY['owner', 'admin'] END
    );
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation cannot be cancelled.' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- Whoever holds the link can see what it is for before signing in.
CREATE OR REPLACE FUNCTION public.preview_institution_invite(p_token text)
RETURNS TABLE (institution_name text, email text, role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT inst.name, i.email, i.role
  FROM public.institution_invites i
  JOIN public.institutions inst ON inst.id = i.institution_id
  WHERE i.token_hash = encode(extensions.digest(COALESCE(p_token, ''), 'sha256'), 'hex')
    AND i.status = 'pending'
    AND i.expires_at > now();
$$;

CREATE OR REPLACE FUNCTION public.accept_institution_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
DECLARE
  v_email text;
  v_institution_id uuid;
BEGIN
  SELECT au.email INTO v_email FROM auth.users au WHERE au.id = auth.uid();
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Sign in to accept this invitation.' USING ERRCODE = '42501';
  END IF;

  v_institution_id := app_private.accept_pending_invite(auth.uid(), v_email, p_token);
  IF v_institution_id IS NULL THEN
    RAISE EXCEPTION 'This invitation has expired, was already used, or is for another email address.'
      USING ERRCODE = '42501';
  END IF;
  RETURN v_institution_id;
END;
$$;

-- ── Members ─────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.list_institution_members(p_institution_id uuid)
RETURNS TABLE (user_id uuid, first_name text, last_name text, email text, roles text[], joined_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
  SELECT u.id, u.first_name::text, u.last_name::text, u.email::text, array_agg(m.role), min(m.joined_at)
  FROM public.institution_memberships m
  JOIN public.users u ON u.id = m.user_id
  WHERE m.institution_id = p_institution_id
    AND m.status = 'active'
    AND app_private.has_institution_role(p_institution_id, ARRAY['owner', 'admin'])
  GROUP BY u.id
  ORDER BY min(m.joined_at), u.email;
$$;

-- Owners cannot be removed here, and only an owner can remove an admin.
CREATE OR REPLACE FUNCTION public.remove_institution_member(p_institution_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, app_private, pg_temp
SET row_security = off
AS $$
BEGIN
  IF app_private.user_has_institution_role(p_user_id, p_institution_id, ARRAY['owner'])
    OR NOT app_private.has_institution_role(
      p_institution_id,
      CASE
        WHEN app_private.user_has_institution_role(p_user_id, p_institution_id, ARRAY['admin'])
        THEN ARRAY['owner'] ELSE ARRAY['owner', 'admin']
      END
    )
  THEN
    RAISE EXCEPTION 'You cannot remove this person.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.institution_memberships m
  SET status = 'removed', updated_at = now()
  WHERE m.institution_id = p_institution_id AND m.user_id = p_user_id AND m.status = 'active';

  PERFORM app_private.refresh_legacy_user_fields(p_user_id);
END;
$$;

-- ── Function access ─────────────────────────────────────────────────────────

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.is_course_teacher(uuid)',
    'public.get_join_course(uuid)',
    'public.join_course(uuid, text)',
    'public.create_institution_invite(uuid, text, text)',
    'public.list_institution_invites(uuid)',
    'public.revoke_institution_invite(uuid)',
    'public.preview_institution_invite(text)',
    'public.accept_institution_invite(text)',
    'public.list_institution_members(uuid)',
    'public.remove_institution_member(uuid, uuid)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END $$;

-- Both landing pages open before sign-in.
GRANT EXECUTE ON FUNCTION public.get_join_course(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.preview_institution_invite(text) TO anon;
