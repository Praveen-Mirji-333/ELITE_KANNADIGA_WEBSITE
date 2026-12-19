'use client'

import { Trophy, AlertTriangle, X, Check, Flame, Crown } from 'lucide-react'
import type { LeagueStanding } from '../../../lib/types'

interface FinalizePlayoffModalProps {
  isOpen: boolean
  standings: LeagueStanding[]
  onClose: () => void
  onConfirm: () => void
  isSubmitting?: boolean
  isReFinalize?: boolean
}

export function FinalizePlayoffModal({
  isOpen,
  standings,
  onClose,
  onConfirm,
  isSubmitting = false,
  isReFinalize = false,
}: FinalizePlayoffModalProps) {
  if (!isOpen) return null

  const activeSorted = [...standings]
    .filter((s) => !s.isEliminated && s.rank > 0)
    .sort((a, b) => a.rank - b.rank)
  const top10 = activeSorted.slice(0, 10)

  const getStageTag = (rank: number) => {
    if (rank === 1) return { label: 'QF1 • Top Seed', cls: 'bg-[#C99700] text-ink' }
    if (rank === 2) return { label: 'QF2 • Top Seed', cls: 'bg-[#C99700] text-ink' }
    if (rank === 3) return { label: 'QF3 • Direct', cls: 'bg-ink text-paper' }
    if (rank === 4) return { label: 'QF4 • Direct', cls: 'bg-ink text-paper' }
    if (rank === 5) return { label: 'QF4 • Direct', cls: 'bg-ink text-paper' }
    if (rank === 6) return { label: 'QF3 • Direct', cls: 'bg-ink text-paper' }
    if (rank === 7 || rank === 10) return { label: 'Prelim P1', cls: 'border border-ink bg-surface text-ink' }
    return { label: 'Prelim P2', cls: 'border border-ink bg-surface text-ink' }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Finalize tournament and lock Top 10"
    >
      <div className="modal-panel relative my-auto max-h-[92vh] max-w-3xl space-y-5 overflow-y-auto p-5 text-ink sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-ink pb-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
              <Trophy size={20} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-red">
                {isReFinalize ? 'Re-finalize confirmation' : 'Final stage confirmation'}
              </p>
              <h3 className="font-sans text-lg font-bold uppercase tracking-tight text-ink sm:text-xl">
                Finalize league &amp; lock Top 10 playoffs
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="btn-ghost btn-icon"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Warning / Notice */}
        <div
          className={`flex items-start gap-3 border border-ink border-l-4 p-3.5 text-xs ${
            isReFinalize
              ? 'border-l-brand-red bg-red-50/70 text-ink'
              : 'border-l-[#C99700] bg-surface text-muted'
          }`}
        >
          <AlertTriangle
            size={18}
            className={`mt-0.5 shrink-0 ${isReFinalize ? 'text-brand-red' : 'text-[#A07800]'}`}
          />
          <p className="leading-relaxed">
            {isReFinalize ? (
              <>
                <strong className="text-brand-red">Warning:</strong> Re-finalizing will rebuild the{' '}
                <strong className="text-ink">Top 10 IPL-Style Playoff Bracket</strong> from the current points
                table and reset any previously entered playoff match results. Existing league-stage data remains
                untouched.
              </>
            ) : (
              <>
                Finalizing will lock the <strong className="text-ink">Top 10 active teams</strong> from the
                current points table (preserving seeds <strong className="text-ink">#1–#10</strong> and league
                stats) into the official <strong className="text-brand-red">10-match IPL-Style Playoff System</strong>.
              </>
            )}
          </p>
        </div>

        {/* Top 10 Teams Preview */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
              Qualified teams (Seeded #1 to #10 from points table)
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span className="inline-flex items-center gap-1 border border-ink bg-[#FFF8DC] px-1.5 py-0.5 text-ink">
                <Crown size={10} className="text-[#A07800]" /> Top 2 Direct QF
              </span>
              <span className="border border-ink bg-ink px-1.5 py-0.5 text-paper">#3–#6 Direct QF</span>
              <span className="border border-rule bg-surface px-1.5 py-0.5 text-muted">#7–#10 Prelim</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {top10.map((team, idx) => {
              const rank = idx + 1
              const stageTag = getStageTag(rank)
              const isTop2 = rank <= 2
              const isDirectQF = rank <= 6

              return (
                <div
                  key={team.teamId}
                  className={`flex items-center justify-between gap-2 border p-3 text-xs ${
                    isTop2
                      ? 'border-ink border-l-4 border-l-[#C99700] bg-[#FFFDF2]'
                      : isDirectQF
                        ? 'border-ink border-l-4 border-l-brand-red bg-paper'
                        : 'border-rule bg-surface'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`grid h-7 w-8 shrink-0 place-items-center font-display text-xs tracking-wider ${
                        isTop2
                          ? 'bg-[#C99700] text-ink'
                          : isDirectQF
                            ? 'bg-brand-red text-paper'
                            : 'border border-ink bg-paper text-ink'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="truncate font-bold text-ink">{team.teamName}</span>
                        {isTop2 && <Crown size={11} className="shrink-0 text-[#A07800]" />}
                      </div>
                      <span className="block font-mono text-[10px] text-muted tabular-nums">
                        P{team.played} · {team.wins}W-{team.losses}L · RL {team.roundsLost} ·{' '}
                        {team.diff >= 0 ? `+${team.diff}` : team.diff}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-mono font-bold text-ink tabular-nums">{team.points} pts</span>
                    <span
                      className={`mt-0.5 block px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${stageTag.cls}`}
                    >
                      {stageTag.label}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {top10.length < 10 && (
            <p className="border border-brand-red bg-red-50/70 px-3 py-2 text-xs font-medium text-brand-red">
              Notice: Only {top10.length} active team(s) found in standings. Remaining seed slot(s) will be marked
              as TBD until 10 active teams are available.
            </p>
          )}
        </div>

        {/* 10-Match Bracket Rules Summary */}
        <div className="space-y-2.5 border border-ink bg-surface p-4 text-xs text-muted">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-ink">
            <Flame size={13} className="text-brand-red" /> Top 10 IPL-Style Playoff Format (10 Matches Total)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="border border-rule bg-paper p-2.5">
              <p className="font-bold uppercase tracking-wider text-ink">Stage 1 · Preliminary (2)</p>
              <p className="mt-1">• <strong>P1:</strong> #7 vs #10 → Winner to QF2</p>
              <p>• <strong>P2:</strong> #8 vs #9 → Winner to QF1</p>
            </div>
            <div className="border border-rule bg-paper p-2.5">
              <p className="font-bold uppercase tracking-wider text-ink">Stage 2 · Quarter-Finals (4)</p>
              <p className="mt-1">• <strong>QF1:</strong> #1 vs W(P2) · <strong>QF2:</strong> #2 vs W(P1)</p>
              <p>• <strong>QF3:</strong> #3 vs #6 · <strong>QF4:</strong> #4 vs #5</p>
            </div>
            <div className="border border-rule bg-paper p-2.5">
              <p className="font-bold uppercase tracking-wider text-brand-red">Stage 3 · Final Four (3)</p>
              <p className="mt-1">• <strong>Q1:</strong> W(QF1) vs W(QF2) (W → GF, L → Q2)</p>
              <p>• <strong>E:</strong> W(QF3) vs W(QF4) · <strong>Q2:</strong> L(Q1) vs W(E)</p>
            </div>
            <div className="border border-ink bg-[#FFFDF2] p-2.5">
              <p className="font-bold uppercase tracking-wider text-[#8C6900]">Stage 4 · Grand Final (1)</p>
              <p className="mt-1 text-ink">• <strong>GF:</strong> Winner Q1 vs Winner Q2</p>
              <p className="text-ink">• Crowns Champion 🏆 &amp; Runner-up</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-rule pt-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="btn-secondary w-full"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting || top10.length < 2}
            className="btn-primary w-full whitespace-nowrap"
          >
            <Check size={14} />
            {isSubmitting
              ? 'Finalizing bracket…'
              : isReFinalize
                ? 'Confirm & rebuild Top 10'
                : 'Confirm & open Top 10 playoffs'}
          </button>
        </div>
      </div>
    </div>
  )
}
