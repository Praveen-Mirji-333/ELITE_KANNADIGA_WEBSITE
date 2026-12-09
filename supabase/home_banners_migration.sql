-- ============================================================
-- ELITE KANNADIGA — HOME BANNERS STORAGE BUCKET & TABLE MIGRATION
-- Run this in the Supabase SQL Editor or via Supabase MCP apply_migration.
-- Safe to re-run multiple times (idempotent).
-- ============================================================

-- 1. Create public 'banners' Supabase Storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'banners',
  'banners',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage RLS Policies for 'banners' bucket
DROP POLICY IF EXISTS "Public read access for banners bucket" ON storage.objects;
CREATE POLICY "Public read access for banners bucket"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'banners');

DROP POLICY IF EXISTS "Admins can upload to banners bucket" ON storage.objects;
CREATE POLICY "Admins can upload to banners bucket"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'banners'
    AND public.is_admin((SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Admins can update banners bucket" ON storage.objects;
CREATE POLICY "Admins can update banners bucket"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'banners'
    AND public.is_admin((SELECT auth.uid()))
  )
  WITH CHECK (
    bucket_id = 'banners'
    AND public.is_admin((SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Admins can delete from banners bucket" ON storage.objects;
CREATE POLICY "Admins can delete from banners bucket"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'banners'
    AND public.is_admin((SELECT auth.uid()))
  );

-- 3. Create public.home_banners table
CREATE TABLE IF NOT EXISTS public.home_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT DEFAULT '',
  badge_text TEXT DEFAULT '',
  image_url TEXT NOT NULL,
  mobile_image_url TEXT,
  image_width INT,
  image_height INT,
  link_url TEXT DEFAULT '',
  cta_label TEXT DEFAULT '',
  show_caption_bar BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  show_on_mobile BOOLEAN NOT NULL DEFAULT true,
  show_on_desktop BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_home_banners_active_order
  ON public.home_banners (is_active, display_order);

-- Expose table to Data API roles with RLS enforcing access
GRANT SELECT ON public.home_banners TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.home_banners TO authenticated;
GRANT ALL ON public.home_banners TO service_role;

-- 4. Enable RLS & define policies for public.home_banners (single SELECT policy per role)
ALTER TABLE public.home_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active home banners are viewable by everyone" ON public.home_banners;
CREATE POLICY "Active home banners are viewable by everyone"
  ON public.home_banners
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can manage home banners" ON public.home_banners;
DROP POLICY IF EXISTS "Admins can insert home banners" ON public.home_banners;
CREATE POLICY "Admins can insert home banners"
  ON public.home_banners
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can update home banners" ON public.home_banners;
CREATE POLICY "Admins can update home banners"
  ON public.home_banners
  FOR UPDATE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can delete home banners" ON public.home_banners;
CREATE POLICY "Admins can delete home banners"
  ON public.home_banners
  FOR DELETE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())));
