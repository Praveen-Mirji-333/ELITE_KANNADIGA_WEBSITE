'use client'

import { useMemo, useState } from 'react'
import { AlertCircle, Edit2, RefreshCw, RotateCcw, Search, UserMinus, UserPlus, Users, X } from 'lucide-react'
import type { LeaguePairing, LeagueSeason, LeagueSeasonTeam } from '../../../lib/types'

interface TeamPoolProps {
  season: LeagueSeason
  teams: LeagueSeasonTeam[]
  pairings: LeaguePairing[]
  busy?: boolean
  onExclude: (registrationId: string) => void
  onRestore: (registrationId: string) => void
  onEditTeam?: (registrationId: string) => void
  onSync: () => void
  onRegenerate: () => void
}

export function TeamPool({
  season,
  teams,
  pairings,
  busy,
  onExclude,
  onRestore,
  onEditTeam,
  onSync,
  onRegenerate,
}: TeamPoolProps) {
  const [search, setSearch] = useState('')

  const activeTeams = teams.filter((team) => team.status === 'active')
  const excludedTeams = teams.filter((team) => team.status !== 'active')

  const matchCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const pairing of pairings) {
      if (pairing.status === 'cancelled') continue
      counts.set(pairing.team_a_id, (counts.get(pairing.team_a_id) || 0) + 1)
      counts.set(pairing.team_b_id, (counts.get(pairing.team_b_id) || 0) + 1)
    }
    return counts
  }, [pairings])

  const hasLocked = pairings.some((pairing) => pairing.status === 'locked' || pairing.status === 'completed')

  const visible = activeTeams.filter((team) =>
    search.trim() ? team.team_name.toLowerCase().includes(search.trim().toLowerCase()) : true
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 border border-ink bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Users size={18} className="text-brand-red" />
          <span className="text-sm font-bold uppercase tracking-[0.08em] text-ink sm:text-base">
            Wheel Teams ({activeTeams.length})
          </span>
          <span className="badge badge-ink">
            {season.matches_per_team} matches each
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSync}
            disabled={busy}
            className="btn-secondary btn-sm"
          >
            <UserPlus size={14} /> Sync Registrations
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={busy || hasLocked}
            title={hasLocked ? 'Unlock or delete all locked/completed pairings first' : 'Re-generate the full schedule'}
            className="btn-danger btn-sm"
          >
            <RefreshCw size={14} /> Regenerate
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={16} />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search teams in the wheel…"
          className="field pl-10"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {visible.length === 0 && (
          <p className="w-full border border-rule bg-surface p-5 text-center text-xs text-muted sm:text-sm">
            No active teams. Sync registrations or restore an excluded team.
          </p>
        )}

        {visible.map((team) => {
          const played = matchCounts.get(team.registration_id) || 0
          const complete = played >= season.matches_per_team
          return (
            <span
              key={team.id}
              className={`inline-flex max-w-full items-center gap-2 border px-3 py-1.5 text-xs font-bold sm:text-sm ${
                complete
                  ? 'border-ink bg-surface text-ink'
                  : 'border-rule bg-paper text-ink'
              }`}
            >
              <span className="max-w-[200px] truncate">{team.team_name}</span>
              <span className="font-mono text-xs text-cobalt tabular-nums">
                {played}/{season.matches_per_team}
              </span>
              {onEditTeam && (
                <button
                  type="button"
                  onClick={() => onEditTeam(team.registration_id)}
                  disabled={busy}
                  title="Edit team name, players & UIDs"
                  className="p-0.5 text-muted transition-colors hover:text-cobalt disabled:opacity-40"
                >
                  <Edit2 size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={() => onExclude(team.registration_id)}
                disabled={busy}
                title="Remove this team from the wheel (cancels its open pairings)"
                className="p-0.5 text-muted transition-colors hover:text-brand-red disabled:opacity-40"
              >
                <X size={14} />
              </button>
            </span>
          )
        })}
      </div>

      {excludedTeams.length > 0 && (
        <div className="space-y-3 border border-ink border-l-4 border-l-brand-red bg-surface p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-brand-red sm:text-sm">
            <UserMinus size={15} /> Excluded / Absent ({excludedTeams.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {excludedTeams.map((team) => (
              <span
                key={team.id}
                className={`inline-flex max-w-full items-center gap-2 border px-3 py-1.5 text-xs ${
                  team.is_eliminated
                    ? 'border-2 border-brand-red bg-red-50 font-bold text-brand-red'
                    : 'border-rule bg-paper text-muted line-through'
                }`}
              >
                {team.is_eliminated && (
                  <span className="bg-brand-red px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-paper">
                    Eliminated
                  </span>
                )}
                <span className={`max-w-[180px] truncate ${team.is_eliminated ? 'line-through' : ''}`}>
                  {team.team_name}
                </span>
                {onEditTeam && (
                  <button
                    type="button"
                    onClick={() => onEditTeam(team.registration_id)}
                    disabled={busy}
                    title="Edit team name, players & UIDs"
                    className="p-0.5 text-muted transition-colors hover:text-cobalt disabled:opacity-40"
                  >
                    <Edit2 size={13} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRestore(team.registration_id)}
                  disabled={busy}
                  title="Restore this team"
                  className="p-0.5 text-muted transition-colors hover:text-ink disabled:opacity-40"
                >
                  <RotateCcw size={14} />
                </button>
              </span>
            ))}
          </div>
          <p className="flex items-start gap-1.5 text-xs leading-4 text-muted">
            <AlertCircle size={13} className="mt-0.5 shrink-0 text-brand-red" />
            Excluding a team cancels its scheduled/locked pairings. Completed results stay in the standings.
          </p>
        </div>
      )}
    </div>
  )
}
