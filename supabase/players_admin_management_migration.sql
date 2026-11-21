-- ============================================================================
-- ELITE KANNADIGA — PLAYERS ADMIN MANAGEMENT MIGRATION
-- Project URL: https://lmawrsmjyermswzwttbe.supabase.co
-- Run in Supabase SQL Editor:
--   https://supabase.com/dashboard/project/lmawrsmjyermswzwttbe/sql/new
--
-- This migration enables the Admin PLAYERS tab to:
--   1. Add `raw_password` to `public.profiles` so admin can view/manage passwords
--   2. Provide `admin_fetch_players()` RPC to securely load all players for admin
--   3. Provide `admin_update_player()` RPC to update Player Name, UID, Email,
--      and Password in BOTH public.profiles and auth.users (re-encrypting with bcrypt)
--   4. Provide `admin_delete_player()` RPC for account removal
--   5. Update `register_with_email_and_uid()` to save raw_password on signup
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Add raw_password to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS raw_password TEXT;

-- 2. Update registration RPC to store raw_password
CREATE OR REPLACE FUNCTION public.register_with_email_and_uid(
  p_email TEXT,
  p_password TEXT,
  p_uid TEXT,
  p_ign TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_uid TEXT := trim(COALESCE(p_uid, ''));
  v_ign TEXT;
  v_check JSONB;
  v_user_id UUID := gen_random_uuid();
  v_instance_id UUID;
BEGIN
  IF length(COALESCE(p_password, '')) < 6 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Password must be at least 6 characters.');
  END IF;

  v_check := public.check_registration_binding(v_email, v_uid);
  IF NOT COALESCE((v_check->>'available')::BOOLEAN, false) THEN
    RETURN jsonb_build_object(
      'success', false,
      'code', v_check->>'code',
      'error', v_check->>'message'
    );
  END IF;

  v_ign := COALESCE(
    NULLIF(trim(COALESCE(p_ign, '')), ''),
    NULLIF(SPLIT_PART(v_email, '@', 1), ''),
    'Player_' || v_uid
  );

  SELECT id INTO v_instance_id FROM auth.instances LIMIT 1;
  v_instance_id := COALESCE(v_instance_id, '00000000-0000-0000-0000-000000000000'::uuid);

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  )
  VALUES (
    v_instance_id,
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    timezone('utc'::text, now()),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('email', v_email, 'free_fire_uid', v_uid, 'ign', v_ign, 'username', v_ign),
    timezone('utc'::text, now()),
    timezone('utc'::text, now()),
    '',
    '',
    '',
    ''
  );

  -- Store raw_password and details on profiles
  INSERT INTO public.profiles (
    id,
    player_id,
    username,
    ign,
    email,
    free_fire_uid,
    raw_password,
    created_at,
    is_public
  )
  VALUES (
    v_user_id,
    'ELITE-' || floor(10000 + random() * 90000)::TEXT,
    v_ign,
    v_ign,
    v_email,
    v_uid,
    p_password,
    timezone('utc'::text, now()),
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    free_fire_uid = EXCLUDED.free_fire_uid,
    ign = EXCLUDED.ign,
    username = EXCLUDED.username,
    raw_password = EXCLUDED.raw_password;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user_id,
    'email', v_email,
    'free_fire_uid', v_uid,
    'ign', v_ign
  );
END;
$$;

-- 3. RPC to fetch all players for Admin
CREATE OR REPLACE FUNCTION public.admin_fetch_players()
RETURNS TABLE (
  id UUID,
  player_id TEXT,
  ign TEXT,
  username TEXT,
  full_name TEXT,
  free_fire_uid TEXT,
  email TEXT,
  raw_password TEXT,
  role TEXT,
  total_xp INT,
  level INT,
  login_streak INT,
  longest_login_streak INT,
  last_login_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  avatar_url TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT (
    session_user IN ('postgres', 'supabase_admin')
    OR current_user IN ('postgres', 'supabase_admin')
    OR public.is_admin(auth.uid())
  ) THEN
    RAISE EXCEPTION 'Admin authorization required.';
  END IF;

  -- Backfill any auth.users that may be missing a profile row
  INSERT INTO public.profiles (id, player_id, username, ign, email, free_fire_uid, created_at, is_public)
  SELECT
    u.id,
    'ELITE-' || floor(10000 + random() * 90000)::TEXT,
    COALESCE(NULLIF(trim(u.raw_user_meta_data->>'username'), ''), SPLIT_PART(u.email, '@', 1), 'Player'),
    COALESCE(NULLIF(trim(u.raw_user_meta_data->>'ign'), ''), SPLIT_PART(u.email, '@', 1), 'Player'),
    lower(trim(u.email)),
    NULLIF(trim(u.raw_user_meta_data->>'free_fire_uid'), ''),
    u.created_at,
    true
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE p.id IS NULL
  ON CONFLICT (id) DO NOTHING;

  RETURN QUERY
  SELECT
    COALESCE(p.id, u.id) AS id,
    COALESCE(p.player_id, 'ELITE-' || SUBSTRING(COALESCE(p.id, u.id)::TEXT, 1, 5)) AS player_id,
    COALESCE(NULLIF(trim(p.ign), ''), NULLIF(trim(p.username), ''), NULLIF(trim(u.raw_user_meta_data->>'ign'), ''), SPLIT_PART(u.email, '@', 1), 'Player') AS ign,
    COALESCE(NULLIF(trim(p.username), ''), NULLIF(trim(p.ign), ''), 'Player') AS username,
    COALESCE(p.full_name, '') AS full_name,
    COALESCE(NULLIF(trim(p.free_fire_uid), ''), NULLIF(trim(u.raw_user_meta_data->>'free_fire_uid'), ''), '') AS free_fire_uid,
    COALESCE(NULLIF(trim(p.email), ''), lower(trim(u.email)), '') AS email,
    COALESCE(p.raw_password, '') AS raw_password,
    COALESCE(ur.role, 'user') AS role,
    COALESCE(p.total_xp, 0)::INT AS total_xp,
    COALESCE(p.level, 1)::INT AS level,
    COALESCE(p.login_streak, 0)::INT AS login_streak,
    COALESCE(p.longest_login_streak, 0)::INT AS longest_login_streak,
    p.last_login_date,
    COALESCE(p.created_at, u.created_at) AS created_at,
    p.avatar_url
  FROM auth.users u
  FULL OUTER JOIN public.profiles p ON p.id = u.id
  LEFT JOIN LATERAL (
    SELECT user_roles.role FROM public.user_roles WHERE user_roles.user_id = COALESCE(p.id, u.id) ORDER BY (user_roles.role = 'admin') DESC LIMIT 1
  ) ur ON true
  ORDER BY COALESCE(p.created_at, u.created_at) DESC NULLS LAST;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_fetch_players() TO authenticated;

-- 4. RPC for Admin to update player credentials & details
CREATE OR REPLACE FUNCTION public.admin_update_player(
  p_player_id UUID,
  p_ign TEXT,
  p_uid TEXT,
  p_email TEXT,
  p_password TEXT DEFAULT NULL,
  p_full_name TEXT DEFAULT NULL,
  p_role TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_clean_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_clean_uid TEXT := trim(COALESCE(p_uid, ''));
  v_clean_ign TEXT := trim(COALESCE(p_ign, ''));
  v_clean_pass TEXT := trim(COALESCE(p_password, ''));
  v_clean_name TEXT := trim(COALESCE(p_full_name, ''));
  v_clean_role TEXT := lower(trim(COALESCE(p_role, '')));
BEGIN
  -- Security check: Must be Admin
  IF NOT (
    session_user IN ('postgres', 'supabase_admin')
    OR current_user IN ('postgres', 'supabase_admin')
    OR public.is_admin(auth.uid())
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin authorization required.');
  END IF;

  IF v_clean_email = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Email address cannot be empty.');
  END IF;

  IF v_clean_uid = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Free Fire UID cannot be empty.');
  END IF;

  IF v_clean_ign = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Player Name (IGN) cannot be empty.');
  END IF;

  IF v_clean_pass <> '' AND length(v_clean_pass) < 6 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Password must be at least 6 characters.');
  END IF;

  -- 1. Update public.profiles
  UPDATE public.profiles
  SET
    ign = v_clean_ign,
    username = v_clean_ign,
    free_fire_uid = v_clean_uid,
    email = v_clean_email,
    full_name = CASE WHEN v_clean_name <> '' THEN v_clean_name ELSE full_name END,
    raw_password = CASE WHEN v_clean_pass <> '' THEN v_clean_pass ELSE raw_password END,
    updated_at = timezone('utc'::text, now())
  WHERE id = p_player_id;

  -- 2. Update auth.users credentials directly
  UPDATE auth.users
  SET
    email = v_clean_email,
    encrypted_password = CASE 
      WHEN v_clean_pass <> '' THEN crypt(v_clean_pass, gen_salt('bf'))
      ELSE encrypted_password
    END,
    raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
      'email', v_clean_email,
      'ign', v_clean_ign,
      'username', v_clean_ign,
      'free_fire_uid', v_clean_uid
    ),
    email_confirmed_at = COALESCE(email_confirmed_at, timezone('utc'::text, now())),
    updated_at = timezone('utc'::text, now())
  WHERE id = p_player_id;

  -- 3. Update user role if requested
  IF v_clean_role IN ('admin', 'user') THEN
    DELETE FROM public.user_roles WHERE user_id = p_player_id;
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_player_id, v_clean_role);
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_player(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 5. RPC for Admin to delete a player cleanly
CREATE OR REPLACE FUNCTION public.admin_delete_player(p_player_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT (
    session_user IN ('postgres', 'supabase_admin')
    OR current_user IN ('postgres', 'supabase_admin')
    OR public.is_admin(auth.uid())
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin authorization required.');
  END IF;

  IF p_player_id = auth.uid() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cannot delete your own admin account while logged in.');
  END IF;

  -- Remove related records
  IF to_regclass('public.tournament_registrations') IS NOT NULL THEN
    DELETE FROM public.tournament_registrations WHERE user_id = p_player_id;
  END IF;
  IF to_regclass('public.guild_members') IS NOT NULL THEN
    DELETE FROM public.guild_members WHERE user_id = p_player_id;
  END IF;
  IF to_regclass('public.user_achievements') IS NOT NULL THEN
    DELETE FROM public.user_achievements WHERE user_id = p_player_id;
  END IF;
  IF to_regclass('public.xp_transactions') IS NOT NULL THEN
    DELETE FROM public.xp_transactions WHERE user_id = p_player_id;
  END IF;

  DELETE FROM public.user_roles WHERE user_id = p_player_id;
  DELETE FROM public.profiles WHERE id = p_player_id;
  DELETE FROM auth.users WHERE id = p_player_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_player(UUID) TO authenticated;
