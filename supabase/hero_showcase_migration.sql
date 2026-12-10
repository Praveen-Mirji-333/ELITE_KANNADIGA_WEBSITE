-- ============================================================
-- ELITE KANNADIGA — HERO SHOWCASE CAROUSEL MIGRATION
-- Stores admin-uploaded images for the Home Hero sculpted carousel.
-- Reuses the public 'banners' Supabase Storage bucket (under hero-showcase/).
-- Safe to re-run multiple times (idempotent).
-- ============================================================

-- 1. Ensure public 'banners' storage bucket exists with image limits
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

-- 2. Create public.hero_showcase_slides table
CREATE TABLE IF NOT EXISTS public.hero_showcase_slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  image_width INT,
  image_height INT,
  display_order INT NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_hero_showcase_slides_active_order
  ON public.hero_showcase_slides (is_active, display_order, created_at);

-- Expose table to Data API roles with RLS enforcing access
GRANT SELECT ON public.hero_showcase_slides TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.hero_showcase_slides TO authenticated;
GRANT ALL ON public.hero_showcase_slides TO service_role;

-- 3. Enable RLS & define policies for public.hero_showcase_slides
ALTER TABLE public.hero_showcase_slides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active hero showcase slides are viewable by everyone" ON public.hero_showcase_slides;
CREATE POLICY "Active hero showcase slides are viewable by everyone"
  ON public.hero_showcase_slides
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can insert hero showcase slides" ON public.hero_showcase_slides;
CREATE POLICY "Admins can insert hero showcase slides"
  ON public.hero_showcase_slides
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can update hero showcase slides" ON public.hero_showcase_slides;
CREATE POLICY "Admins can update hero showcase slides"
  ON public.hero_showcase_slides
  FOR UPDATE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can delete hero showcase slides" ON public.hero_showcase_slides;
CREATE POLICY "Admins can delete hero showcase slides"
  ON public.hero_showcase_slides
  FOR DELETE
  TO authenticated
  USING (public.is_admin((SELECT auth.uid())));
