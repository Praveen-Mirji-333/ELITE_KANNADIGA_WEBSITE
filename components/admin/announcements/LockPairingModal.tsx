'use client'

import { Lock, ShieldCheck, X } from 'lucide-react'
import type { LeaguePairing, LeagueSeason } from '../../../lib/types'

interface LockPairingModalProps {
  isOpen: boolean
  season: LeagueSeason
  pairing: LeaguePairing | null
  teamAName: string
  teamBName: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function LockPairingModal({
  isOpen,
  season,
  pairing,
  teamAName,
  teamBName,
  busy,
  onCancel,
  onConfirm,
}: LockPairingModalProps) {
  if (!isOpen || !pairing) return null

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Confirm and lock pairing">
      <div className="modal-panel max-w-lg">
        <div className="flex items-center justify-between border-b border-ink bg-surface px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center border border-ink bg-brand-red text-paper">
              <ShieldCheck size={16} />
            </span>
            <h3 className="font-sans text-base font-bold uppercase tracking-tight text-ink sm:text-lg">
              Confirm &amp; lock pairing
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="btn-ghost btn-icon"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="border border-ink bg-surface p-4 text-center sm:p-5">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
              {season.name} · Round {pairing.round_number} · Match {pairing.match_number}
            </p>
            <div className="flex items-center justify-center gap-3">
              <span className="min-w-0 flex-1 truncate text-right font-sans text-base font-bold uppercase text-brand-red sm:text-lg">
                {teamAName}
              </span>
              <span className="shrink-0 border border-ink bg-ink px-3 py-1 font-display text-xs tracking-wider text-paper">
                VS
              </span>
              <span className="min-w-0 flex-1 truncate text-left font-sans text-base font-bold uppercase text-ink sm:text-lg">
                {teamBName}
              </span>
            </div>
            <p className="mt-3 font-mono text-xs font-semibold tracking-widest text-cobalt sm:text-sm">
              {pairing.label || '—'}
            </p>
          </div>

          <p className="text-xs leading-relaxed text-muted sm:text-sm">
            Locking writes the label <span className="font-mono font-bold text-ink">{pairing.label || '—'}</span> to the
            database and removes these two teams from this round&apos;s wheel. You can unlock or delete the pairing
            later.
          </p>

          <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
            <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary w-full">
              Cancel
            </button>
            <button type="button" onClick={onConfirm} disabled={busy} className="btn-primary w-full whitespace-nowrap">
              <Lock size={15} /> {busy ? 'Locking…' : 'Lock pairing'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
