-- ============================================================
-- ELITE KANNADIGA — GUILD TEST ANNOUNCEMENTS & SPIN WHEEL REGISTRATIONS
-- Run this in the Supabase SQL Editor or via Supabase MCP execute_sql.
-- Safe to re-run multiple times (idempotent).
-- ============================================================

-- 1. Guild Test Announcements Table
CREATE TABLE IF NOT EXISTS public.guild_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'Guild Trial Test',
  test_date DATE NOT NULL,
  weekday TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  guild_id UUID REFERENCES public.guilds(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  is_registration_open BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_guild_tests_active_date
  ON public.guild_tests (is_active, test_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_guild_tests_guild_id
  ON public.guild_tests (guild_id);

GRANT SELECT ON public.guild_tests TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.guild_tests TO authenticated;
GRANT ALL ON public.guild_tests TO service_role;

ALTER TABLE public.guild_tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active guild tests are viewable by everyone" ON public.guild_tests;
CREATE POLICY "Active guild tests are viewable by everyone"
  ON public.guild_tests
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can insert guild tests" ON public.guild_tests;
CREATE POLICY "Admins can insert guild tests"
  ON public.guild_tests
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can update guild tests" ON public.guild_tests;
CREATE POLICY "Admins can update guild tests"
  ON public.guild_tests
  FOR UPDATE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can delete guild tests" ON public.guild_tests;
CREATE POLICY "Admins can delete guild tests"
  ON public.guild_tests
  FOR DELETE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

-- 2. Guild Test Registrations Table (supports 1000+ registrants per test)
CREATE TABLE IF NOT EXISTS public.guild_test_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_test_id UUID NOT NULL REFERENCES public.guild_tests(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  player_name TEXT NOT NULL,
  free_fire_uid TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'selected', 'tested', 'rejected')),
  selected_at TIMESTAMPTZ,
  selection_order INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_guild_test_uid UNIQUE (guild_test_id, free_fire_uid)
);

CREATE INDEX IF NOT EXISTS idx_guild_test_regs_test_status_created
  ON public.guild_test_registrations (guild_test_id, status, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_guild_test_regs_user_id
  ON public.guild_test_registrations (user_id);

GRANT SELECT ON public.guild_test_registrations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.guild_test_registrations TO authenticated;
GRANT ALL ON public.guild_test_registrations TO service_role;

ALTER TABLE public.guild_test_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Guild test registrations are viewable by everyone" ON public.guild_test_registrations;
CREATE POLICY "Guild test registrations are viewable by everyone"
  ON public.guild_test_registrations
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated players can register for open guild tests" ON public.guild_test_registrations;
CREATE POLICY "Authenticated players can register for open guild tests"
  ON public.guild_test_registrations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      (user_id IS NULL OR user_id = (SELECT auth.uid()))
      AND EXISTS (
        SELECT 1
        FROM public.guild_tests gt
        WHERE gt.id = guild_test_id
          AND gt.is_active = true
          AND gt.is_registration_open = true
      )
    )
    OR public.is_admin((SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Admins can update guild test registrations" ON public.guild_test_registrations;
CREATE POLICY "Admins can update guild test registrations"
  ON public.guild_test_registrations
  FOR UPDATE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Users can cancel own or admins can delete registrations" ON public.guild_test_registrations;
CREATE POLICY "Users can cancel own or admins can delete registrations"
  ON public.guild_test_registrations
  FOR DELETE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_admin((SELECT auth.uid()))
  );

-- 3. Enable Realtime updates for automatic wheel syncing when players register
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'guild_tests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.guild_tests;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'guild_test_registrations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.guild_test_registrations;
    END IF;
  END IF;
END $$;
