'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Lock,
  Search,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react'
import type { LeagueMatchResult, LeaguePairing, LeagueSeason, LeagueSeasonTeam } from '../../../lib/types'
import { computeStandings, usedRounds } from '../../../lib/league'
import { deleteMatchResult, saveMatchResult } from '../../../lib/league-service'
import { StandingsTable } from './StandingsTable'
import { LeagueCharts } from './LeagueCharts'
import { FinalizePlayoffModal } from './FinalizePlayoffModal'
import type { PlayoffBracketData } from '../../../lib/playoff-types'
import { initPlayoffBracketFromStandings, savePlayoffData } from '../../../lib/playoff-service'

interface ResultsPanelProps {
  season: LeagueSeason
  teams: LeagueSeasonTeam[]
  pairings: LeaguePairing[]
  results: LeagueMatchResult[]
  busy?: boolean
  onRefresh: () => Promise<void> | void
  notify: (text: string, type?: 'success' | 'error') => void
  onOpenPlayoffs?: () => void
  playoffBracket?: PlayoffBracketData | null
  onPlayoffFinalized?: (bracket: PlayoffBracketData) => void
  onEditTeam?: (registrationId: string) => void
  onEliminateTeam?: (registrationId: string, currentlyEliminated?: boolean) => void
}

export function ResultsPanel({
  season,
  teams,
  pairings,
  results,
  busy,
  onRefresh,
  notify,
  onOpenPlayoffs,
  playoffBracket,
  onPlayoffFinalized,
  onEditTeam,
  onEliminateTeam,
}: ResultsPanelProps) {
  const [roundFilter, setRoundFilter] = useState<'all' | string>('all')
  const [search, setSearch] = useState('')
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false)
  const [isFinalizing, setIsFinalizing] = useState(false)

  const activeTeams = teams.filter((team) => team.status === 'active')
  const resultByPairing = useMemo(
    () => new Map(results.map((result) => [result.pairing_id, result])),
    [results]
  )

  const teamName = (id: string) => teams.find((team) => team.registration_id === id)?.team_name || 'Unknown Team'

  const standings = useMemo(() => {
    const completedTeamIds = new Set<string>()
    for (const pairing of pairings) {
      if (pairing.status !== 'completed') continue
      completedTeamIds.add(pairing.team_a_id)
      completedTeamIds.add(pairing.team_b_id)
    }

    // Keep active teams plus eliminated or previously-played teams so eliminated
    // squads stay clearly displayed at the bottom in red while active teams re-rank.
    const rankedTeams = teams.filter(
      (team) => team.status === 'active' || team.is_eliminated || completedTeamIds.has(team.registration_id)
    )

    return computeStandings(rankedTeams, pairings, results, season.win_points)
  }, [teams, pairings, results, season.win_points])

  const matchPairings = useMemo(() => {
    const locked = pairings.filter((pairing) => pairing.status === 'locked' || pairing.status === 'completed')
    const filtered = locked.filter((pairing) => {
      if (roundFilter !== 'all' && pairing.round_number !== parseInt(roundFilter, 10)) return false
      if (!search.trim()) return true
      const query = search.trim().toLowerCase()
      return (
        teamName(pairing.team_a_id).toLowerCase().includes(query) ||
        teamName(pairing.team_b_id).toLowerCase().includes(query) ||
        (pairing.label || '').toLowerCase().includes(query)
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return filtered.sort(
      (a, b) => a.round_number - b.round_number || a.match_number - b.match_number
    )
  }, [pairings, roundFilter, search, teams])

  const rounds = useMemo(() => {
    const values = usedRounds(pairings)
    return values.length ? values : [1]
  }, [pairings])

  // If a regenerated/deleted schedule no longer has the selected round, fall
  // back to "All Rounds" instead of showing an empty filter.
  useEffect(() => {
    if (roundFilter !== 'all' && !rounds.includes(parseInt(roundFilter, 10))) {
      setRoundFilter('all')
    }
  }, [roundFilter, rounds])

  const maxRound = Math.max(season.matches_per_team, ...rounds, 1)
  const totalMatches = pairings.filter((pairing) => pairing.status !== 'cancelled').length
  const lockedMatches = pairings.filter(
    (pairing) => pairing.status === 'locked' || pairing.status === 'completed'
  ).length
  const completedMatches = pairings.filter((pairing) => pairing.status === 'completed').length
  const progress = lockedMatches > 0 ? Math.round((completedMatches / lockedMatches) * 100) : 0

  const handleSaveResult = async (
    pairing: LeaguePairing,
    scoreA: number,
    scoreB: number,
    winnerId: string,
    roundsLostA = 0,
    roundsLostB = 0
  ) => {
    const result = await saveMatchResult({
      pairingId: pairing.id,
      seasonId: season.id,
      teamAScore: scoreA,
      teamBScore: scoreB,
      teamARoundsLost: roundsLostA,
      teamBRoundsLost: roundsLostB,
      winnerId,
    })

    if (!result.success) {
      notify(result.error || 'Could not save the result.', 'error')
      return false
    }

    notify(
      `Result saved: ${teamName(pairing.team_a_id)} (${scoreA} pts, ${roundsLostA} lost) – ${teamName(
        pairing.team_b_id
      )} (${scoreB} pts, ${roundsLostB} lost)`
    )
    await onRefresh()
    return true
  }

  const handleDeleteResult = async (pairing: LeaguePairing) => {
    if (!window.confirm('Delete this result? The pairing will return to LOCKED.')) return
    const result = await deleteMatchResult(pairing.id)
    if (!result.success) {
      notify(result.error || 'Could not delete the result.', 'error')
      return
    }
    notify('Result deleted.')
    await onRefresh()
  }

  const handleConfirmFinalize = async () => {
    try {
      setIsFinalizing(true)
      const bracket = initPlayoffBracketFromStandings(standings, season.id, season.tournament_id)
      const res = await savePlayoffData(season.id, bracket)
      setIsFinalizing(false)
      setFinalizeModalOpen(false)

      if (!res.success) {
        notify(res.error || 'Failed to save playoff bracket.', 'error')
        return
      }

      onPlayoffFinalized?.(bracket)
      notify('Tournament Finalized! Top 6 teams locked into the IPL Playoff Bracket.')
      onOpenPlayoffs?.()
    } catch (err: any) {
      setIsFinalizing(false)
      notify(err?.message || 'Error finalizing tournament.', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard icon={Users} label="Teams" value={String(activeTeams.length)} />
        <SummaryCard icon={ClipboardList} label="Matches" value={String(totalMatches)} />
        <SummaryCard icon={Lock} label="Locked / Played" value={`${lockedMatches} / ${completedMatches}`} />
        <SummaryCard icon={Trophy} label="Results Entered" value={`${progress}%`} />
      </div>

      {/* 1. Points Table & Standings (Top) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
            <Trophy size={14} className="text-brand-red" /> Points Table &amp; Standings
          </p>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            Win = {season.win_points} pts · Tie-breaker: 1. Points → 2. Least Rounds Lost
          </p>
        </div>

        <StandingsTable
          standings={standings}
          matchesPerTeam={season.matches_per_team}
          onEditTeam={onEditTeam}
          onEliminateTeam={onEliminateTeam}
        />

        {/* Finalize Button - Displayed when all spins and rounds finish or if already finalized */}
        {totalMatches > 0 && completedMatches >= totalMatches ? (
          <div className="flex flex-col items-start justify-between gap-4 border border-ink border-l-4 border-l-brand-red bg-surface p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
                <Trophy size={20} />
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-brand-red">
                  All Spins &amp; Tournament Rounds Finished ({completedMatches}/{totalMatches} Complete)
                </h4>
                <p className="mt-0.5 text-xs text-muted">
                  {playoffBracket
                    ? 'Playoff bracket generated. Top 6 teams are competing in the IPL-style knockout.'
                    : 'All matches have been played. Click Finalize to select the Top 6 teams and launch the IPL Playoff Bracket.'}
                </p>
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
              {playoffBracket ? (
                <>
                  <button
                    type="button"
                    onClick={() => setFinalizeModalOpen(true)}
                    className="btn-secondary btn-sm w-full sm:w-auto"
                  >
                    Re-finalize top 6
                  </button>
                  <button
                    type="button"
                    onClick={onOpenPlayoffs}
                    className="btn-cobalt btn-sm w-full whitespace-nowrap sm:w-auto"
                  >
                    <Trophy size={13} /> View playoff graph
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setFinalizeModalOpen(true)}
                  className="btn-primary w-full sm:w-auto"
                >
                  <Trophy size={14} /> Finalize
                </button>
              )}
            </div>
          </div>
        ) : playoffBracket ? (
          <div className="flex flex-col items-center justify-between gap-3 border border-ink border-l-4 border-l-cobalt bg-surface p-4 sm:flex-row">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={18} className="shrink-0 text-cobalt" />
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                  Playoffs Active ({completedMatches}/{totalMatches} matches finished)
                </h4>
                <p className="text-xs text-muted">
                  Top 6 teams have already been finalized into the IPL Playoff Tree.
                </p>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => setFinalizeModalOpen(true)}
                className="btn-secondary btn-sm w-full sm:w-auto"
              >
                Re-finalize
              </button>
              <button
                type="button"
                onClick={onOpenPlayoffs}
                className="btn-cobalt btn-sm w-full whitespace-nowrap sm:w-auto"
              >
                <Trophy size={13} /> View playoff graph
              </button>
            </div>
          </div>
        ) : totalMatches > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-rule bg-surface p-3.5 text-xs text-muted">
            <span>
              Tournament in progress: <strong className="text-ink">{completedMatches} / {totalMatches}</strong> matches finished.
              The <strong className="text-brand-red">Finalize</strong> button will appear once all spins and rounds finish.
            </span>
            {standings.length >= 2 && (
              <button
                type="button"
                onClick={() => setFinalizeModalOpen(true)}
                className="btn-secondary btn-sm"
                title="Preview finalization before all matches finish"
              >
                Preview finalization
              </button>
            )}
          </div>
        )}
      </div>

      <FinalizePlayoffModal
        isOpen={finalizeModalOpen}
        standings={standings}
        onClose={() => setFinalizeModalOpen(false)}
        onConfirm={handleConfirmFinalize}
        isSubmitting={isFinalizing}
      />

      {/* 2. Visual Charts */}
      <LeagueCharts
        standings={standings}
        pairings={pairings}
        results={results}
        maxRound={maxRound}
        winPoints={season.win_points}
      />

      {/* 3. Match Results (Bottom) */}
      <div className="border border-ink bg-paper p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
            <BarChart3 size={15} className="text-brand-red" /> Match Results
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={roundFilter}
              onChange={(event) => setRoundFilter(event.target.value)}
              className="field !w-auto text-xs font-bold uppercase tracking-wider sm:text-sm"
            >
              <option value="all">All Rounds</option>
              {rounds.map((round) => (
                <option key={round} value={String(round)}>
                  Round {round}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search team or match…"
                className="field w-52 pl-9 text-xs sm:text-sm"
              />
            </div>
          </div>
        </div>

        {matchPairings.length === 0 ? (
          <div className="border border-rule bg-surface p-8 text-center text-sm text-muted">
            No locked pairings yet. Use the Spin Wheel tab to reveal and lock matches first.
          </div>
        ) : (
          <div className="space-y-3.5">
            {matchPairings.map((pairing) => (
              <MatchResultRow
                key={pairing.id}
                pairing={pairing}
                result={resultByPairing.get(pairing.id)}
                teamAName={teamName(pairing.team_a_id)}
                teamBName={teamName(pairing.team_b_id)}
                winPoints={season.win_points}
                busy={busy}
                onSave={handleSaveResult}
                onDelete={() => handleDeleteResult(pairing)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users
  label: string
  value: string
}) {
  return (
    <div className="border border-ink bg-paper p-4">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
        <Icon size={14} className="text-brand-red" /> {label}
      </p>
      <p className="mt-1.5 font-sans text-2xl font-bold text-ink tabular-nums sm:text-3xl">{value}</p>
    </div>
  )
}

function MatchResultRow({
  pairing,
  result,
  teamAName,
  teamBName,
  winPoints,
  busy,
  onSave,
  onDelete,
}: {
  pairing: LeaguePairing
  result?: LeagueMatchResult
  teamAName: string
  teamBName: string
  winPoints: number
  busy?: boolean
  onSave: (
    pairing: LeaguePairing,
    scoreA: number,
    scoreB: number,
    winnerId: string,
    roundsLostA?: number,
    roundsLostB?: number
  ) => Promise<boolean>
  onDelete: () => void
}) {
  const [scoreA, setScoreA] = useState('')
  const [scoreB, setScoreB] = useState('')
  const [roundsLostA, setRoundsLostA] = useState('')
  const [roundsLostB, setRoundsLostB] = useState('')
  const [manualWinner, setManualWinner] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setScoreA(result ? String(result.team_a_score) : '')
    setScoreB(result ? String(result.team_b_score) : '')
    setRoundsLostA(
      result && result.team_a_rounds_lost !== undefined ? String(result.team_a_rounds_lost) : ''
    )
    setRoundsLostB(
      result && result.team_b_rounds_lost !== undefined ? String(result.team_b_rounds_lost) : ''
    )
    setManualWinner('')
    setError('')
    // Only reset when this row's saved result changes, not when a sibling
    // row is saved (every refresh returns fresh object references).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.id, result?.updated_at, pairing.id])

  const parsedScoreA = parseInt(scoreA, 10)
  const parsedScoreB = parseInt(scoreB, 10)
  const parsedLostA = parseInt(roundsLostA, 10)
  const parsedLostB = parseInt(roundsLostB, 10)

  const hasScoreA = Number.isFinite(parsedScoreA)
  const hasScoreB = Number.isFinite(parsedScoreB)
  const hasLostA = Number.isFinite(parsedLostA)
  const hasLostB = Number.isFinite(parsedLostB)

  // Auto-detect winner:
  // 1. Manual selection takes highest priority.
  // 2. Unequal scores: higher score wins.
  // 3. If scores absent or tied, but rounds lost unequal: team with fewer rounds lost won the match!
  let autoWinner = ''
  if (hasScoreA && hasScoreB && parsedScoreA !== parsedScoreB) {
    autoWinner = parsedScoreA > parsedScoreB ? pairing.team_a_id : pairing.team_b_id
  } else if (hasLostA && hasLostB && parsedLostA !== parsedLostB) {
    autoWinner = parsedLostA < parsedLostB ? pairing.team_a_id : pairing.team_b_id
  }
  const winnerId = manualWinner || autoWinner
  const saved = Boolean(result)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')

    if (!hasScoreA && !hasScoreB && !hasLostA && !hasLostB) {
      setError('Please enter rounds lost or match score.')
      return
    }

    if ((hasScoreA && parsedScoreA < 0) || (hasScoreB && parsedScoreB < 0)) {
      setError('Scores cannot be negative.')
      return
    }
    if ((hasLostA && parsedLostA < 0) || (hasLostB && parsedLostB < 0)) {
      setError('Rounds lost cannot be negative.')
      return
    }

    if (!winnerId) {
      setError('Scores or rounds lost are tied — please select the winner.')
      return
    }

    // Default scores if admin only entered rounds lost:
    const finalScoreA = hasScoreA
      ? parsedScoreA
      : winnerId === pairing.team_a_id
        ? winPoints || 3
        : 0
    const finalScoreB = hasScoreB
      ? parsedScoreB
      : winnerId === pairing.team_b_id
        ? winPoints || 3
        : 0

    const finalLostA = hasLostA ? parsedLostA : 0
    const finalLostB = hasLostB ? parsedLostB : 0

    setSaving(true)
    const ok = await onSave(pairing, finalScoreA, finalScoreB, winnerId, finalLostA, finalLostB)
    setSaving(false)
    if (!ok) setError('Could not save this result.')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`border p-4 transition-colors ${
        saved ? 'border-ink border-l-4 border-l-cobalt bg-surface' : 'border-rule bg-paper'
      }`}
    >
      <div className="flex flex-col gap-3.5">
        {/* Header row: Match code + saved details */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold tracking-wider text-cobalt">
              {pairing.label || `R${pairing.round_number}-M${pairing.match_number}`}
            </span>
            {saved && (
              <span className="badge badge-cobalt">
                <CheckCircle2 size={10} /> Saved
              </span>
            )}
          </div>

          {saved && result && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="font-bold text-ink tabular-nums">
                Score: {result.team_a_score} – {result.team_b_score}
              </span>
              <span>•</span>
              <span className="font-bold text-brand-red tabular-nums">
                Rounds Lost: {result.team_a_rounds_lost ?? 0} – {result.team_b_rounds_lost ?? 0}
              </span>
            </div>
          )}
        </div>

        {/* Inputs layout */}
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
          {/* Team A */}
          <div className="flex flex-col md:items-end">
            <span className="truncate text-sm font-bold text-ink">{teamAName}</span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Team A</span>
          </div>

          {/* Central inputs for Rounds Lost & Score */}
          <div className="flex flex-col items-center gap-2 border border-ink bg-surface p-3">
            {/* Rounds Lost Input Row */}
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={roundsLostA}
                  onChange={(event) => {
                    setRoundsLostA(event.target.value)
                    setError('')
                  }}
                  placeholder="0"
                  className="field w-16 !px-2 !py-1.5 text-center font-sans text-sm font-bold text-brand-red"
                />
                <span className="text-[11px] font-bold uppercase tracking-widest text-muted">lost</span>
                <input
                  type="number"
                  min={0}
                  value={roundsLostB}
                  onChange={(event) => {
                    setRoundsLostB(event.target.value)
                    setError('')
                  }}
                  placeholder="0"
                  className="field w-16 !px-2 !py-1.5 text-center font-sans text-sm font-bold text-brand-red"
                />
              </div>
              <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-brand-red">
                Rounds Lost (e.g. 4 – 7)
              </span>
            </div>

            {/* Score / Points Input Row */}
            <div className="flex w-full flex-col items-center border-t border-rule pt-2">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={scoreA}
                  onChange={(event) => {
                    setScoreA(event.target.value)
                    setError('')
                  }}
                  placeholder={winnerId === pairing.team_a_id ? String(winPoints || 3) : '0'}
                  className="field w-16 !px-2 !py-1.5 text-center font-sans text-sm font-bold text-ink"
                />
                <span className="text-xs font-bold text-muted">–</span>
                <input
                  type="number"
                  min={0}
                  value={scoreB}
                  onChange={(event) => {
                    setScoreB(event.target.value)
                    setError('')
                  }}
                  placeholder={winnerId === pairing.team_b_id ? String(winPoints || 3) : '0'}
                  className="field w-16 !px-2 !py-1.5 text-center font-sans text-sm font-bold text-ink"
                />
              </div>
              <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                Match Points / Score
              </span>
            </div>
          </div>

          {/* Team B */}
          <div className="flex flex-col md:items-start">
            <span className="truncate text-sm font-bold text-ink">{teamBName}</span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Team B</span>
          </div>
        </div>

        {/* Winner selection & Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Winner:</span>
            {[
              { id: pairing.team_a_id, name: teamAName },
              { id: pairing.team_b_id, name: teamBName },
            ].map((team) => (
              <button
                key={team.id}
                type="button"
                onClick={() => {
                  setManualWinner(team.id)
                  setError('')
                }}
                className={winnerId === team.id ? 'chip-active !min-h-8 !py-1 !text-xs' : 'chip !min-h-8 !py-1 !text-xs'}
              >
                {winnerId === team.id && '✓ '}
                {team.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving || busy}
              className="btn-primary btn-sm"
            >
              {saving ? 'Saving…' : saved ? 'Update result' : 'Save result'}
            </button>
            {saved && (
              <button
                type="button"
                onClick={onDelete}
                className="btn-danger btn-icon !h-9 !w-9"
                title="Delete result"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>

        {error && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-brand-red">
            <AlertCircle size={12} /> {error}
          </p>
        )}
      </div>
    </form>
  )
}
