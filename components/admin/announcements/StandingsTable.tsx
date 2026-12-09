'use client'

import { Ban, Edit2, RotateCcw } from 'lucide-react'
import type { LeagueStanding } from '../../../lib/types'

interface StandingsTableProps {
  standings: LeagueStanding[]
  matchesPerTeam: number
  onEditTeam?: (registrationId: string) => void
  onEliminateTeam?: (registrationId: string, currentlyEliminated?: boolean) => void
}

export function StandingsTable({
  standings,
  matchesPerTeam,
  onEditTeam,
  onEliminateTeam,
}: StandingsTableProps) {
  if (standings.length === 0) {
    return (
      <div className="border border-rule bg-surface p-6 text-center text-xs text-muted">
        No teams in this season yet.
      </div>
    )
  }

  return (
    <>
      <div className="space-y-2 md:hidden">
        {standings.map((row) => {
          const isEliminated = Boolean(row.isEliminated)
          const complete = !isEliminated && row.played >= matchesPerTeam
          return (
            <div
              key={row.teamId}
              className={`border p-3 ${
                isEliminated
                  ? 'border-2 border-brand-red bg-red-50'
                  : row.rank === 1
                    ? 'border-ink border-l-4 border-l-brand-red bg-surface'
                    : row.rank <= 3
                      ? 'border-ink bg-paper'
                      : 'border-rule bg-paper'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {isEliminated ? (
                    <span className="inline-flex h-6 shrink-0 items-center justify-center bg-brand-red px-1.5 font-display text-[10px] tracking-wider text-paper">
                      ELIM
                    </span>
                  ) : (
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center font-display text-xs ${
                        row.rank === 1
                          ? 'bg-brand-red text-paper'
                          : row.rank === 2
                            ? 'bg-cobalt text-paper'
                            : row.rank === 3
                              ? 'bg-ink text-paper'
                              : 'border border-ink bg-surface text-ink'
                      }`}
                    >
                      {String(row.rank).padStart(2, '0')}
                    </span>
                  )}
                  <span
                    className={`truncate text-xs font-bold ${
                      isEliminated ? 'text-brand-red line-through' : 'text-ink'
                    }`}
                  >
                    {row.teamName}
                  </span>
                  {isEliminated && (
                    <span className="shrink-0 bg-brand-red px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-paper">
                      Eliminated
                    </span>
                  )}
                  {complete && <span className="badge badge-ink shrink-0">Done</span>}
                  {onEditTeam && (
                    <button
                      type="button"
                      onClick={() => onEditTeam(row.teamId)}
                      title="Edit team name, players & UIDs"
                      className="shrink-0 p-0.5 text-muted transition-colors hover:text-cobalt"
                    >
                      <Edit2 size={12} />
                    </button>
                  )}
                  {onEliminateTeam && (
                    <button
                      type="button"
                      onClick={() => onEliminateTeam(row.teamId, isEliminated)}
                      title={isEliminated ? 'Restore eliminated team' : 'Eliminate team for rule violation'}
                      className={`shrink-0 p-0.5 transition-colors ${
                        isEliminated
                          ? 'text-ink hover:text-cobalt'
                          : 'text-muted hover:text-brand-red'
                      }`}
                    >
                      {isEliminated ? <RotateCcw size={12} /> : <Ban size={12} />}
                    </button>
                  )}
                </div>
                <span
                  className={`shrink-0 tabular-nums ${
                    isEliminated ? 'badge bg-brand-red text-paper border-brand-red' : 'badge badge-cobalt'
                  }`}
                >
                  {isEliminated ? 'OUT' : `${row.points} PTS`}
                </span>
              </div>

              <div
                className={`mt-2 grid grid-cols-5 gap-1 border-t pt-2 text-[11px] ${
                  isEliminated ? 'border-brand-red/30' : 'border-rule'
                }`}
              >
                <div>
                  <span className="block text-[9px] font-bold uppercase text-muted">P</span>
                  <span className="font-bold text-ink tabular-nums">{row.played}</span>
                </div>
                <div>
                  <span className="block text-[9px] font-bold uppercase text-muted">W-L</span>
                  <span className="font-bold text-ink tabular-nums">
                    {row.wins}-{row.losses}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] font-bold uppercase text-brand-red">R. lost</span>
                  <span className="font-mono font-bold text-brand-red tabular-nums">{row.roundsLost}</span>
                </div>
                <div>
                  <span className="block text-[9px] font-bold uppercase text-muted">PF/PA</span>
                  <span className="font-bold text-ink tabular-nums">
                    {row.scoreFor}/{row.scoreAgainst}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] font-bold uppercase text-muted">Diff</span>
                  <span className="font-bold text-ink tabular-nums">
                    {row.diff > 0 ? `+${row.diff}` : row.diff}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="hidden overflow-x-auto border border-ink bg-paper md:block">
        <table className="data-table min-w-[760px]">
          <thead>
            <tr>
              <th>#</th>
              <th>Team</th>
              <th className="text-center">P</th>
              <th className="text-center">W</th>
              <th className="text-center">L</th>
              <th
                className="text-center text-brand-red"
                title="Total Rounds Lost (Tie-breaker: team with more lost rounds stays at bottom)"
              >
                R. LOST
              </th>
              <th className="text-center">PF</th>
              <th className="text-center">PA</th>
              <th className="text-center">DIFF</th>
              <th className="text-center">PTS</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((row) => {
              const isEliminated = Boolean(row.isEliminated)
              const complete = !isEliminated && row.played >= matchesPerTeam
              return (
                <tr
                  key={row.teamId}
                  className={
                    isEliminated
                      ? 'border-l-4 border-l-brand-red bg-red-50/90'
                      : row.rank === 1
                        ? 'border-l-4 border-l-brand-red bg-surface'
                        : row.rank === 2
                          ? 'bg-surface'
                          : ''
                  }
                >
                  <td>
                    {isEliminated ? (
                      <span className="inline-flex h-7 items-center justify-center bg-brand-red px-2 font-display text-[11px] tracking-wider text-paper">
                        ELIM
                      </span>
                    ) : (
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center font-display text-xs tracking-wider ${
                          row.rank === 1
                            ? 'bg-brand-red text-paper'
                            : row.rank === 2
                              ? 'bg-cobalt text-paper'
                              : row.rank === 3
                                ? 'bg-ink text-paper'
                                : 'border border-rule bg-surface text-ink'
                        }`}
                      >
                        {String(row.rank).padStart(2, '0')}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`max-w-[260px] truncate text-sm font-bold ${
                          isEliminated ? 'text-brand-red line-through' : 'text-ink'
                        }`}
                      >
                        {row.teamName}
                      </span>
                      {isEliminated && (
                        <span className="shrink-0 bg-brand-red px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                          Eliminated
                        </span>
                      )}
                      {complete && <span className="badge badge-ink">Done</span>}
                      {onEditTeam && (
                        <button
                          type="button"
                          onClick={() => onEditTeam(row.teamId)}
                          title="Edit team name, players & UIDs"
                          className="p-1 text-muted transition-colors hover:text-cobalt"
                        >
                          <Edit2 size={13} />
                        </button>
                      )}
                      {onEliminateTeam && (
                        <button
                          type="button"
                          onClick={() => onEliminateTeam(row.teamId, isEliminated)}
                          title={isEliminated ? 'Restore team to active competition' : 'Eliminate team for rule violation'}
                          className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                            isEliminated
                              ? 'border-ink bg-paper text-ink hover:bg-ink hover:text-paper'
                              : 'border-brand-red/60 bg-paper text-brand-red hover:bg-brand-red hover:text-paper'
                          }`}
                        >
                          {isEliminated ? (
                            <>
                              <RotateCcw size={11} /> Restore
                            </>
                          ) : (
                            <>
                              <Ban size={11} /> Eliminate
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="text-center font-medium text-muted tabular-nums">{row.played}</td>
                  <td className="text-center font-bold text-ink tabular-nums">{row.wins}</td>
                  <td className="text-center font-medium text-muted tabular-nums">{row.losses}</td>
                  <td className="text-center font-mono font-bold text-brand-red tabular-nums">
                    {row.roundsLost}
                  </td>
                  <td className="text-center text-muted tabular-nums">{row.scoreFor}</td>
                  <td className="text-center text-muted tabular-nums">{row.scoreAgainst}</td>
                  <td className="text-center font-medium text-ink tabular-nums">
                    {row.diff > 0 ? `+${row.diff}` : row.diff}
                  </td>
                  <td
                    className={`text-center font-sans text-base font-bold tabular-nums ${
                      isEliminated ? 'text-brand-red line-through' : 'text-cobalt'
                    }`}
                  >
                    {row.points}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
