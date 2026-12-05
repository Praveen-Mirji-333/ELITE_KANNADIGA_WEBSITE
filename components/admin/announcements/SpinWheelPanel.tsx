'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Dices,
  Lock,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldX,
  Sparkles,
  X,
} from 'lucide-react'
import type { LeaguePairing, LeagueSeason, LeagueSeasonTeam } from '../../../lib/types'
import { randomIndex } from '../../../lib/league'
import { cancelPairing, lockPairing, updateLeagueSeason } from '../../../lib/league-service'
import { Wheel } from './Wheel'
import { LockPairingModal } from './LockPairingModal'

interface SpinWheelPanelProps {
  season: LeagueSeason
  teams: LeagueSeasonTeam[]
  pairings: LeaguePairing[]
  busy?: boolean
  onRefresh: () => Promise<void> | void
  notify: (text: string, type?: 'success' | 'error') => void
}

export function SpinWheelPanel({ season, teams, pairings, busy, onRefresh, notify }: SpinWheelPanelProps) {
  const [spinning, setSpinning] = useState(false)
  const [targetIndex, setTargetIndex] = useState<number | null>(null)
  const [revealedId, setRevealedId] = useState<string | null>(null)
  const [lockTarget, setLockTarget] = useState<LeaguePairing | null>(null)
  const [lockBusy, setLockBusy] = useState(false)
  const [roundBusy, setRoundBusy] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const pendingRef = useRef<string | null>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isFullscreen])

  const activeIds = useMemo(
    () => new Set(teams.filter((team) => team.status === 'active').map((team) => team.registration_id)),
    [teams]
  )

  const lastRound = Math.max(season.matches_per_team, ...pairings.map((pairing) => pairing.round_number), 1)
  const currentRound = Math.min(season.current_round, lastRound)

  const roundPairings = useMemo(
    () => pairings.filter((pairing) => pairing.round_number === currentRound),
    [pairings, currentRound]
  )

  const roundActive = useMemo(
    () => roundPairings.filter((pairing) => pairing.status !== 'cancelled'),
    [roundPairings]
  )

  const pool = useMemo(
    () =>
      roundPairings.filter(
        (pairing) =>
          pairing.status === 'scheduled' && activeIds.has(pairing.team_a_id) && activeIds.has(pairing.team_b_id)
      ),
    [roundPairings, activeIds]
  )

  const lockedCount = roundActive.filter(
    (pairing) => pairing.status === 'locked' || pairing.status === 'completed'
  ).length

  const revealed = revealedId
    ? roundPairings.find(
        (pairing) => pairing.id === revealedId && pairing.status === 'scheduled'
      ) || null
    : null

  const teamName = (id: string) => teams.find((team) => team.registration_id === id)?.team_name || 'Unknown Team'

  const segments = useMemo(
    () =>
      pool.map((pairing) => ({
        id: pairing.id,
        label: `${shortName(teamName(pairing.team_a_id))} vs ${shortName(teamName(pairing.team_b_id))}`,
      })),
    // teamName is derived from `teams`; the pairings already change with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pool, teams]
  )

  const spin = (excludeId?: string) => {
    if (spinning || pool.length === 0) return

    const candidates = excludeId ? pool.filter((pairing) => pairing.id !== excludeId) : pool
    if (candidates.length === 0) return

    const chosen = candidates[randomIndex(candidates.length)]
    const index = pool.findIndex((pairing) => pairing.id === chosen.id)
    if (index < 0) return

    pendingRef.current = chosen.id
    setRevealedId(null)
    setTargetIndex(index)
    setSpinning(true)
  }

  const handleSpinEnd = useCallback(() => {
    setSpinning(false)
    setRevealedId(pendingRef.current)
  }, [])

  const handleReSpin = () => {
    const previous = revealedId
    setRevealedId(null)
    setTargetIndex(null)
    window.setTimeout(() => spin(previous || undefined), 30)
  }

  const handleConfirmLock = async () => {
    if (!lockTarget) return
    setLockBusy(true)
    const result = await lockPairing(lockTarget.id)
    setLockBusy(false)

    if (!result.success) {
      notify(result.error || 'Could not lock the pairing.', 'error')
      return
    }

    notify(`Pairing locked: ${lockTarget.label || 'match'} — ${teamName(lockTarget.team_a_id)} vs ${teamName(lockTarget.team_b_id)}`)
    setLockTarget(null)
    setRevealedId(null)
    setTargetIndex(null)
    pendingRef.current = null
    await onRefresh()
  }

  const handleRemovePairing = async (pairing: LeaguePairing) => {
    if (!window.confirm('Remove this pairing from the wheel? The teams stay in the season and can be paired again later.')) {
      return
    }
    const result = await cancelPairing(pairing.id)
    if (!result.success) {
      notify(result.error || 'Could not remove the pairing.', 'error')
      return
    }
    notify('Pairing removed from the wheel.')
    setRevealedId(null)
    setTargetIndex(null)
    pendingRef.current = null
    await onRefresh()
  }

  const handleRoundChange = async (value: string) => {
    const round = parseInt(value, 10)
    if (!Number.isFinite(round) || round === currentRound) return
    setRoundBusy(true)
    const result = await updateLeagueSeason(season.id, { current_round: round })
    setRoundBusy(false)
    if (!result.success) {
      notify(result.error || 'Could not switch round.', 'error')
      return
    }
    setRevealedId(null)
    setTargetIndex(null)
    await onRefresh()
  }

  const handleNextRound = async () => {
    if (currentRound >= lastRound) return
    if (
      pool.length > 0 &&
      !window.confirm(
        `Round ${currentRound} still has ${pool.length} scheduled pairing(s). Advance to round ${currentRound + 1} anyway?`
      )
    ) {
      return
    }
    setRoundBusy(true)
    const result = await updateLeagueSeason(season.id, { current_round: currentRound + 1 })
    setRoundBusy(false)
    if (!result.success) {
      notify(result.error || 'Could not advance the round.', 'error')
      return
    }
    setRevealedId(null)
    setTargetIndex(null)
    await onRefresh()
  }

  const roundDone = pool.length === 0
  const seasonDone =
    pairings.length > 0 && pairings.every((pairing) => pairing.status === 'completed' || pairing.status === 'cancelled')

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="flex flex-col gap-3.5 border border-ink bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.08em] text-ink sm:text-base">
            <Dices size={18} className="text-brand-red" /> Spin Wheel
          </span>

          <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-muted sm:text-sm">
            Round
            <select
              value={currentRound}
              onChange={(event) => handleRoundChange(event.target.value)}
              disabled={roundBusy || busy}
              className="field !w-auto text-xs font-bold sm:text-sm"
            >
              {Array.from({ length: lastRound }, (_, index) => index + 1).map((round) => (
                <option key={round} value={round}>
                  {round} / {lastRound}
                </option>
              ))}
            </select>
          </label>

          <span className="badge badge-brand">
            <Lock size={11} /> {lockedCount}/{roundActive.length} locked
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-muted tabular-nums">
            {pool.length} pairings left
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="btn-secondary btn-sm"
            title="Open fullscreen wheel"
          >
            <Maximize2 size={15} /> Fullscreen wheel
          </button>

          <button
            type="button"
            onClick={handleNextRound}
            disabled={roundBusy || busy || currentRound >= lastRound}
            className="btn-secondary btn-sm"
          >
            Next round <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Main Wheel Grid */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="flex flex-col items-center justify-center border border-ink bg-paper p-5 sm:p-8">
          <div className="mb-2 flex w-full justify-end">
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="inline-flex items-center gap-1.5 border border-rule bg-surface px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-ink transition-colors hover:border-ink"
              title="Expand to Fullscreen"
            >
              <Maximize2 size={13} /> Fullscreen
            </button>
          </div>

          <Wheel
            segments={segments}
            targetIndex={
              spinning
                ? targetIndex
                : revealed
                  ? pool.findIndex((pairing) => pairing.id === revealed.id)
                  : null
            }
            spinning={spinning}
            onSpinEnd={handleSpinEnd}
          />

          <button
            type="button"
            onClick={() => spin()}
            disabled={spinning || busy || pool.length === 0}
            className="btn-primary btn-lg mt-6 w-full max-w-[340px]"
          >
            {spinning ? (
              <>
                <RefreshCw size={17} className="animate-spin" /> Spinning…
              </>
            ) : (
              <>
                <Sparkles size={17} /> {revealed ? 'Spin again' : 'Spin the wheel'}
              </>
            )}
          </button>

          {pool.length === 0 && (
            <p className="mt-4 max-w-sm text-center text-xs leading-5 text-muted">
              {seasonDone
                ? 'Every match has a result. Check the Results & Standings tab.'
                : roundDone && currentRound < lastRound
                  ? `Round ${currentRound} is complete. Start round ${currentRound + 1}.`
                  : roundDone
                    ? 'All rounds are complete. Enter the remaining results in Results & Standings.'
                    : roundPairings.length === 0
                      ? 'No pairings were generated for this round.'
                      : 'No eligible pairings left in this round.'}
            </p>
          )}
        </div>

        {/* Spin Result Column */}
        <div className="flex flex-col justify-between border border-ink bg-surface p-5 sm:p-6">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.12em] text-muted">
              Spin result
            </p>

            {!revealed && !spinning && (
              <div className="flex min-h-[260px] flex-col items-center justify-center border border-rule bg-paper p-6 text-center">
                <Dices size={42} className="mb-4 text-muted" />
                <p className="max-w-xs text-xs leading-relaxed text-muted sm:text-sm">
                  The schedule is already generated. The wheel only decides which pre-made pairing is revealed next —
                  it can never create a duplicate or a new opponent.
                </p>
              </div>
            )}

            {spinning && (
              <div className="flex min-h-[260px] flex-col items-center justify-center border border-ink bg-paper p-6 text-center">
                <RefreshCw size={28} className="mb-4 animate-spin text-brand-red" />
                <p className="font-sans text-lg font-bold uppercase tracking-wider text-brand-red">
                  Drawing a pairing…
                </p>
              </div>
            )}

            {revealed && !spinning && (
              <div className="space-y-5">
                <div className="hero-frame bg-paper p-5 text-center">
                  <p className="mb-3 font-mono text-xs font-bold tracking-widest text-cobalt">
                    {revealed.label}
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-right font-sans text-base font-bold uppercase text-brand-red sm:text-lg">
                      {teamName(revealed.team_a_id)}
                    </span>
                    <span className="shrink-0 border border-ink bg-ink px-2.5 py-1 font-display text-xs tracking-wider text-paper">
                      VS
                    </span>
                    <span className="min-w-0 flex-1 truncate text-left font-sans text-base font-bold uppercase text-ink sm:text-lg">
                      {teamName(revealed.team_b_id)}
                    </span>
                  </div>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted">
                    Round {revealed.round_number} · Match {revealed.match_number}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLockTarget(revealed)}
                    disabled={busy}
                    className="btn-primary w-full"
                  >
                    <CheckCircle2 size={16} /> Confirm &amp; Lock
                  </button>
                  <button
                    type="button"
                    onClick={handleReSpin}
                    disabled={busy || pool.length < 2}
                    className="btn-secondary w-full"
                  >
                    <RefreshCw size={14} /> Re-spin
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemovePairing(revealed)}
                    disabled={busy}
                    className="btn-danger w-full"
                  >
                    <ShieldX size={14} /> Team Absent — Remove Pairing
                  </button>
                </div>

                <p className="flex items-start gap-2 text-xs leading-4 text-muted">
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-cobalt" />
                  Removing a pairing keeps both teams in the season so they can be scheduled again.
                </p>
              </div>
            )}
          </div>

          {pool.length > 12 && (
            <p className="mt-4 border-t border-rule pt-3 text-xs leading-4 text-muted">
              {pool.length} pairings are in this round. The wheel is numbered — check the schedule list below for the full names.
            </p>
          )}
        </div>
      </div>

      {/* FULLSCREEN BIG SPIN WHEEL OVERLAY */}
      {isFullscreen && (
        <div className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-paper text-ink">
          {/* Top Bar */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ink bg-surface px-4 py-3.5 sm:px-8 sm:py-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper sm:h-12 sm:w-12">
                <Dices size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 bg-brand-red" aria-hidden="true" />
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-red">
                    {season.name} • LIVE DRAW ARENA
                  </p>
                </div>
                <h2 className="truncate font-sans text-lg font-bold uppercase tracking-tight text-ink sm:text-2xl">
                  Tournament Match Wheel
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="hidden items-center gap-3 border border-ink bg-paper px-4 py-2 text-xs lg:flex">
                <span className="font-bold uppercase text-muted">Round</span>
                <span className="font-mono text-sm font-bold text-brand-red tabular-nums">
                  {currentRound} / {lastRound}
                </span>
                <span className="text-rule">|</span>
                <span className="font-bold uppercase text-muted">Locked:</span>
                <span className="font-mono text-sm font-bold text-ink tabular-nums">
                  {lockedCount}/{roundActive.length}
                </span>
                <span className="text-rule">|</span>
                <span className="font-bold uppercase text-muted">Pool:</span>
                <span className="font-mono text-sm font-bold text-cobalt tabular-nums">{pool.length}</span>
              </div>

              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="btn-secondary btn-sm shrink-0"
                title="Exit fullscreen (or press ESC)"
              >
                <Minimize2 size={15} />
                <span className="hidden sm:inline">Exit fullscreen</span>
              </button>
            </div>
          </div>

          {/* Fullscreen Arena Layout */}
          <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col items-center justify-center gap-8 p-5 sm:p-8 lg:gap-14 lg:p-12 xl:flex-row">
            {/* Center Big Wheel */}
            <div className="flex w-full max-w-[700px] flex-col items-center justify-center">
              <div className="relative flex w-full justify-center p-2 sm:p-4">
                <Wheel
                  segments={segments}
                  targetIndex={
                    spinning
                      ? targetIndex
                      : revealed
                        ? pool.findIndex((pairing) => pairing.id === revealed.id)
                        : null
                  }
                  spinning={spinning}
                  onSpinEnd={handleSpinEnd}
                  isFullscreen={true}
                />
              </div>

              <button
                type="button"
                onClick={() => spin()}
                disabled={spinning || busy || pool.length === 0}
                className="btn-primary btn-lg mt-6 w-full max-w-[420px]"
              >
                {spinning ? (
                  <>
                    <RefreshCw size={20} className="animate-spin" /> Spinning arena wheel…
                  </>
                ) : (
                  <>
                    <Sparkles size={20} /> {revealed ? 'Spin again' : 'Spin the wheel'}
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs font-bold uppercase tracking-[0.12em] text-muted">
                Tip: Press ESC key anytime to exit fullscreen
              </p>
            </div>

            {/* Matchup Announcement Panel */}
            <div className="w-full max-w-[540px]">
              {!revealed && !spinning && (
                <div className="hero-frame bg-paper p-6 text-center sm:p-10">
                  <Dices size={40} className="mx-auto text-brand-red" />
                  <h3 className="mt-4 font-sans text-xl font-bold uppercase tracking-tight text-ink sm:text-2xl">
                    Round {currentRound} Draw Ready
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                    Click &quot;SPIN THE WHEEL&quot; to pick the next pre-scheduled tournament matchup live on stream.
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-rule pt-5 text-center">
                    <div className="border border-rule bg-surface p-3.5">
                      <span className="block text-xs font-bold uppercase text-muted">Pairings in Pool</span>
                      <span className="font-sans text-2xl font-bold text-brand-red tabular-nums">{pool.length}</span>
                    </div>
                    <div className="border border-rule bg-surface p-3.5">
                      <span className="block text-xs font-bold uppercase text-muted">Matches Locked</span>
                      <span className="font-sans text-2xl font-bold text-ink tabular-nums">{lockedCount}</span>
                    </div>
                  </div>
                </div>
              )}

              {spinning && (
                <div className="hero-frame bg-paper p-6 text-center sm:p-10">
                  <RefreshCw size={36} className="mx-auto animate-spin text-brand-red" />
                  <p className="mt-4 text-lg font-bold tracking-tight text-ink sm:text-xl">
                    Drawing pairing…
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Selecting a match from Round {currentRound} pool
                  </p>
                </div>
              )}

              {revealed && !spinning && (
                <div className="hero-frame space-y-6 bg-paper p-6 sm:p-8">
                  <div className="text-center">
                    <span className="badge badge-cobalt mb-3">
                      {revealed.label || `Round ${revealed.round_number} · Match ${revealed.match_number}`}
                    </span>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-red">
                      Official matchup drawn
                    </p>

                    <div className="my-5 space-y-3">
                      <div className="border border-ink bg-surface p-4">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                          Team A
                        </span>
                        <h4 className="truncate font-sans text-xl font-bold uppercase text-brand-red sm:text-3xl">
                          {teamName(revealed.team_a_id)}
                        </h4>
                      </div>

                      <div className="flex items-center justify-center">
                        <span className="border border-ink bg-ink px-5 py-1 font-display text-lg tracking-wider text-paper">
                          VS
                        </span>
                      </div>

                      <div className="border border-ink bg-surface p-4">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                          Team B
                        </span>
                        <h4 className="truncate font-sans text-xl font-bold uppercase text-ink sm:text-3xl">
                          {teamName(revealed.team_b_id)}
                        </h4>
                      </div>
                    </div>

                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                      Round {revealed.round_number} &bull; Match {revealed.match_number}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => setLockTarget(revealed)}
                      disabled={busy}
                      className="btn-primary btn-lg w-full"
                    >
                      <CheckCircle2 size={18} /> Confirm &amp; Lock Pairing
                    </button>
                    <button
                      type="button"
                      onClick={handleReSpin}
                      disabled={busy || pool.length < 2}
                      className="btn-secondary w-full"
                    >
                      <RefreshCw size={15} /> Re-spin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePairing(revealed)}
                      disabled={busy}
                      className="btn-danger w-full"
                    >
                      <ShieldX size={14} /> Team Absent — Remove Pairing
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <LockPairingModal
        isOpen={Boolean(lockTarget)}
        season={season}
        pairing={lockTarget}
        teamAName={lockTarget ? teamName(lockTarget.team_a_id) : ''}
        teamBName={lockTarget ? teamName(lockTarget.team_b_id) : ''}
        busy={lockBusy}
        onCancel={() => setLockTarget(null)}
        onConfirm={handleConfirmLock}
      />
    </div>
  )
}

function shortName(value: string): string {
  const trimmed = value.trim()
  return trimmed.length > 14 ? `${trimmed.slice(0, 13)}…` : trimmed
}
