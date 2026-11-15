-- ============================================================================
-- ELITE KANNADIGA — MULTI-GUILD MANAGEMENT MIGRATION
-- Project URL: https://lmawrsmjyermswzwttbe.supabase.co
-- Run this in the Supabase SQL Editor:
--   https://supabase.com/dashboard/project/lmawrsmjyermswzwttbe/sql/new
--
-- What this script enables:
--   1. Ensures the `guilds` table is fully accessible for multi-guild creation.
--   2. Grants admin accounts full INSERT, UPDATE, and DELETE policies on `public.guilds`.
--   3. Allows users to view all created guilds and their rosters.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.guilds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  logo_url TEXT,
  banner_url TEXT,
  leader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  glory_points INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on guilds table
ALTER TABLE public.guilds ENABLE ROW LEVEL SECURITY;

-- 1. Everyone can view all guilds
DROP POLICY IF EXISTS "Guilds viewable by everyone" ON public.guilds;
CREATE POLICY "Guilds viewable by everyone"
  ON public.guilds FOR SELECT
  USING (true);

-- 2. Admins can create / insert as many guilds as they want
DROP POLICY IF EXISTS "Admins can insert guilds" ON public.guilds;
CREATE POLICY "Admins can insert guilds"
  ON public.guilds FOR INSERT
  WITH CHECK (public.is_admin(auth.uid()));

-- 3. Admins and guild leaders can update guild details
DROP POLICY IF EXISTS "Guild leaders and admins manage guild" ON public.guilds;
CREATE POLICY "Guild leaders and admins manage guild"
  ON public.guilds FOR UPDATE
  USING (auth.uid() = leader_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = leader_id OR public.is_admin(auth.uid()));

-- 4. Admins can delete guilds
DROP POLICY IF EXISTS "Admins can delete guilds" ON public.guilds;
CREATE POLICY "Admins can delete guilds"
  ON public.guilds FOR DELETE
  USING (public.is_admin(auth.uid()));

-- Ensure initial official ELITE ARMY guild exists
INSERT INTO public.guilds (name, slug, description, glory_points)
VALUES (
  'ELITE ARMY',
  'elite-army',
  'The official competitive Free Fire roster of ELITE Kannada. Squad scrims and state tournament squad.',
  0
)
ON CONFLICT (name) DO NOTHING;

