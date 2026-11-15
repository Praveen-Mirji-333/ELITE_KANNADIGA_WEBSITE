-- ============================================================================
-- ELITE KANNADIGA — PROFILE PERSONAL DETAILS MIGRATION
-- Adds optional personal details columns to public.profiles:
--   - full_name: Player's real / display name
--   - phone: Contact / WhatsApp number for tournament coordination
--   - location: City / State / Region in Karnataka
--   - instagram: Instagram handle
--   - discord: Discord username
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS instagram TEXT,
  ADD COLUMN IF NOT EXISTS discord TEXT;
