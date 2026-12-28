-- Hall of Fame Monthly Applications & Confidential Voting Tables
-- Note: The app also supports zero-migration site_settings storage automatically.

CREATE TABLE IF NOT EXISTS public.guild_hall_of_fame_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id text NOT NULL,
  cycle_key text NOT NULL, -- e.g. '2026-12'
  member_id text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ign text NOT NULL,
  tag text NOT NULL,
  image_url text NOT NULL,
  free_fire_uid text,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'inducted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_hof_app_unique_member_cycle
  ON public.guild_hall_of_fame_applications (guild_id, cycle_key, LOWER(ign));

-- Confidential voter registry (tracks ONLY who voted, never whom they voted for)
CREATE TABLE IF NOT EXISTS public.guild_hall_of_fame_voters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id text NOT NULL,
  cycle_key text NOT NULL,
  voter_key text NOT NULL,
  voted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, cycle_key, voter_key)
);

-- Anonymous ballot tallies (no voter_id column so votes remain strictly confidential)
CREATE TABLE IF NOT EXISTS public.guild_hall_of_fame_ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id text NOT NULL,
  cycle_key text NOT NULL,
  application_id uuid NOT NULL REFERENCES public.guild_hall_of_fame_applications(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
