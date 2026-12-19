'use client'

import { useMemo, useState } from 'react'
import { AlertCircle, Edit2, RefreshCw, RotateCcw, Search, ShieldAlert, UserMinus, UserPlus, Users, X } from 'lucide-react'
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
    <div className="overflow-hidden border-2 border-ink bg-paper shadow-[4px_4px_0_0_#000000]">
      {/* Bold Dark Header */}
      <div className="flex flex-col gap-3 bg-[#0B0B10] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white">
            <Users size={19} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold uppercase tracking-[0.08em] text-white sm:text-base">
                Wheel Team Pool
              </span>
              <span className="bg-[#F5C518] px-2 py-0.5 font-mono text-xs font-extrabold text-black">
                {activeTeams.length} Teams
              </span>
              <span className="border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                {season.matches_per_team} matches each
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              Active registered squads currently in the pre-generated league schedule.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSync}
            disabled={busy}
            className="inline-flex items-center gap-1.5 bg-[#2563EB] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-40"
          >
            <UserPlus size={14} /> Sync Registrations
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={busy || hasLocked}
            title={hasLocked ? 'Unlock or delete all locked/completed pairings first' : 'Re-generate the full schedule'}
            className="inline-flex items-center gap-1.5 border border-[#ED1C24] bg-[#ED1C24]/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#F87171] transition-colors hover:bg-[#ED1C24] hover:text-white disabled:opacity-40"
          >
            <RefreshCw size={14} /> Regenerate
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="space-y-4 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search teams in the wheel…"
            className="field !border-ink pl-10 text-sm font-medium"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {visible.length === 0 && (
            <p className="w-full border border-dashed border-rule bg-surface p-6 text-center text-xs font-semibold text-muted sm:text-sm">
              No active teams. Sync registrations or restore an excluded team.
            </p>
          )}

          {visible.map((team) => {
            const played = matchCounts.get(team.registration_id) || 0
            const complete = played >= season.matches_per_team
            return (
              <span
                key={team.id}
                className={`inline-flex max-w-full items-center gap-2 border border-l-4 bg-white px-3 py-1.5 text-xs font-bold transition-colors sm:text-[13px] ${
                  complete
                    ? 'border-zinc-300 border-l-[#16A34A] hover:border-ink hover:border-l-[#16A34A]'
                    : 'border-zinc-300 border-l-[#2563EB] hover:border-ink hover:border-l-[#2563EB]'
                }`}
              >
                <span className="max-w-[200px] truncate text-ink">{team.team_name}</span>
                <span
                  className={`px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums ${
                    complete ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#DBEAFE] text-[#1E40AF]'
                  }`}
                >
                  {played}/{season.matches_per_team}
                </span>
                {onEditTeam && (
                  <button
                    type="button"
                    onClick={() => onEditTeam(team.registration_id)}
                    disabled={busy}
                    title="Edit team name, players & UIDs"
                    className="p-0.5 text-zinc-400 transition-colors hover:text-[#2563EB] disabled:opacity-40"
                  >
                    <Edit2 size={12} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onExclude(team.registration_id)}
                  disabled={busy}
                  title="Remove this team from the wheel (cancels its open pairings)"
                  className="p-0.5 text-zinc-400 transition-colors hover:text-[#DC2626] disabled:opacity-40"
                >
                  <X size={13} />
                </button>
              </span>
            )
          })}
        </div>

        {excludedTeams.length > 0 && (
          <div className="space-y-3 border-2 border-[#DC2626] bg-red-50/80 p-4">
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em] text-[#B91C1C] sm:text-sm">
              <UserMinus size={15} /> Excluded / Absent ({excludedTeams.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {excludedTeams.map((team) => (
                <span
                  key={team.id}
                  className={`inline-flex max-w-full items-center gap-2 border px-3 py-1.5 text-xs ${
                    team.is_eliminated
                      ? 'border-2 border-[#ED1C24] bg-white font-extrabold text-[#B91C1C]'
                      : 'border-red-300 bg-white text-muted line-through'
                  }`}
                >
                  {team.is_eliminated && (
                    <span className="inline-flex items-center gap-1 bg-[#ED1C24] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                      <ShieldAlert size={9} /> Eliminated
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
                      className="p-0.5 text-muted transition-colors hover:text-[#2563EB] disabled:opacity-40"
                    >
                      <Edit2 size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRestore(team.registration_id)}
                    disabled={busy}
                    title="Restore this team"
                    className="p-0.5 text-[#16A34A] transition-colors hover:text-[#14532D] disabled:opacity-40"
                  >
                    <RotateCcw size={13} />
                  </button>
                </span>
              ))}
            </div>
            <p className="flex items-start gap-1.5 text-xs leading-4 text-[#991B1B]">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              Excluding a team cancels its scheduled/locked pairings. Completed results stay in the standings.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
