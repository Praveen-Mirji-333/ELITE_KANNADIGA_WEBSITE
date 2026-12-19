'use client'

import { Fragment } from 'react'
import { Ban, Crown, Edit2, RotateCcw } from 'lucide-react'
import type { LeagueStanding } from '../../../lib/types'

interface StandingsTableProps {
  standings: LeagueStanding[]
  matchesPerTeam: number
  onEditTeam?: (registrationId: string) => void
  onEliminateTeam?: (registrationId: string, currentlyEliminated?: boolean) => void
}

function getTierStyles(rank: number, isEliminated: boolean) {
  if (isEliminated) {
    return {
      row: 'border-l-4 border-l-[#ED1C24] bg-red-50/90',
      badge: 'bg-[#ED1C24] text-white',
      pill: 'bg-[#ED1C24] text-white',
      label: 'ELIMINATED',
      mobileCard: 'border-2 border-[#ED1C24] bg-red-50',
      ptsClass: 'bg-[#ED1C24] text-white',
    }
  }
  if (rank > 0 && rank <= 2) {
    return {
      row: 'border-l-4 border-l-[#F5C518] bg-[#FFFBEB] hover:bg-[#FEF3C7]/60',
      badge: 'bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black shadow-sm',
      pill: 'bg-gradient-to-r from-[#F5C518] to-[#EAB308] text-black',
      label: 'TOP 2 • QF',
      mobileCard: 'border-2 border-[#C99700] bg-gradient-to-r from-[#FFFBEB] to-white',
      ptsClass: 'bg-gradient-to-r from-[#F5C518] to-[#EAB308] text-black',
    }
  }
  if (rank > 2 && rank <= 6) {
    return {
      row: 'border-l-4 border-l-[#DC2626] bg-white hover:bg-red-50/40',
      badge: 'bg-[#DC2626] text-white',
      pill: 'bg-[#FEE2E2] text-[#991B1B]',
      label: 'DIRECT QF',
      mobileCard: 'border-2 border-[#DC2626]/60 bg-white',
      ptsClass: 'bg-[#0B0B10] text-[#F5C518]',
    }
  }
  if (rank > 6 && rank <= 10) {
    return {
      row: 'border-l-4 border-l-[#2563EB] bg-[#F8FAFF] hover:bg-[#EFF6FF]',
      badge: 'bg-[#2563EB] text-white',
      pill: 'bg-[#DBEAFE] text-[#1E40AF]',
      label: 'PRELIM',
      mobileCard: 'border-2 border-[#2563EB]/50 bg-[#F8FAFF]',
      ptsClass: 'bg-[#1D4ED8] text-white',
    }
  }
  return {
    row: 'border-l-4 border-l-transparent bg-white hover:bg-surface',
    badge: 'bg-zinc-200 text-zinc-700',
    pill: '',
    label: '',
    mobileCard: 'border border-rule bg-white',
    ptsClass: 'bg-zinc-100 text-zinc-800',
  }
}

export function StandingsTable({
  standings,
  matchesPerTeam,
  onEditTeam,
  onEliminateTeam,
}: StandingsTableProps) {
  if (standings.length === 0) {
    return (
      <div className="border-2 border-ink bg-surface p-8 text-center text-xs font-semibold text-muted">
        No teams in this season yet.
      </div>
    )
  }

  const hasBelowCutoff = standings.some((row) => !row.isEliminated && row.rank > 10)

  return (
    <>
      {/* Mobile Card View */}
      <div className="space-y-2.5 md:hidden">
        {standings.map((row, idx) => {
          const isEliminated = Boolean(row.isEliminated)
          const complete = !isEliminated && row.played >= matchesPerTeam
          const tier = getTierStyles(row.rank, isEliminated)
          const nextRow = standings[idx + 1]
          const showCutoff = hasBelowCutoff && !isEliminated && row.rank === 10 && nextRow && !nextRow.isEliminated

          return (
            <Fragment key={row.teamId}>
              <div className={`p-3.5 shadow-sm ${tier.mobileCard}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center px-1.5 font-display text-xs tracking-wider ${tier.badge}`}
                    >
                      {isEliminated ? 'ELIM' : String(row.rank).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-xs font-extrabold ${
                            isEliminated ? 'text-red-700 line-through' : 'text-ink'
                          }`}
                        >
                          {row.teamName}
                        </span>
                        {!isEliminated && row.rank <= 2 && (
                          <Crown size={12} className="shrink-0 text-[#C99700]" />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        {tier.label && (
                          <span className={`px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider ${tier.pill}`}>
                            {tier.label}
                          </span>
                        )}
                        {complete && (
                          <span className="bg-[#16A34A] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-white">
                            Done
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${tier.ptsClass}`}
                  >
                    {isEliminated ? 'OUT' : `${row.points} PTS`}
                  </span>
                </div>

                <div
                  className={`mt-2.5 grid grid-cols-5 gap-1 border-t pt-2 text-[11px] ${
                    isEliminated ? 'border-red-300' : 'border-rule'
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
                    <span className="block text-[9px] font-bold uppercase text-[#DC2626]">R. Lost</span>
                    <span className="font-mono font-bold text-[#DC2626] tabular-nums">{row.roundsLost}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-bold uppercase text-muted">PF/PA</span>
                    <span className="font-bold text-ink tabular-nums">
                      {row.scoreFor}/{row.scoreAgainst}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-bold uppercase text-muted">Diff</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        row.diff > 0 ? 'text-[#16A34A]' : row.diff < 0 ? 'text-[#DC2626]' : 'text-ink'
                      }`}
                    >
                      {row.diff > 0 ? `+${row.diff}` : row.diff}
                    </span>
                  </div>
                </div>

                {(onEditTeam || onEliminateTeam) && (
                  <div className="mt-2 flex items-center justify-end gap-2 border-t border-rule/70 pt-2">
                    {onEditTeam && (
                      <button
                        type="button"
                        onClick={() => onEditTeam(row.teamId)}
                        className="inline-flex items-center gap-1 border border-zinc-300 bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-ink hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        <Edit2 size={11} /> Edit
                      </button>
                    )}
                    {onEliminateTeam && (
                      <button
                        type="button"
                        onClick={() => onEliminateTeam(row.teamId, isEliminated)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isEliminated
                            ? 'bg-[#16A34A] text-white'
                            : 'border border-red-300 bg-white text-[#DC2626] hover:bg-[#DC2626] hover:text-white'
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
                )}
              </div>

              {showCutoff && (
                <div className="flex items-center gap-2 py-1">
                  <span className="h-0.5 flex-1 bg-[#2563EB]" />
                  <span className="bg-[#2563EB] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-white">
                    Top 10 Playoff Cutoff
                  </span>
                  <span className="h-0.5 flex-1 bg-[#2563EB]" />
                </div>
              )}
            </Fragment>
          )
        })}
      </div>

      {/* Desktop Table View */}
      <div className="hidden overflow-x-auto border-2 border-ink bg-paper shadow-[4px_4px_0_0_#000000] md:block">
        <table className="data-table min-w-[820px]">
          <thead>
            <tr className="bg-[#0B0B10]">
              <th className="!w-16 !py-3.5 !text-center !text-white">#</th>
              <th className="!py-3.5 !text-white">Team</th>
              <th className="!py-3.5 !text-center !text-white">P</th>
              <th className="!py-3.5 !text-center !text-white">W</th>
              <th className="!py-3.5 !text-center !text-white">L</th>
              <th
                className="!py-3.5 !text-center !text-[#F87171]"
                title="Total Rounds Lost (Tie-breaker: team with more lost rounds stays at bottom)"
              >
                R. LOST
              </th>
              <th className="!py-3.5 !text-center !text-zinc-300">PF</th>
              <th className="!py-3.5 !text-center !text-zinc-300">PA</th>
              <th className="!py-3.5 !text-center !text-white">DIFF</th>
              <th className="!py-3.5 !text-center !text-[#F5C518]">PTS</th>
              {(onEditTeam || onEliminateTeam) && (
                <th className="!w-36 !py-3.5 !text-right !text-zinc-300">Actions</th>
              )}
            </tr>
          </thead>
          <tbody>
            {standings.map((row, idx) => {
              const isEliminated = Boolean(row.isEliminated)
              const complete = !isEliminated && row.played >= matchesPerTeam
              const tier = getTierStyles(row.rank, isEliminated)
              const nextRow = standings[idx + 1]
              const showCutoff = hasBelowCutoff && !isEliminated && row.rank === 10 && nextRow && !nextRow.isEliminated
              const colSpan = onEditTeam || onEliminateTeam ? 11 : 10

              return (
                <Fragment key={row.teamId}>
                  <tr className={`transition-colors ${tier.row}`}>
                    <td className="text-center">
                      <span
                        className={`inline-flex h-7 min-w-8 items-center justify-center px-1.5 font-display text-xs tracking-wider ${tier.badge}`}
                      >
                        {isEliminated ? 'ELIM' : String(row.rank).padStart(2, '0')}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`max-w-[280px] truncate text-sm font-extrabold ${
                            isEliminated ? 'text-red-700 line-through' : 'text-ink'
                          }`}
                        >
                          {row.teamName}
                        </span>
                        {!isEliminated && row.rank <= 2 && (
                          <Crown size={14} className="shrink-0 text-[#C99700]" />
                        )}
                        {tier.label && (
                          <span
                            className={`shrink-0 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${tier.pill}`}
                          >
                            {tier.label}
                          </span>
                        )}
                        {complete && (
                          <span className="shrink-0 bg-[#16A34A] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                            Done
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-center font-mono text-xs font-semibold text-muted tabular-nums">
                      {row.played}
                    </td>
                    <td className="text-center font-mono text-xs font-extrabold text-[#16A34A] tabular-nums">
                      {row.wins}
                    </td>
                    <td className="text-center font-mono text-xs font-semibold text-muted tabular-nums">
                      {row.losses}
                    </td>
                    <td className="text-center font-mono text-xs font-extrabold text-[#DC2626] tabular-nums">
                      {row.roundsLost}
                    </td>
                    <td className="text-center font-mono text-xs text-muted tabular-nums">{row.scoreFor}</td>
                    <td className="text-center font-mono text-xs text-muted tabular-nums">{row.scoreAgainst}</td>
                    <td
                      className={`text-center font-mono text-xs font-extrabold tabular-nums ${
                        row.diff > 0 ? 'text-[#16A34A]' : row.diff < 0 ? 'text-[#DC2626]' : 'text-ink'
                      }`}
                    >
                      {row.diff > 0 ? `+${row.diff}` : row.diff}
                    </td>
                    <td className="text-center">
                      <span
                        className={`inline-flex min-w-10 items-center justify-center px-2.5 py-1 font-mono text-sm font-extrabold tabular-nums ${tier.ptsClass}`}
                      >
                        {row.points}
                      </span>
                    </td>
                    {(onEditTeam || onEliminateTeam) && (
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {onEditTeam && (
                            <button
                              type="button"
                              onClick={() => onEditTeam(row.teamId)}
                              title="Edit team name, players & UIDs"
                              className="grid h-7 w-7 place-items-center border border-zinc-300 bg-white text-zinc-600 transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                            >
                              <Edit2 size={12} />
                            </button>
                          )}
                          {onEliminateTeam && (
                            <button
                              type="button"
                              onClick={() => onEliminateTeam(row.teamId, isEliminated)}
                              title={isEliminated ? 'Restore team to active competition' : 'Eliminate team for rule violation'}
                              className={`inline-flex h-7 items-center gap-1 px-2 text-[9px] font-extrabold uppercase tracking-wider transition-colors ${
                                isEliminated
                                  ? 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                                  : 'border border-red-300 bg-white text-[#DC2626] hover:bg-[#DC2626] hover:text-white'
                              }`}
                            >
                              {isEliminated ? (
                                <>
                                  <RotateCcw size={10} /> Restore
                                </>
                              ) : (
                                <>
                                  <Ban size={10} /> Out
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>

                  {showCutoff && (
                    <tr>
                      <td colSpan={colSpan} className="!bg-[#2563EB] !py-1.5 text-center">
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white">
                          ▲ Top 10 Playoff Qualification Cutoff ▲
                        </span>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
