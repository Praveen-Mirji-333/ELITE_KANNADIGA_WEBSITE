'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Calendar, CheckCircle2, Plus, Users, X } from 'lucide-react'
import type { Tournament } from '../../../lib/types'
import { createLeagueSeason, fetchTournamentTeamCount } from '../../../lib/league-service'

interface SeasonDialogProps {
  isOpen: boolean
  tournament: Tournament | null
  nextSeasonNumber: number
  onClose: () => void
  onCreated: (payload: { seasonId: string; message: string }) => void
}

export function SeasonDialog({ isOpen, tournament, nextSeasonNumber, onClose, onCreated }: SeasonDialogProps) {
  const [name, setName] = useState('')
  const [matchesPerTeam, setMatchesPerTeam] = useState('5')
  const [winPoints, setWinPoints] = useState('3')
  const [teamCount, setTeamCount] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<{
    summary: string
    warnings: string[]
  } | null>(null)

  useEffect(() => {
    if (!isOpen) {
      setCreated(null)
      return
    }
    // Keep the success panel visible while the parent refreshes the season
    // list (which changes nextSeasonNumber right after a season is created).
    if (!tournament || created) return

    setName(`Season ${nextSeasonNumber}`)
    setMatchesPerTeam('5')
    setWinPoints('3')
    setError('')
    setTeamCount(null)

    let active = true
    fetchTournamentTeamCount(tournament.id).then((count) => {
      if (active) setTeamCount(count)
    })
    return () => {
      active = false
    }
  }, [isOpen, tournament, nextSeasonNumber, created])

  if (!isOpen || !tournament) return null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)

    const target = Math.max(1, parseInt(matchesPerTeam, 10) || 5)
    const points = Math.max(1, parseInt(winPoints, 10) || 3)

    const result = await createLeagueSeason({
      tournamentId: tournament.id,
      seasonNumber: nextSeasonNumber,
      name: name.trim() || `Season ${nextSeasonNumber}`,
      matchesPerTeam: target,
      winPoints: points,
    })

    setBusy(false)

    if (!result.success || !result.data?.season) {
      setError(result.error || 'Could not create the season.')
      return
    }

    const warnings: string[] = result.data.warnings || []
    const summary = `${result.data.season.name}: ${result.data.teamCount} teams, ${result.data.matchCount} matches, ${result.data.roundCount} rounds.`

    setCreated({ summary, warnings })
    onCreated({ seasonId: result.data.season.id, message: summary })
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Create new season">
      <div className="modal-panel max-w-lg">
        <div className="flex items-center justify-between border-b border-ink bg-surface px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center border border-ink bg-brand-red text-paper">
              <Calendar size={16} />
            </span>
            <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-ink">
              Create new season
            </h3>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost btn-icon" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {created ? (
          <div className="space-y-4 p-5">
            <div className="border border-ink bg-surface p-4">
              <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.08em] text-ink">
                <CheckCircle2 size={17} className="text-cobalt" /> Season created
              </p>
              <p className="mt-2 text-xs leading-5 text-muted">{created.summary}</p>
              {created.warnings.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-rule pt-3">
                  {created.warnings.map((warning) => (
                    <p
                      key={warning}
                      className="flex items-start gap-1.5 text-xs leading-5 text-brand-red"
                    >
                      <AlertCircle size={12} className="mt-0.5 shrink-0" /> {warning}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs leading-5 text-muted">
              The full schedule is already generated and waiting in the pairings list. Open the season to review it.
            </p>

            <button type="button" onClick={onClose} className="btn-primary w-full">
              Open season
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="border border-rule bg-surface p-3.5 text-xs text-muted">
            <span className="font-bold uppercase tracking-[0.08em] text-muted">Tournament:</span>{' '}
            <span className="font-bold text-ink">{tournament.title}</span>
            <span className="ml-3 inline-flex items-center gap-1 text-xs font-semibold text-cobalt">
              <Users size={12} /> {teamCount === null ? 'counting…' : `${teamCount} registered teams`}
            </span>
          </div>

          {error && (
            <div className="flex items-start gap-2 border border-brand-red bg-surface p-3 text-xs font-medium text-brand-red">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
              Season name
            </label>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              className="field text-sm"
              placeholder={`Season ${nextSeasonNumber}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                Matches per team
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={matchesPerTeam}
                onChange={(event) => setMatchesPerTeam(event.target.value)}
                className="field text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                Points per win
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={winPoints}
                onChange={(event) => setWinPoints(event.target.value)}
                className="field text-sm"
              />
            </div>
          </div>

          <p className="text-xs leading-5 text-muted">
            The full schedule is generated up-front: every team gets {matchesPerTeam || 0} unique opponents, no pair
            meets twice, and no team plays twice in one round. Team counts that are even produce an exact schedule;
            odd counts get a catch-up round.
          </p>

          <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="btn-secondary w-full whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || (teamCount !== null && teamCount < 2)}
              className="btn-primary w-full whitespace-nowrap px-3"
            >
              <Plus size={13} /> {busy ? 'Generating…' : 'Create & generate'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  )
}
