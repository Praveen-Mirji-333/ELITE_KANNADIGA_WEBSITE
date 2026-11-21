-- ============================================================================
-- ELITE KANNADIGA — CLEAR STALE EMAIL/PASSWORD BINDINGS & ALLOW UID RE-CLAIMING
-- Project URL: https://lmawrsmjyermswzwttbe.supabase.co
-- Run in Supabase SQL Editor:
--   https://supabase.com/dashboard/project/lmawrsmjyermswzwttbe/sql/new
--
-- What this script does:
--   1. Clears out old forgotten placeholder emails and passwords from existing
--      player profiles so they can freely bind their real Email & Password.
--   2. Preserves all player UIDs, In-Game Names, XP, levels, and tournament history.
--   3. Drops any restrictive triggers that blocked UID re-registration.
--   4. Installs `claim_or_register_player(p_name, p_uid, p_email, p_password)` RPC
--      with STRICT UID-EMAIL BINDING:
--        - UID has no email bound  → allow, bind permanently
--        - UID bound to SAME email → allow (same user), update password
--        - UID bound to DIFFERENT email → REJECT with clear error
--      So once a UID is bound to an email, that combination is locked.
--   5. Allows the Admin to view and share credentials from the PLAYERS tab.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Ensure raw_password and email columns exist
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS raw_password TEXT;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

-- 2. Drop restrictive immutable binding trigger that threw EMAIL_UID_BINDING_LOCKED
DROP TRIGGER IF EXISTS trg_enforce_immutable_email_uid_binding ON public.profiles;
DROP FUNCTION IF EXISTS public.enforce_immutable_email_uid_binding();

-- 3. Clear forgotten / placeholder emails and passwords for non-admin players
-- (Preserves Admin accounts, and preserves player UIDs, IGNs, Levels, XP, and stats)
UPDATE public.profiles
SET
  email = NULL,
  raw_password = NULL
WHERE id NOT IN (
  SELECT user_id FROM public.user_roles WHERE role = 'admin'
);

-- 4. RPC to clear forgotten credentials manually anytime from Admin Dashboard
CREATE OR REPLACE FUNCTION public.clear_forgotten_player_credentials()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_ids UUID[];
  v_count INT := 0;
BEGIN
  IF NOT (
    session_user IN ('postgres', 'supabase_admin')
    OR current_user IN ('postgres', 'supabase_admin')
    OR public.is_admin(auth.uid())
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin authorization required.');
  END IF;

  SELECT array_agg(DISTINCT user_id) INTO v_admin_ids FROM public.user_roles WHERE role = 'admin';

  UPDATE public.profiles
  SET email = NULL,
      raw_password = NULL
  WHERE NOT (id = ANY(COALESCE(v_admin_ids, '{}'::uuid[])));

  GET DIAGNOSTICS v_count = ROW_COUNT;

  RETURN jsonb_build_object('success', true, 'cleared_count', v_count);
END;
$$;

GRANT EXECUTE ON FUNCTION public.clear_forgotten_player_credentials() TO authenticated;

-- 5. Update check_registration_binding so it never blocks existing UIDs
CREATE OR REPLACE FUNCTION public.check_registration_binding(
  p_email TEXT,
  p_uid TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  -- Always available; strict binding is enforced by claim_or_register_player
  RETURN jsonb_build_object('available', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_registration_binding(TEXT, TEXT) TO anon, authenticated;

-- 6. Main RPC: Claim or Register Player with Name, UID, Email, and Password
-- Enforces strict UID-Email binding:
--   - UID has no email bound  -> allow, bind permanently
--   - UID bound to SAME email -> allow (same user), update password
--   - UID bound to DIFFERENT email -> REJECT
CREATE OR REPLACE FUNCTION public.claim_or_register_player(
  p_name TEXT,
  p_uid TEXT,
  p_email TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_uid TEXT := trim(COALESCE(p_uid, ''));
  v_ign TEXT := trim(COALESCE(p_name, ''));
  v_existing_profile RECORD;
  v_bound_email TEXT;
  v_email_conflict_uid TEXT;
  v_target_user_id UUID;
  v_instance_id UUID;
BEGIN
  IF v_email = '' OR v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please enter a valid email address.');
  END IF;
  IF v_uid = '' OR v_uid !~ '^\d+$' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Free Fire UID must contain numbers only.');
  END IF;
  IF length(COALESCE(p_password, '')) < 6 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Password must be at least 6 characters.');
  END IF;
  IF v_ign = '' THEN
    v_ign := 'Player_' || v_uid;
  END IF;

  SELECT id INTO v_instance_id FROM auth.instances LIMIT 1;
  v_instance_id := COALESCE(v_instance_id, '00000000-0000-0000-0000-000000000000'::uuid);

  -- Look up existing profile by Free Fire UID
  SELECT * INTO v_existing_profile
  FROM public.profiles
  WHERE trim(free_fire_uid) = v_uid
  LIMIT 1;

  IF v_existing_profile.id IS NOT NULL THEN
    -- UID found in profiles — check email binding
    v_bound_email := lower(trim(COALESCE(v_existing_profile.email, '')));

    -- CASE 1: UID is bound to a DIFFERENT email -> REJECT
    IF v_bound_email <> '' AND v_bound_email <> v_email THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'This Free Fire UID is already registered. Please login with your registered email and password, or contact admin if you forgot your credentials.'
      );
    END IF;

    -- CASE 2: UID unbound (email null/empty) OR same email -> allow, bind/update
    v_target_user_id := v_existing_profile.id;

    UPDATE public.profiles
    SET
      ign = v_ign,
      username = v_ign,
      email = v_email,
      raw_password = p_password,
      free_fire_uid = v_uid,
      updated_at = timezone('utc'::text, now())
    WHERE id = v_target_user_id;

    IF EXISTS (SELECT 1 FROM auth.users WHERE id = v_target_user_id) THEN
      DELETE FROM auth.users WHERE lower(trim(email)) = v_email AND id <> v_target_user_id;

      UPDATE auth.users
      SET
        email = v_email,
        encrypted_password = crypt(p_password, gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, timezone('utc'::text, now())),
        raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
          'email', v_email,
          'ign', v_ign,
          'username', v_ign,
          'free_fire_uid', v_uid
        ),
        updated_at = timezone('utc'::text, now())
      WHERE id = v_target_user_id;
    ELSE
      DELETE FROM auth.users WHERE lower(trim(email)) = v_email;

      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      )
      VALUES (
        v_instance_id, v_target_user_id, 'authenticated', 'authenticated', v_email,
        crypt(p_password, gen_salt('bf')), timezone('utc'::text, now()),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('email', v_email, 'free_fire_uid', v_uid, 'ign', v_ign, 'username', v_ign),
        timezone('utc'::text, now()), timezone('utc'::text, now())
      );
    END IF;

  ELSE
    -- CASE 3: Brand new player registration (UID not in profiles at all)

    -- Check if the given email belongs to a different UID already
    SELECT trim(free_fire_uid) INTO v_email_conflict_uid
    FROM public.profiles
    WHERE lower(trim(COALESCE(email, ''))) = v_email
      AND trim(COALESCE(free_fire_uid, '')) <> ''
    LIMIT 1;

    IF v_email_conflict_uid IS NOT NULL AND v_email_conflict_uid <> v_uid THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'This email is already registered with a different Free Fire UID. Please use your original email and password to login.'
      );
    END IF;

    SELECT id INTO v_target_user_id FROM auth.users WHERE lower(trim(email)) = v_email LIMIT 1;

    IF v_target_user_id IS NOT NULL THEN
      UPDATE auth.users
      SET
        encrypted_password = crypt(p_password, gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, timezone('utc'::text, now())),
        raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
          'email', v_email,
          'ign', v_ign,
          'username', v_ign,
          'free_fire_uid', v_uid
        ),
        updated_at = timezone('utc'::text, now())
      WHERE id = v_target_user_id;

      INSERT INTO public.profiles (
        id, player_id, username, ign, email, free_fire_uid, raw_password, created_at, is_public
      )
      VALUES (
        v_target_user_id, 'ELITE-' || floor(10000 + random() * 90000)::TEXT,
        v_ign, v_ign, v_email, v_uid, p_password, timezone('utc'::text, now()), true
      )
      ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        free_fire_uid = EXCLUDED.free_fire_uid,
        ign = EXCLUDED.ign,
        username = EXCLUDED.username,
        raw_password = EXCLUDED.raw_password;
    ELSE
      v_target_user_id := gen_random_uuid();

      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      )
      VALUES (
        v_instance_id, v_target_user_id, 'authenticated', 'authenticated', v_email,
        crypt(p_password, gen_salt('bf')), timezone('utc'::text, now()),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('email', v_email, 'free_fire_uid', v_uid, 'ign', v_ign, 'username', v_ign),
        timezone('utc'::text, now()), timezone('utc'::text, now())
      );

      INSERT INTO public.profiles (
        id, player_id, username, ign, email, free_fire_uid, raw_password, created_at, is_public
      )
      VALUES (
        v_target_user_id, 'ELITE-' || floor(10000 + random() * 90000)::TEXT,
        v_ign, v_ign, v_email, v_uid, p_password, timezone('utc'::text, now()), true
      );
    END IF;

  END IF;

  -- Ensure standard player role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_target_user_id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_target_user_id,
    'email', v_email,
    'free_fire_uid', v_uid,
    'ign', v_ign,
    'is_rebound', (v_existing_profile.id IS NOT NULL)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_or_register_player(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
