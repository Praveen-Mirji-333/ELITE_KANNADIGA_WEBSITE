'use client'

import { Trophy, AlertTriangle, ShieldCheck, X, Check, Flame } from 'lucide-react'
import type { LeagueStanding } from '../../../lib/types'

interface FinalizePlayoffModalProps {
  isOpen: boolean
  standings: LeagueStanding[]
  onClose: () => void
  onConfirm: () => void
  isSubmitting?: boolean
}

export function FinalizePlayoffModal({
  isOpen,
  standings,
  onClose,
  onConfirm,
  isSubmitting = false,
}: FinalizePlayoffModalProps) {
  if (!isOpen) return null

  const top6 = standings.slice(0, 6)

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Finalize tournament and lock Top 6">
      <div className="modal-panel relative max-w-xl space-y-5 p-5 text-ink sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-ink pb-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
              <Trophy size={20} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-red">
                Final stage confirmation
              </p>
              <h3 className="font-sans text-lg font-bold uppercase tracking-tight text-ink sm:text-xl">
                Finalize tournament &amp; lock Top 6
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
        <div className="flex items-start gap-3 border border-ink border-l-4 border-l-brand-red bg-surface p-3.5 text-xs text-muted">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-brand-red" />
          <p className="leading-relaxed">
            All league spins and round matches have completed. Finalizing will lock the{' '}
            <strong className="text-ink">Top 6 Teams</strong> from the points table into the official{' '}
            <strong className="text-brand-red">IPL-Style Knockout Bracket</strong>.
          </p>
        </div>

        {/* Top 6 Teams Preview */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
            Qualifying teams (Seeded 1 to 6 from points table)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {top6.map((team, idx) => (
              <div
                key={team.teamId}
                className={`flex items-center justify-between border p-3 text-xs ${
                  idx < 2
                    ? 'border-ink border-l-4 border-l-brand-red bg-surface'
                    : idx < 4
                      ? 'border-ink border-l-4 border-l-cobalt bg-paper'
                      : 'border-rule bg-paper'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`grid h-6 w-7 shrink-0 place-items-center font-display text-xs tracking-wider ${
                      idx < 2
                        ? 'bg-brand-red text-paper'
                        : idx < 4
                          ? 'bg-cobalt text-paper'
                          : 'border border-ink bg-surface text-ink'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <span className="truncate font-bold text-ink">{team.teamName}</span>
                </div>
                <div className="shrink-0 text-right">
                  <span className="font-mono font-bold text-cobalt tabular-nums">{team.points} pts</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                    {idx < 2 ? 'Qualifier 1' : idx < 4 ? 'Eliminator 1' : 'Eliminator 2'}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {top6.length < 6 && (
            <p className="text-xs font-medium italic text-brand-red">
              Notice: Only {top6.length} teams found in standings. Remaining slot(s) will be marked as TBD.
            </p>
          )}
        </div>

        {/* Bracket Rules Summary */}
        <div className="space-y-2 border border-rule bg-surface p-4 text-xs text-muted">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-ink">
            <Flame size={13} className="text-brand-red" /> IPL Playoff Structure:
          </p>
          <ul className="list-inside list-disc space-y-1">
            <li>
              <strong className="text-brand-red">Match 1 (Qualifier 1):</strong> Seed #1 vs Seed #2 (Winner → Grand
              Finale, Loser → Semi-Final)
            </li>
            <li>
              <strong className="text-ink">Match 2 &amp; 3 (Eliminators):</strong> Seed #3 vs #4 and #5 vs #6 (Winners
              → Quarter-Final, Losers Disqualified)
            </li>
            <li>
              <strong className="text-ink">Match 4 (Quarter-Final):</strong> Winner M2 vs Winner M3 (Winner →
              Semi-Final)
            </li>
            <li>
              <strong className="text-cobalt">Match 5 (Semi-Final):</strong> Loser M1 vs Winner M4 (Winner → Grand
              Finale)
            </li>
            <li>
              <strong className="text-brand-red">Match 6 (Grand Finale):</strong> Winner M1 vs Winner M5 (CHAMPION)
            </li>
          </ul>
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
            disabled={isSubmitting}
            className="btn-primary w-full whitespace-nowrap"
          >
            <Check size={14} />
            {isSubmitting ? 'Finalizing bracket…' : 'Confirm & open playoffs'}
          </button>
        </div>
      </div>
    </div>
  )
}
