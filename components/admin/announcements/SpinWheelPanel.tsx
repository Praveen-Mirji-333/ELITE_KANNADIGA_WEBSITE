'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Dices,
  Flame,
  Lock,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldX,
  Sparkles,
} from 'lucide-react'
import type { LeagueMatchResult, LeaguePairing, LeagueSeason, LeagueSeasonTeam } from '../../../lib/types'
import { randomIndex } from '../../../lib/league'
import { cancelPairing, lockPairing, saveMatchResult, updateLeagueSeason } from '../../../lib/league-service'
import { Wheel } from './Wheel'
import { LockPairingModal } from './LockPairingModal'

interface SpinWheelPanelProps {
  season: LeagueSeason
  teams: LeagueSeasonTeam[]
  pairings: LeaguePairing[]
  results?: LeagueMatchResult[]
  busy?: boolean
  onRefresh: () => Promise<void> | void
  notify: (text: string, type?: 'success' | 'error') => void
}

export function SpinWheelPanel({
  season,
  teams,
  pairings,
  results = [],
  busy,
  onRefresh,
  notify,
}: SpinWheelPanelProps) {
  const [spinning, setSpinning] = useState(false)
  const [targetIndex, setTargetIndex] = useState<number | null>(null)
  const [revealedId, setRevealedId] = useState<string | null>(null)
  const [lockTarget, setLockTarget] = useState<LeaguePairing | null>(null)
  const [lockBusy, setLockBusy] = useState(false)
  const [roundBusy, setRoundBusy] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Inline quick-result state right beside the wheel
  const [activeResultPairingId, setActiveResultPairingId] = useState<string | null>(null)
  const [resLostA, setResLostA] = useState('')
  const [resLostB, setResLostB] = useState('')
  const [resScoreA, setResScoreA] = useState('')
  const [resScoreB, setResScoreB] = useState('')
  const [resManualWinner, setResManualWinner] = useState('')
  const [resSaving, setResSaving] = useState(false)
  const [resError, setResError] = useState('')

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

  const resultsByPairing = useMemo(
    () => new Map(results.map((r) => [r.pairing_id, r])),
    [results]
  )

  // Locked pairings in this round waiting for match results
  const pendingResultPairings = useMemo(
    () =>
      roundPairings.filter(
        (pairing) => pairing.status === 'locked' && !resultsByPairing.has(pairing.id)
      ),
    [roundPairings, resultsByPairing]
  )

  // Active pairing displayed in the inline quick-result panel beside the wheel
  const activeResultPairing = useMemo(() => {
    if (activeResultPairingId) {
      const found = pendingResultPairings.find((p) => p.id === activeResultPairingId)
      if (found) return found
    }
    return pendingResultPairings[0] || null
  }, [activeResultPairingId, pendingResultPairings])

  // Clear inline form inputs whenever the selected pairing switches
  useEffect(() => {
    setResLostA('')
    setResLostB('')
    setResScoreA('')
    setResScoreB('')
    setResManualWinner('')
    setResError('')
  }, [activeResultPairing?.id])

  const parsedLostA = parseInt(resLostA, 10)
  const parsedLostB = parseInt(resLostB, 10)
  const parsedScoreA = parseInt(resScoreA, 10)
  const parsedScoreB = parseInt(resScoreB, 10)
  const hasLostA = Number.isFinite(parsedLostA)
  const hasLostB = Number.isFinite(parsedLostB)
  const hasScoreA = Number.isFinite(parsedScoreA)
  const hasScoreB = Number.isFinite(parsedScoreB)

  let autoWinnerId = ''
  if (activeResultPairing) {
    if (hasScoreA && hasScoreB && parsedScoreA !== parsedScoreB) {
      autoWinnerId =
        parsedScoreA > parsedScoreB ? activeResultPairing.team_a_id : activeResultPairing.team_b_id
    } else if (hasLostA && hasLostB && parsedLostA !== parsedLostB) {
      autoWinnerId =
        parsedLostA < parsedLostB ? activeResultPairing.team_a_id : activeResultPairing.team_b_id
    }
  }
  const resWinnerId = resManualWinner || autoWinnerId

  const roundProgressPct =
    roundActive.length > 0 ? Math.round((lockedCount / roundActive.length) * 100) : 0

  const revealed = revealedId
    ? roundPairings.find((pairing) => pairing.id === revealedId && pairing.status === 'scheduled') || null
    : null

  const teamName = (id: string) => teams.find((team) => team.registration_id === id)?.team_name || 'Unknown Team'

  const segments = useMemo(
    () =>
      pool.map((pairing) => ({
        id: pairing.id,
        label: `${shortName(teamName(pairing.team_a_id))} vs ${shortName(teamName(pairing.team_b_id))}`,
      })),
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

    const lockedId = lockTarget.id
    notify(
      `Pairing locked: ${lockTarget.label || 'match'} — ${teamName(lockTarget.team_a_id)} vs ${teamName(
        lockTarget.team_b_id
      )}`
    )
    setActiveResultPairingId(lockedId)
    setLockTarget(null)
    setRevealedId(null)
    setTargetIndex(null)
    pendingRef.current = null
    await onRefresh()
  }

  const handleQuickSaveResult = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!activeResultPairing) return
    setResError('')

    if ((hasScoreA && parsedScoreA < 0) || (hasScoreB && parsedScoreB < 0)) {
      setResError('Scores cannot be negative.')
      return
    }
    if ((hasLostA && parsedLostA < 0) || (hasLostB && parsedLostB < 0)) {
      setResError('Rounds lost cannot be negative.')
      return
    }
    if (!resWinnerId) {
      setResError('Select the winning team (or enter unequal scores / rounds lost).')
      return
    }

    const winPts = season.win_points || 3
    const finalScoreA = hasScoreA
      ? parsedScoreA
      : resWinnerId === activeResultPairing.team_a_id
        ? winPts
        : 0
    const finalScoreB = hasScoreB
      ? parsedScoreB
      : resWinnerId === activeResultPairing.team_b_id
        ? winPts
        : 0
    const finalLostA = hasLostA ? parsedLostA : 0
    const finalLostB = hasLostB ? parsedLostB : 0

    setResSaving(true)
    const res = await saveMatchResult({
      pairingId: activeResultPairing.id,
      seasonId: season.id,
      teamAScore: finalScoreA,
      teamBScore: finalScoreB,
      teamARoundsLost: finalLostA,
      teamBRoundsLost: finalLostB,
      winnerId: resWinnerId,
    })
    setResSaving(false)

    if (!res.success) {
      setResError(res.error || 'Could not save result.')
      notify(res.error || 'Could not save result.', 'error')
      return
    }

    const winnerName = teamName(resWinnerId)
    notify(
      `Result saved (${activeResultPairing.label || 'match'}): Winner ${winnerName}! Editable anytime in Results & Standings.`
    )
    setActiveResultPairingId(null)
    await onRefresh()
  }

  const handleRemovePairing = async (pairing: LeaguePairing) => {
    if (
      !window.confirm(
        'Remove this pairing from the wheel? The teams stay in the season and can be paired again later.'
      )
    ) {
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
        `Round ${currentRound} still has ${pool.length} scheduled pairing(s). Advance to round ${
          currentRound + 1
        } anyway?`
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
    pairings.length > 0 &&
    pairings.every((pairing) => pairing.status === 'completed' || pairing.status === 'cancelled')

  return (
    <div className="space-y-5">
      {/* Bold Obsidian Control Toolbar */}
      <div className="relative overflow-hidden border-2 border-ink bg-[#0B0B10] text-white shadow-[4px_4px_0_0_#000000]">
        <div className="h-1 w-full bg-gradient-to-r from-[#ED1C24] via-[#F5C518] to-[#2563EB]" />
        <div className="flex flex-col gap-3.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black">
                <Dices size={18} />
              </span>
              <span className="text-sm font-extrabold uppercase tracking-[0.1em] text-white sm:text-base">
                Spin Wheel Arena
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-zinc-300">
              Round
              <select
                value={currentRound}
                onChange={(event) => handleRoundChange(event.target.value)}
                disabled={roundBusy || busy}
                className="border border-[#F5C518]/60 bg-zinc-900 px-3 py-1.5 text-xs font-extrabold text-[#F5C518] outline-none focus:border-[#F5C518]"
              >
                {Array.from({ length: lastRound }, (_, index) => index + 1).map((round) => (
                  <option key={round} value={round}>
                    {round} / {lastRound}
                  </option>
                ))}
              </select>
            </label>

            <span className="inline-flex items-center gap-1.5 bg-[#ED1C24] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
              <Lock size={11} /> {lockedCount}/{roundActive.length} Locked
            </span>

            <span className="border border-[#3B82F6]/50 bg-[#2563EB]/20 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#93C5FD] tabular-nums">
              {pool.length} left
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="inline-flex items-center gap-1.5 border border-[#F5C518] bg-[#F5C518]/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#F5C518] transition-colors hover:bg-[#F5C518] hover:text-black"
              title="Open fullscreen wheel"
            >
              <Maximize2 size={14} /> Fullscreen
            </button>

            <button
              type="button"
              onClick={handleNextRound}
              disabled={roundBusy || busy || currentRound >= lastRound}
              className="inline-flex items-center gap-1.5 bg-white px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-black transition-colors hover:bg-[#F5C518] disabled:opacity-40"
            >
              Next round <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Mini Round Lock Progress Bar */}
        <div className="h-1.5 w-full bg-zinc-800">
          <div
            className="h-full bg-gradient-to-r from-[#ED1C24] via-[#F5C518] to-[#22C55E] transition-all duration-500"
            style={{ width: `${roundProgressPct}%` }}
          />
        </div>
      </div>

      {/* Main Dark Arena Wheel Grid */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Left: Dark Broadcast Wheel Stage */}
        <div className="relative flex flex-col items-center justify-center overflow-hidden border-2 border-ink bg-[#0D0E14] p-6 shadow-[4px_4px_0_0_#000000] sm:p-8">
          {/* Ambient Glows */}
          <div
            className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 opacity-20 blur-3xl"
            style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 opacity-20 blur-3xl"
            style={{ background: 'radial-gradient(circle, #F5C518 0%, transparent 70%)' }}
          />

          <div className="relative z-10 mb-3 flex w-full items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#F5C518]">
              <Flame size={12} /> Round {currentRound} Live Draw
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="inline-flex items-center gap-1.5 border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white transition-colors hover:border-[#F5C518] hover:text-[#F5C518]"
              title="Expand to Fullscreen"
            >
              <Maximize2 size={12} /> Fullscreen
            </button>
          </div>

          <div className="relative z-10 w-full">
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
          </div>

          <button
            type="button"
            onClick={() => spin()}
            disabled={spinning || busy || pool.length === 0}
            className="relative z-10 mt-6 inline-flex w-full max-w-[340px] items-center justify-center gap-2 bg-gradient-to-r from-[#ED1C24] via-[#DC2626] to-[#B91C1C] px-6 py-4 text-sm font-extrabold uppercase tracking-[0.12em] text-white shadow-[0_6px_22px_rgba(237,28,36,0.45)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            {spinning ? (
              <>
                <RefreshCw size={18} className="animate-spin text-[#F5C518]" /> Spinning…
              </>
            ) : (
              <>
                <Sparkles size={18} className="text-[#F5C518]" /> {revealed ? 'Spin Again' : 'Spin the Wheel'}
              </>
            )}
          </button>

          {pool.length === 0 && (
            <p className="relative z-10 mt-4 max-w-sm text-center text-xs leading-5 text-zinc-300">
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

        {/* Right: Broadcast Spin Result Card */}
        <div className="flex flex-col justify-between overflow-hidden border-2 border-ink bg-white shadow-[4px_4px_0_0_#000000]">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-5 py-3.5 text-white">
            <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em]">
              <Sparkles size={14} className="text-[#F5C518]" /> Spin Result
            </span>
            <span className="bg-black/25 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
              Round {currentRound}
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-center p-5 sm:p-6">
            {!revealed && !spinning && activeResultPairing && (
              <form onSubmit={handleQuickSaveResult} className="space-y-4">
                {/* Queue selector when multiple locked matches are awaiting results */}
                {pendingResultPairings.length > 1 && (
                  <div className="space-y-1.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">
                      Awaiting Results ({pendingResultPairings.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {pendingResultPairings.map((p) => {
                        const selected = p.id === activeResultPairing.id
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setActiveResultPairingId(p.id)}
                            className={`px-2 py-1 font-mono text-[10px] font-extrabold uppercase transition-colors ${
                              selected
                                ? 'bg-[#0B0B10] text-[#F5C518]'
                                : 'border border-zinc-300 bg-surface text-ink hover:border-ink'
                            }`}
                          >
                            {p.label || `M${p.match_number}`}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Locked Match Header Card */}
                <div className="overflow-hidden border-2 border-ink bg-[#0B0B10] text-white shadow-[4px_4px_0_0_#16A34A]">
                  <div className="flex items-center justify-between bg-gradient-to-r from-[#16A34A] to-[#15803D] px-4 py-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest">
                      <Lock size={11} /> Match Locked — Update Result
                    </span>
                    <span className="bg-black/25 px-2 py-0.5 font-mono text-[10px] font-extrabold">
                      {activeResultPairing.label || `R${activeResultPairing.round_number}-M${activeResultPairing.match_number}`}
                    </span>
                  </div>

                  <div className="space-y-3 p-4">
                    {/* Clickable Winner Selection Team Cards */}
                    <div className="space-y-2">
                      <span className="block text-[10px] font-extrabold uppercase tracking-widest text-[#F5C518]">
                        1. Select Winning Team
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: activeResultPairing.team_a_id, label: 'Team A', color: 'border-[#ED1C24] bg-[#ED1C24]/15' },
                          { id: activeResultPairing.team_b_id, label: 'Team B', color: 'border-[#3B82F6] bg-[#2563EB]/15' },
                        ].map((side) => {
                          const isWin = resWinnerId === side.id
                          return (
                            <button
                              key={side.id}
                              type="button"
                              onClick={() => {
                                setResManualWinner(side.id)
                                setResError('')
                              }}
                              className={`flex flex-col items-start gap-1 border-2 p-3 text-left transition-all ${
                                isWin
                                  ? 'border-[#22C55E] bg-[#16A34A]/30 shadow-[0_0_0_1px_#22C55E]'
                                  : `${side.color} opacity-80 hover:opacity-100`
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-300">
                                  {side.label}
                                </span>
                                {isWin && (
                                  <span className="inline-flex items-center gap-0.5 bg-[#22C55E] px-1.5 py-0.5 text-[8px] font-extrabold uppercase text-black">
                                    WIN
                                  </span>
                                )}
                              </div>
                              <span className="w-full truncate font-sans text-xs font-extrabold uppercase text-white sm:text-sm">
                                {teamName(side.id)}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Optional Rounds Lost & Points Inputs */}
                    <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-3">
                      <div>
                        <span className="mb-1.5 block text-[9px] font-extrabold uppercase tracking-wider text-[#F87171]">
                          Rounds Lost (Tie-Break)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={resLostA}
                            onChange={(e) => {
                              setResLostA(e.target.value)
                              setResError('')
                            }}
                            placeholder="0"
                            aria-label="Team A rounds lost"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-[#F87171] outline-none focus:border-[#F87171]"
                          />
                          <span className="text-xs font-bold text-zinc-500">–</span>
                          <input
                            type="number"
                            min={0}
                            value={resLostB}
                            onChange={(e) => {
                              setResLostB(e.target.value)
                              setResError('')
                            }}
                            placeholder="0"
                            aria-label="Team B rounds lost"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-[#F87171] outline-none focus:border-[#F87171]"
                          />
                        </div>
                      </div>

                      <div>
                        <span className="mb-1.5 block text-[9px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                          Score / Pts (Optional)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={resScoreA}
                            onChange={(e) => {
                              setResScoreA(e.target.value)
                              setResError('')
                            }}
                            placeholder={resWinnerId === activeResultPairing.team_a_id ? String(season.win_points || 3) : '0'}
                            aria-label="Team A score"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-white outline-none focus:border-[#F5C518]"
                          />
                          <span className="text-xs font-bold text-zinc-500">–</span>
                          <input
                            type="number"
                            min={0}
                            value={resScoreB}
                            onChange={(e) => {
                              setResScoreB(e.target.value)
                              setResError('')
                            }}
                            placeholder={resWinnerId === activeResultPairing.team_b_id ? String(season.win_points || 3) : '0'}
                            aria-label="Team B score"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-white outline-none focus:border-[#F5C518]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {resError && (
                  <p className="flex items-center gap-1.5 border border-[#DC2626] bg-red-50 px-3 py-2 text-xs font-bold text-[#B91C1C]">
                    <AlertCircle size={13} className="shrink-0" /> {resError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={resSaving || busy || !resWinnerId}
                  className="inline-flex w-full items-center justify-center gap-2 bg-gradient-to-r from-[#16A34A] to-[#15803D] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <CheckCircle2 size={16} />
                  {resSaving ? 'Saving Result…' : 'Save Match Result'}
                </button>

                <p className="text-center text-[11px] font-medium text-muted">
                  Saved results also appear in <strong>Results &amp; Standings</strong> so you can edit them anytime.
                </p>
              </form>
            )}

            {!revealed && !spinning && !activeResultPairing && (
              <div className="flex min-h-[280px] flex-col items-center justify-center border-2 border-dashed border-zinc-300 bg-surface p-6 text-center">
                <div className="grid h-16 w-16 place-items-center bg-gradient-to-br from-[#0B0B10] to-[#27272A] text-[#F5C518] shadow-md">
                  <Dices size={32} />
                </div>
                <h4 className="mt-4 text-sm font-extrabold uppercase tracking-wider text-ink">
                  Ready to Reveal Matchup
                </h4>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
                  The schedule is pre-generated. The wheel only decides which pairing is revealed next — duplicate
                  opponents are impossible.
                </p>
                <div className="mt-5 grid w-full max-w-xs grid-cols-2 gap-2.5 text-center">
                  <div className="border-2 border-[#2563EB]/30 bg-[#EFF6FF] p-3">
                    <span className="block text-[9px] font-extrabold uppercase tracking-widest text-[#1D4ED8]">
                      In Pool
                    </span>
                    <span className="mt-0.5 block font-mono text-2xl font-extrabold text-[#1E40AF]">
                      {pool.length}
                    </span>
                  </div>
                  <div className="border-2 border-[#16A34A]/30 bg-[#F0FDF4] p-3">
                    <span className="block text-[9px] font-extrabold uppercase tracking-widest text-[#15803D]">
                      Locked
                    </span>
                    <span className="mt-0.5 block font-mono text-2xl font-extrabold text-[#166534]">
                      {lockedCount}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {spinning && (
              <div className="flex min-h-[280px] flex-col items-center justify-center border-2 border-[#ED1C24] bg-[#0B0B10] p-6 text-center text-white">
                <div className="grid h-16 w-16 place-items-center border-2 border-[#F5C518] bg-[#ED1C24]/20">
                  <RefreshCw size={30} className="animate-spin text-[#F5C518]" />
                </div>
                <p className="mt-4 font-sans text-lg font-extrabold uppercase tracking-[0.12em] text-[#F5C518]">
                  Drawing Pairing…
                </p>
                <p className="mt-1 text-xs text-zinc-400">Selecting from Round {currentRound} pool</p>
              </div>
            )}

            {revealed && !spinning && (
              <div className="space-y-4">
                <div className="overflow-hidden border-2 border-ink bg-[#0B0B10] text-center text-white shadow-[4px_4px_0_0_#ED1C24]">
                  <div className="bg-gradient-to-r from-[#ED1C24] via-[#F5C518] to-[#2563EB] py-1" />
                  <div className="space-y-3 p-5">
                    <span className="inline-block bg-[#F5C518] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-black">
                      {revealed.label || `R${revealed.round_number}-M${revealed.match_number}`}
                    </span>

                    <div className="space-y-2">
                      <div className="border border-[#ED1C24]/60 bg-[#ED1C24]/15 px-3 py-2.5">
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-red-300">
                          Team A
                        </span>
                        <span className="block truncate font-sans text-lg font-extrabold uppercase text-white">
                          {teamName(revealed.team_a_id)}
                        </span>
                      </div>

                      <div className="flex items-center justify-center">
                        <span className="bg-gradient-to-r from-[#F5C518] to-[#EAB308] px-4 py-0.5 font-display text-sm tracking-[0.2em] text-black">
                          VS
                        </span>
                      </div>

                      <div className="border border-[#3B82F6]/60 bg-[#2563EB]/15 px-3 py-2.5">
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-blue-300">
                          Team B
                        </span>
                        <span className="block truncate font-sans text-lg font-extrabold uppercase text-white">
                          {teamName(revealed.team_b_id)}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                      Round {revealed.round_number} · Match {revealed.match_number}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setLockTarget(revealed)}
                    disabled={busy}
                    className="inline-flex w-full items-center justify-center gap-2 bg-[#16A34A] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-[#15803D] disabled:opacity-45"
                  >
                    <CheckCircle2 size={16} /> Confirm &amp; Lock Match
                  </button>
                  <button
                    type="button"
                    onClick={handleReSpin}
                    disabled={busy || pool.length < 2}
                    className="inline-flex w-full items-center justify-center gap-2 border-2 border-ink bg-white px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-ink transition-colors hover:bg-[#0B0B10] hover:text-[#F5C518] disabled:opacity-45"
                  >
                    <RefreshCw size={14} /> Re-spin Wheel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemovePairing(revealed)}
                    disabled={busy}
                    className="inline-flex w-full items-center justify-center gap-2 border border-[#DC2626] bg-red-50 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#B91C1C] transition-colors hover:bg-[#DC2626] hover:text-white disabled:opacity-45"
                  >
                    <ShieldX size={14} /> Team Absent — Remove Pairing
                  </button>
                </div>

                <p className="flex items-start gap-2 text-[11px] leading-4 text-muted">
                  <AlertCircle size={13} className="mt-0.5 shrink-0 text-[#2563EB]" />
                  Removing a pairing keeps both teams in the season so they can be scheduled again.
                </p>
              </div>
            )}
          </div>

          {pool.length > 12 && (
            <div className="border-t border-rule bg-surface px-5 py-3 text-[11px] font-medium text-muted">
              {pool.length} pairings in this round — segments are numbered; check the schedule list below for names.
            </div>
          )}
        </div>
      </div>

      {/* FULLSCREEN DARK BROADCAST LIVE DRAW ARENA */}
      {isFullscreen && (
        <div className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-[#0B0B10] text-white">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#ED1C24] via-[#F5C518] to-[#2563EB]" />
          {/* Top Bar */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/15 bg-black/50 px-4 py-3.5 sm:px-8 sm:py-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black">
                <Dices size={22} />
              </div>
              <div>
                <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#F5C518]">
                  <span className="h-2 w-2 animate-pulse bg-[#ED1C24]" aria-hidden="true" />
                  {season.name} • LIVE DRAW ARENA
                </p>
                <h2 className="truncate font-sans text-lg font-extrabold uppercase tracking-tight text-white sm:text-2xl">
                  Tournament Match Wheel
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-4 border border-white/20 bg-white/5 px-4 py-2 text-xs lg:flex">
                <span className="font-bold uppercase text-zinc-400">
                  Round <strong className="ml-1 font-mono text-[#F5C518]">{currentRound}/{lastRound}</strong>
                </span>
                <span className="text-zinc-600">|</span>
                <span className="font-bold uppercase text-zinc-400">
                  Locked <strong className="ml-1 font-mono text-[#4ADE80]">{lockedCount}/{roundActive.length}</strong>
                </span>
                <span className="text-zinc-600">|</span>
                <span className="font-bold uppercase text-zinc-400">
                  Pool <strong className="ml-1 font-mono text-[#60A5FA]">{pool.length}</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex items-center gap-1.5 border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#ED1C24] hover:border-[#ED1C24]"
                title="Exit fullscreen (or press ESC)"
              >
                <Minimize2 size={15} />
                <span className="hidden sm:inline">Exit Fullscreen</span>
              </button>
            </div>
          </div>

          {/* Fullscreen Arena Layout */}
          <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col items-center justify-center gap-8 p-5 sm:p-8 lg:gap-14 lg:p-12 xl:flex-row">
            <div className="flex w-full max-w-[680px] flex-col items-center justify-center">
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

              <button
                type="button"
                onClick={() => spin()}
                disabled={spinning || busy || pool.length === 0}
                className="mt-6 inline-flex w-full max-w-[420px] items-center justify-center gap-2 bg-gradient-to-r from-[#ED1C24] via-[#DC2626] to-[#B91C1C] px-6 py-4 text-base font-extrabold uppercase tracking-[0.14em] text-white shadow-[0_8px_28px_rgba(237,28,36,0.5)] transition-all hover:brightness-110 disabled:opacity-45"
              >
                {spinning ? (
                  <>
                    <RefreshCw size={20} className="animate-spin text-[#F5C518]" /> Spinning Arena Wheel…
                  </>
                ) : (
                  <>
                    <Sparkles size={20} className="text-[#F5C518]" /> {revealed ? 'Spin Again' : 'Spin the Wheel'}
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                Press ESC anytime to exit fullscreen
              </p>
            </div>

            <div className="w-full max-w-[520px]">
              {!revealed && !spinning && activeResultPairing && (
              <form onSubmit={handleQuickSaveResult} className="space-y-4">
                {/* Queue selector when multiple locked matches are awaiting results */}
                {pendingResultPairings.length > 1 && (
                  <div className="space-y-1.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-widest text-zinc-400">
                      Awaiting Results ({pendingResultPairings.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {pendingResultPairings.map((p) => {
                        const selected = p.id === activeResultPairing.id
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setActiveResultPairingId(p.id)}
                            className={`px-2 py-1 font-mono text-[10px] font-extrabold uppercase transition-colors ${
                              selected
                                ? 'bg-[#F5C518] text-black'
                                : 'border border-white/25 bg-white/10 text-zinc-200 hover:border-[#F5C518]'
                            }`}
                          >
                            {p.label || `M${p.match_number}`}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Locked Match Header Card */}
                <div className="overflow-hidden border-2 border-ink bg-[#0B0B10] text-white shadow-[4px_4px_0_0_#16A34A]">
                  <div className="flex items-center justify-between bg-gradient-to-r from-[#16A34A] to-[#15803D] px-4 py-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest">
                      <Lock size={11} /> Match Locked — Update Result
                    </span>
                    <span className="bg-black/25 px-2 py-0.5 font-mono text-[10px] font-extrabold">
                      {activeResultPairing.label || `R${activeResultPairing.round_number}-M${activeResultPairing.match_number}`}
                    </span>
                  </div>

                  <div className="space-y-3 p-4">
                    {/* Clickable Winner Selection Team Cards */}
                    <div className="space-y-2">
                      <span className="block text-[10px] font-extrabold uppercase tracking-widest text-[#F5C518]">
                        1. Select Winning Team
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: activeResultPairing.team_a_id, label: 'Team A', color: 'border-[#ED1C24] bg-[#ED1C24]/15' },
                          { id: activeResultPairing.team_b_id, label: 'Team B', color: 'border-[#3B82F6] bg-[#2563EB]/15' },
                        ].map((side) => {
                          const isWin = resWinnerId === side.id
                          return (
                            <button
                              key={side.id}
                              type="button"
                              onClick={() => {
                                setResManualWinner(side.id)
                                setResError('')
                              }}
                              className={`flex flex-col items-start gap-1 border-2 p-3 text-left transition-all ${
                                isWin
                                  ? 'border-[#22C55E] bg-[#16A34A]/30 shadow-[0_0_0_1px_#22C55E]'
                                  : `${side.color} opacity-80 hover:opacity-100`
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-300">
                                  {side.label}
                                </span>
                                {isWin && (
                                  <span className="inline-flex items-center gap-0.5 bg-[#22C55E] px-1.5 py-0.5 text-[8px] font-extrabold uppercase text-black">
                                    WIN
                                  </span>
                                )}
                              </div>
                              <span className="w-full truncate font-sans text-xs font-extrabold uppercase text-white sm:text-sm">
                                {teamName(side.id)}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Optional Rounds Lost & Points Inputs */}
                    <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-3">
                      <div>
                        <span className="mb-1.5 block text-[9px] font-extrabold uppercase tracking-wider text-[#F87171]">
                          Rounds Lost (Tie-Break)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={resLostA}
                            onChange={(e) => {
                              setResLostA(e.target.value)
                              setResError('')
                            }}
                            placeholder="0"
                            aria-label="Team A rounds lost"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-[#F87171] outline-none focus:border-[#F87171]"
                          />
                          <span className="text-xs font-bold text-zinc-500">–</span>
                          <input
                            type="number"
                            min={0}
                            value={resLostB}
                            onChange={(e) => {
                              setResLostB(e.target.value)
                              setResError('')
                            }}
                            placeholder="0"
                            aria-label="Team B rounds lost"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-[#F87171] outline-none focus:border-[#F87171]"
                          />
                        </div>
                      </div>

                      <div>
                        <span className="mb-1.5 block text-[9px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                          Score / Pts (Optional)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={resScoreA}
                            onChange={(e) => {
                              setResScoreA(e.target.value)
                              setResError('')
                            }}
                            placeholder={resWinnerId === activeResultPairing.team_a_id ? String(season.win_points || 3) : '0'}
                            aria-label="Team A score"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-white outline-none focus:border-[#F5C518]"
                          />
                          <span className="text-xs font-bold text-zinc-500">–</span>
                          <input
                            type="number"
                            min={0}
                            value={resScoreB}
                            onChange={(e) => {
                              setResScoreB(e.target.value)
                              setResError('')
                            }}
                            placeholder={resWinnerId === activeResultPairing.team_b_id ? String(season.win_points || 3) : '0'}
                            aria-label="Team B score"
                            className="w-full border border-white/25 bg-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-extrabold text-white outline-none focus:border-[#F5C518]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {resError && (
                  <p className="flex items-center gap-1.5 border border-[#DC2626] bg-red-50 px-3 py-2 text-xs font-bold text-[#B91C1C]">
                    <AlertCircle size={13} className="shrink-0" /> {resError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={resSaving || busy || !resWinnerId}
                  className="inline-flex w-full items-center justify-center gap-2 bg-gradient-to-r from-[#16A34A] to-[#15803D] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <CheckCircle2 size={16} />
                  {resSaving ? 'Saving Result…' : 'Save Match Result'}
                </button>

                <p className="text-center text-[11px] font-medium text-zinc-400">
                  Saved results also appear in <strong className="text-white">Results &amp; Standings</strong> so you can edit them anytime.
                </p>
              </form>
            )}

            {!revealed && !spinning && !activeResultPairing && (
                <div className="border-2 border-[#F5C518]/50 bg-white/5 p-8 text-center">
                  <Dices size={44} className="mx-auto text-[#F5C518]" />
                  <h3 className="mt-4 font-sans text-2xl font-extrabold uppercase tracking-tight text-white">
                    Round {currentRound} Draw Ready
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-300">
                    Click &ldquo;Spin the Wheel&rdquo; to reveal the next pre-scheduled matchup live on stream.
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-4">
                    <div className="border border-[#3B82F6]/50 bg-[#2563EB]/15 p-4">
                      <span className="block text-xs font-bold uppercase text-blue-300">In Pool</span>
                      <span className="font-mono text-3xl font-extrabold text-white tabular-nums">{pool.length}</span>
                    </div>
                    <div className="border border-[#22C55E]/50 bg-[#16A34A]/15 p-4">
                      <span className="block text-xs font-bold uppercase text-green-300">Locked</span>
                      <span className="font-mono text-3xl font-extrabold text-white tabular-nums">{lockedCount}</span>
                    </div>
                  </div>
                </div>
              )}

              {spinning && (
                <div className="border-2 border-[#ED1C24] bg-black/60 p-10 text-center">
                  <RefreshCw size={40} className="mx-auto animate-spin text-[#F5C518]" />
                  <p className="mt-4 text-xl font-extrabold uppercase tracking-wider text-[#F5C518]">
                    Drawing Matchup…
                  </p>
                  <p className="mt-1 text-sm text-zinc-400">Selecting from Round {currentRound} pool</p>
                </div>
              )}

              {revealed && !spinning && (
                <div className="space-y-6 border-2 border-[#F5C518] bg-zinc-950 p-7 shadow-[0_0_32px_rgba(245,197,24,0.2)]">
                  <div className="text-center">
                    <span className="inline-block bg-[#F5C518] px-3 py-1 font-mono text-xs font-extrabold uppercase tracking-widest text-black">
                      {revealed.label || `Round ${revealed.round_number} · Match ${revealed.match_number}`}
                    </span>
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-[#ED1C24]">
                      Official Matchup Drawn
                    </p>

                    <div className="my-5 space-y-3">
                      <div className="border-2 border-[#ED1C24] bg-[#ED1C24]/15 p-4">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-red-300">
                          Team A
                        </span>
                        <h4 className="truncate font-sans text-2xl font-extrabold uppercase text-white sm:text-3xl">
                          {teamName(revealed.team_a_id)}
                        </h4>
                      </div>
                      <span className="inline-block bg-gradient-to-r from-[#F5C518] to-[#EAB308] px-5 py-1 font-display text-lg tracking-[0.2em] text-black">
                        VS
                      </span>
                      <div className="border-2 border-[#2563EB] bg-[#2563EB]/15 p-4">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-blue-300">
                          Team B
                        </span>
                        <h4 className="truncate font-sans text-2xl font-extrabold uppercase text-white sm:text-3xl">
                          {teamName(revealed.team_b_id)}
                        </h4>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => setLockTarget(revealed)}
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 bg-[#16A34A] px-5 py-3.5 text-sm font-extrabold uppercase tracking-wider text-white hover:bg-[#15803D]"
                    >
                      <CheckCircle2 size={18} /> Confirm &amp; Lock Pairing
                    </button>
                    <button
                      type="button"
                      onClick={handleReSpin}
                      disabled={busy || pool.length < 2}
                      className="inline-flex w-full items-center justify-center gap-2 border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold uppercase tracking-wider text-white hover:bg-white hover:text-black"
                    >
                      <RefreshCw size={15} /> Re-spin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePairing(revealed)}
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 border border-[#ED1C24] bg-[#ED1C24]/20 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-red-200 hover:bg-[#ED1C24] hover:text-white"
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
