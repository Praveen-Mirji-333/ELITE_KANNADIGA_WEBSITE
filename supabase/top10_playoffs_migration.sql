-- ============================================================================
-- ELITE KANNADIGA — TOP 10 IPL-STYLE PLAYOFFS ATOMIC SAVE & AUDIT RPC
-- Safe to re-run. Does NOT alter existing league tables or Top 6 records.
-- Run this in Supabase SQL Editor:
--   Dashboard -> SQL Editor -> New query -> paste -> Run
-- ============================================================================

-- Ensure audit_logs table exists (matches full_schema_migration.sql definition).
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_audit_logs_entity
  on public.audit_logs (entity_type, entity_id, created_at desc);

-- Atomic, row-locked playoff bracket writer with optimistic concurrency control
-- and transactional audit logging.
create or replace function public.save_playoff_bracket_atomic(
  p_season_id text,
  p_expected_version integer default null,
  p_bracket jsonb default null,
  p_action text default 'PLAYOFF_UPDATED',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_existing_raw text;
  v_existing_json jsonb;
  v_current_version integer := 0;
  v_new_version integer := 1;
  v_format text;
  v_latest_entry jsonb;
begin
  -- Enforce strict admin authorization.
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    return jsonb_build_object(
      'success', false,
      'error', 'Only authorized tournament administrators can update playoff results.'
    );
  end if;

  if p_season_id is null or btrim(p_season_id) = '' then
    return jsonb_build_object('success', false, 'error', 'Missing season ID.');
  end if;

  if p_bracket is null or jsonb_typeof(p_bracket) <> 'object' then
    return jsonb_build_object('success', false, 'error', 'Invalid playoff bracket payload.');
  end if;

  v_format := coalesce(p_bracket->>'format', 'top10');
  if v_format not in ('top6', 'top10') then
    return jsonb_build_object('success', false, 'error', 'Unsupported playoff format.');
  end if;

  if p_bracket->'matches' is null or jsonb_typeof(p_bracket->'matches') <> 'object' then
    return jsonb_build_object('success', false, 'error', 'Playoff bracket is missing matches map.');
  end if;

  v_key := 'league_playoffs_' || btrim(p_season_id);

  -- Acquire transaction-level advisory lock per season key to prevent race
  -- conditions even when the row does not exist yet.
  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));

  -- Lock existing row if present and inspect current version.
  select setting_value
    into v_existing_raw
  from public.site_settings
  where setting_key = v_key
  for update;

  if v_existing_raw is not null and btrim(v_existing_raw) <> '' and btrim(v_existing_raw) <> 'null' then
    begin
      v_existing_json := v_existing_raw::jsonb;
      v_current_version := coalesce((v_existing_json->>'version')::integer, 0);
    exception when others then
      v_current_version := 0;
    end;

    -- Optimistic concurrency check: reject stale writes to prevent duplicate
    -- progression or accidental overwrites from another admin tab.
    if p_expected_version is not null and v_current_version > p_expected_version then
      return jsonb_build_object(
        'success', false,
        'conflict', true,
        'current_version', v_current_version,
        'error', 'Another administrator updated this playoff bracket. Please refresh before saving.'
      );
    end if;
  end if;

  v_new_version := greatest(
    v_current_version + 1,
    coalesce((p_bracket->>'version')::integer, 1)
  );

  p_bracket := jsonb_set(p_bracket, '{version}', to_jsonb(v_new_version), true);
  p_bracket := jsonb_set(p_bracket, '{updatedAt}', to_jsonb(timezone('utc'::text, now())), true);

  insert into public.site_settings (setting_key, setting_value, updated_at)
  values (v_key, p_bracket::text, timezone('utc'::text, now()))
  on conflict (setting_key) do update set
    setting_value = excluded.setting_value,
    updated_at = excluded.updated_at;

  -- Record immutable audit trail in the same transaction.
  if p_bracket->'auditLog' is not null and jsonb_typeof(p_bracket->'auditLog') = 'array' and jsonb_array_length(p_bracket->'auditLog') > 0 then
    v_latest_entry := p_bracket->'auditLog'->0;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    coalesce(nullif(p_action, ''), v_latest_entry->>'action', 'PLAYOFF_UPDATED'),
    'league_playoffs',
    btrim(p_season_id),
    coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'format', v_format,
      'version', v_new_version,
      'tournament_id', p_bracket->>'tournamentId',
      'summary', v_latest_entry->>'summary',
      'match_code', v_latest_entry->>'matchCode',
      'reason', v_latest_entry->>'reason'
    )
  );

  return jsonb_build_object(
    'success', true,
    'version', v_new_version,
    'key', v_key
  );
end;
$$;

revoke all on function public.save_playoff_bracket_atomic(text, integer, jsonb, text, jsonb) from public;
grant execute on function public.save_playoff_bracket_atomic(text, integer, jsonb, text, jsonb) to authenticated;

-- Ask PostgREST to expose the new RPC immediately.
notify pgrst, 'reload schema';
