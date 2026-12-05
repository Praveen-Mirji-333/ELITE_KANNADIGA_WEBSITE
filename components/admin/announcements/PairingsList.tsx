'use client'

import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  Edit2,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'
import type { LeagueMatchResult, LeaguePairing, LeagueSeason, LeagueSeasonTeam } from '../../../lib/types'
import { usedRounds, validatePairing } from '../../../lib/league'
import {
  cancelPairing,
  createPairing,
  deleteMatchResult,
  deletePairing,
  restorePairing,
  updatePairing,
} from '../../../lib/league-service'

interface PairingsListProps {
  season: LeagueSeason
  teams: LeagueSeasonTeam[]
  pairings: LeaguePairing[]
  results: LeagueMatchResult[]
  busy?: boolean
  onRefresh: () => Promise<void> | void
  notify: (text: string, type?: 'success' | 'error') => void
}

interface EditorState {
  mode: 'add' | 'edit'
  pairing?: LeaguePairing
  round: string
  teamA: string
  teamB: string
}

const STATUS_STYLES: Record<string, string> = {
  scheduled: 'border-rule bg-surface text-muted',
  locked: 'border-brand-red bg-brand-red text-paper',
  completed: 'border-ink bg-ink text-paper',
  cancelled: 'border-rule bg-paper text-brand-red line-through',
}

export function PairingsList({
  season,
  teams,
  pairings,
  results,
  busy,
  onRefresh,
  notify,
}: PairingsListProps) {
  const [showAll, setShowAll] = useState(false)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [editorError, setEditorError] = useState('')
  const [saving, setSaving] = useState(false)

  const activeTeams = teams.filter((team) => team.status === 'active')
  const maxRound = Math.max(season.matches_per_team + 1, ...pairings.map((pairing) => pairing.round_number), 1)
  const resultByPairing = useMemo(
    () => new Map(results.map((result) => [result.pairing_id, result])),
    [results]
  )

  const rounds = useMemo(() => {
    const all = usedRounds(pairings)
    if (!all.includes(season.current_round)) all.push(season.current_round)
    return all.sort((a, b) => a - b)
  }, [pairings, season.current_round])

  const visibleRounds = showAll ? rounds : [season.current_round]

  const teamName = (id: string) => teams.find((team) => team.registration_id === id)?.team_name || 'Unknown Team'

  const openEditor = (state: EditorState) => {
    setEditorError('')
    setEditor(state)
  }

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editor) return

    const round = parseInt(editor.round, 10)
    const validation = validatePairing({
      teamAId: editor.teamA,
      teamBId: editor.teamB,
      round,
      pairings,
      matchesPerTeam: season.matches_per_team,
      maxRound,
      excludeId: editor.pairing?.id,
    })

    if (!validation.ok) {
      setEditorError(validation.error || 'Invalid pairing.')
      return
    }

    setSaving(true)
    const result =
      editor.mode === 'add'
        ? await createPairing({
            seasonId: season.id,
            round,
            teamAId: editor.teamA,
            teamBId: editor.teamB,
          })
        : await updatePairing({
            pairingId: editor.pairing!.id,
            round,
            teamAId: editor.teamA,
            teamBId: editor.teamB,
          })
    setSaving(false)

    if (!result.success) {
      setEditorError(result.error || 'Could not save the pairing.')
      return
    }

    notify(editor.mode === 'add' ? 'Pairing added to the schedule.' : 'Pairing updated.')
    setEditor(null)
    await onRefresh()
  }

  const handleCancelPairing = async (pairing: LeaguePairing) => {
    if (!window.confirm(`Remove ${teamName(pairing.team_a_id)} vs ${teamName(pairing.team_b_id)} from the wheel?`)) {
      return
    }
    const result = await cancelPairing(pairing.id)
    if (!result.success) return notify(result.error || 'Could not remove the pairing.', 'error')
    notify('Pairing removed from the wheel.')
    await onRefresh()
  }

  const handleRestore = async (pairing: LeaguePairing) => {
    const result = await restorePairing(pairing.id)
    if (!result.success) return notify(result.error || 'Could not restore the pairing.', 'error')
    notify('Pairing restored to the wheel.')
    await onRefresh()
  }

  const handleDeleteResult = async (pairing: LeaguePairing) => {
    if (!window.confirm('Delete this result? The pairing will return to LOCKED.')) return
    const result = await deleteMatchResult(pairing.id)
    if (!result.success) return notify(result.error || 'Could not delete the result.', 'error')
    notify('Result deleted.')
    await onRefresh()
  }

  const handleDeletePairing = async (pairing: LeaguePairing) => {
    const hasResult = Boolean(resultByPairing.get(pairing.id))
    const warning = hasResult
      ? 'This pairing has a result. Deleting it also deletes the result and removes both teams from this round. Continue?'
      : 'Delete this pairing permanently?'
    if (!window.confirm(warning)) return

    const result = await deletePairing(pairing.id)
    if (!result.success) return notify(result.error || 'Could not delete the pairing.', 'error')
    notify('Pairing deleted.')
    await onRefresh()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3.5 border border-ink bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-2.5">
          <ArrowLeftRight size={18} className="text-brand-red" />
          <span className="text-sm font-bold uppercase tracking-[0.08em] text-ink sm:text-base">
            Schedule &amp; locked pairings ({pairings.length})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="btn-secondary btn-sm"
          >
            <ChevronDown size={14} /> {showAll ? 'Current Round Only' : 'Show All Rounds'}
          </button>
          <button
            type="button"
            onClick={() =>
              openEditor({
                mode: 'add',
                round: String(season.current_round),
                teamA: '',
                teamB: '',
              })
            }
            disabled={busy || activeTeams.length < 2}
            className="btn-primary btn-sm"
          >
            <Plus size={14} /> Add Pairing
          </button>
        </div>
      </div>

      {visibleRounds.map((round) => {
        const roundPairings = pairings
          .filter((pairing) => pairing.round_number === round)
          .sort((a, b) => a.match_number - b.match_number)

        return (
          <div key={round} className="space-y-3">
            <div className="flex items-center justify-between border-b border-ink pb-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink">Round {round}</p>
              <p className="text-xs font-bold uppercase tracking-wider text-muted tabular-nums">
                {roundPairings.filter((p) => p.status === 'locked' || p.status === 'completed').length}/
                {roundPairings.filter((p) => p.status !== 'cancelled').length} locked
              </p>
            </div>

            {roundPairings.length === 0 && (
              <p className="border border-rule bg-surface p-5 text-center text-sm text-muted">
                No pairings scheduled for this round.
              </p>
            )}

            {roundPairings.map((pairing) => {
              const result = resultByPairing.get(pairing.id)
              return (
                <div
                  key={pairing.id}
                  className={`flex flex-col gap-3.5 border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    pairing.status === 'completed'
                      ? 'border-ink bg-surface'
                      : pairing.status === 'locked'
                        ? 'border-ink border-l-4 border-l-brand-red bg-paper'
                        : pairing.status === 'cancelled'
                          ? 'border-rule bg-paper opacity-65'
                          : 'border-rule bg-paper hover:border-ink'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="shrink-0 font-mono text-xs font-bold tracking-wider text-cobalt">
                      {pairing.label || `R${pairing.round_number}-M${pairing.match_number}`}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-right text-xs font-bold text-brand-red sm:text-sm">
                      {teamName(pairing.team_a_id)}
                    </span>
                    <div className="flex shrink-0 flex-col items-center px-1.5">
                      <span className="border border-ink bg-surface px-2.5 py-0.5 font-display text-xs tracking-wider text-ink sm:text-sm">
                        {result ? `${result.team_a_score} – ${result.team_b_score}` : 'VS'}
                      </span>
                      {result &&
                        ((result.team_a_rounds_lost ?? 0) > 0 || (result.team_b_rounds_lost ?? 0) > 0) && (
                          <span className="mt-0.5 font-mono text-[11px] font-semibold text-muted">
                            Lost: {result.team_a_rounds_lost ?? 0}–{result.team_b_rounds_lost ?? 0}
                          </span>
                        )}
                    </div>
                    <span className="min-w-0 flex-1 truncate text-left text-xs font-bold text-ink sm:text-sm">
                      {teamName(pairing.team_b_id)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span
                      className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
                        STATUS_STYLES[pairing.status]
                      }`}
                    >
                      {pairing.status === 'locked' && <Lock size={11} />}
                      {pairing.status === 'completed' && <CheckCircle2 size={11} />}
                      {pairing.status}
                    </span>

                    {pairing.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => handleCancelPairing(pairing)}
                        className="border border-rule bg-paper px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-muted transition-colors hover:border-brand-red hover:text-brand-red"
                        title="Remove from the wheel"
                      >
                        Remove
                      </button>
                    )}

                    {pairing.status === 'locked' && (
                      <button
                        type="button"
                        onClick={() => handleRestore(pairing)}
                        className="inline-flex items-center gap-1 border border-rule bg-paper px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-muted transition-colors hover:border-ink hover:text-ink"
                        title="Return to the wheel"
                      >
                        <Unlock size={11} /> Unlock
                      </button>
                    )}

                    {pairing.status === 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleRestore(pairing)}
                        className="inline-flex items-center gap-1 border border-rule bg-paper px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-muted transition-colors hover:border-ink hover:text-ink"
                      >
                        <RotateCcw size={11} /> Restore
                      </button>
                    )}

                    {pairing.status === 'completed' && result && (
                      <button
                        type="button"
                        onClick={() => handleDeleteResult(pairing)}
                        className="border border-rule bg-paper px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-muted transition-colors hover:border-brand-red hover:text-brand-red"
                      >
                        Delete Result
                      </button>
                    )}

                    {(pairing.status === 'scheduled' || pairing.status === 'locked') && (
                      <button
                        type="button"
                        onClick={() =>
                          openEditor({
                            mode: 'edit',
                            pairing,
                            round: String(pairing.round_number),
                            teamA: pairing.team_a_id,
                            teamB: pairing.team_b_id,
                          })
                        }
                        className="grid h-7 w-7 place-items-center border border-rule bg-paper text-muted transition-colors hover:border-ink hover:text-ink"
                        title="Edit pairing"
                      >
                        <Edit2 size={12} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeletePairing(pairing)}
                      className="grid h-7 w-7 place-items-center border border-rule bg-paper text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                      title="Delete pairing"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}

      {editor && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Pairing editor">
          <div className="modal-panel max-w-md">
            <div className="flex items-center justify-between border-b border-ink bg-surface px-5 py-4">
              <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-ink">
                {editor.mode === 'add' ? 'Add pairing' : 'Edit pairing'}
              </h3>
              <button
                type="button"
                onClick={() => setEditor(null)}
                className="btn-ghost btn-icon"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 p-5">
              {editorError && (
                <div className="flex items-start gap-2 border border-brand-red bg-surface p-3 text-xs font-medium text-brand-red">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{editorError}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">Round</label>
                <select
                  value={editor.round}
                  onChange={(event) => setEditor({ ...editor, round: event.target.value })}
                  className="field text-sm"
                >
                  {Array.from({ length: maxRound }, (_, index) => index + 1).map((round) => (
                    <option key={round} value={round}>
                      Round {round}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    Team A
                  </label>
                  <select
                    value={editor.teamA}
                    onChange={(event) => setEditor({ ...editor, teamA: event.target.value })}
                    className="field text-sm"
                  >
                    <option value="">Select team…</option>
                    {activeTeams.map((team) => (
                      <option key={team.registration_id} value={team.registration_id}>
                        {team.team_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    Team B
                  </label>
                  <select
                    value={editor.teamB}
                    onChange={(event) => setEditor({ ...editor, teamB: event.target.value })}
                    className="field text-sm"
                  >
                    <option value="">Select team…</option>
                    {activeTeams.map((team) => (
                      <option key={team.registration_id} value={team.registration_id}>
                        {team.team_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-xs leading-5 text-muted">
                The same two teams can only meet once per season, and a team can only appear once per round.
              </p>

              <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  disabled={saving}
                  className="btn-secondary w-full"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !editor.teamA || !editor.teamB}
                  className="btn-primary w-full whitespace-nowrap"
                >
                  {saving ? 'Saving…' : 'Save pairing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
