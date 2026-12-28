-- Remove Guild Leader spotlight video settings and columns from database
-- Safe to run multiple times (idempotent).

-- 1. Remove stored leader video URLs from site_settings
DELETE FROM public.site_settings
WHERE key = 'guild_leader_videos';

-- 2. Strip any mirrored leader_video_url keys from custom_guilds JSON array in site_settings
UPDATE public.site_settings
SET value = (
  SELECT COALESCE(
    jsonb_agg(elem - 'leader_video_url'),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(value) = 'array' THEN value
      ELSE '[]'::jsonb
    END
  ) AS elem
)
WHERE key = 'custom_guilds'
  AND jsonb_typeof(value) = 'array';

-- 3. Drop leader_video_url column from guilds table if it exists
ALTER TABLE public.guilds
DROP COLUMN IF EXISTS leader_video_url;
