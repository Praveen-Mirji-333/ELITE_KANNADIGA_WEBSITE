'use client'

import { useState, useMemo, useEffect } from 'react'
import {
  Trophy,
  Crown,
  Calendar,
  Gamepad2,
  Users,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  Edit2,
  X,
  Check,
  RotateCcw,
  Shield,
  Ban,
} from 'lucide-react'
import {
  fetchTournamentEliminations,
  type TournamentEliminationRecord,
} from '../../../lib/supabase'
import type {
  PlayoffBracketData,
  PlayoffMatchId,
  PlayoffMatchState,
  PlayoffParticipant,
} from '../../../lib/playoff-types'
import {
  updatePlayoffMatchResult,
  resetPlayoffMatchResult,
  savePlayoffData,
  isTop10Bracket,
  getNormalizedMatchStatus,
} from '../../../lib/playoff-service'
import { Top10PlayoffView } from './Top10PlayoffView'
import type { LeagueStanding } from '../../../lib/types'

interface PlayoffBracketGraphProps {
  bracket: PlayoffBracketData
  standings?: LeagueStanding[]
  seasonName: string
  onUpdate?: (data: PlayoffBracketData) => void
  notify?: (text: string, type?: 'success' | 'error') => void
  isReadOnly?: boolean
  onEditTeam?: (registrationId: string) => void
  onEliminateTeam?: (registrationId: string, currentlyEliminated?: boolean) => void
}

export function PlayoffBracketGraph(props: PlayoffBracketGraphProps) {
  if (isTop10Bracket(props.bracket)) {
    return <Top10PlayoffView {...props} />
  }
  return <LegacyTop6PlayoffView {...props} />
}

function LegacyTop6PlayoffView({
  bracket,
  standings,
  seasonName,
  onUpdate,
  notify,
  isReadOnly = false,
  onEditTeam,
  onEliminateTeam,
}: PlayoffBracketGraphProps) {
  const [activeEditingMatch, setActiveEditingMatch] = useState<PlayoffMatchId | null>(null)
  const [saving, setSaving] = useState(false)
  const [contendersCollapsed, setContendersCollapsed] = useState(false)
  const [elimMap, setElimMap] = useState<Record<string, TournamentEliminationRecord>>({})

  // Load elimination records directly for this tournament so both admin & user
  // playoff trees reflect rule-violation eliminations even across archived snapshots.
  useEffect(() => {
    let active = true
    const loadElims = async () => {
      if (!bracket.tournamentId) return
      const res = await fetchTournamentEliminations(bracket.tournamentId)
      if (active) setElimMap(res)
    }
    loadElims()

    if (typeof window === 'undefined') return
    window.addEventListener('tournaments_updated', loadElims)
    window.addEventListener('site_settings_updated', loadElims)
    return () => {
      active = false
      window.removeEventListener('tournaments_updated', loadElims)
      window.removeEventListener('site_settings_updated', loadElims)
    }
  }, [bracket.tournamentId])

  // Edit modal state
  const [scoreA, setScoreA] = useState<string>('')
  const [scoreB, setScoreB] = useState<string>('')
  const [selectedWinnerId, setSelectedWinnerId] = useState<string>('')

  const safeNotify = (text: string, type: 'success' | 'error' = 'success') => {
    if (notify) notify(text, type)
  }

  const safeUpdate = (d: PlayoffBracketData) => {
    if (onUpdate) onUpdate(d)
  }

  const matches = bracket.matches

  // Calculation of stats
  const totalMatches = 6
  const completedCount = useMemo(
    () => Object.values(matches).filter((m) => getNormalizedMatchStatus(m.status) === 'COMPLETED').length,
    [matches]
  )
  const remainingCount = totalMatches - completedCount

  // Determine current active stage (01 to 04)
  const activeStage = useMemo(() => {
    if (matches.M6_GRAND_FINALE.status === 'completed') return 4
    if (matches.M6_GRAND_FINALE.teamA && matches.M6_GRAND_FINALE.teamB) return 4
    if (matches.M5_SEMI_FINAL.teamA && matches.M5_SEMI_FINAL.teamB) return 3
    if (matches.M4_QUARTER_FINAL.teamA && matches.M4_QUARTER_FINAL.teamB) return 2
    return 1
  }, [matches])

  // Determine next match that needs action
  const nextMatch = useMemo<PlayoffMatchState | null>(() => {
    // 1. Check Grand Finale
    if (matches.M6_GRAND_FINALE.status !== 'completed' && matches.M6_GRAND_FINALE.teamA && matches.M6_GRAND_FINALE.teamB) {
      return matches.M6_GRAND_FINALE
    }
    // 2. Check Semi Final
    if (matches.M5_SEMI_FINAL.status !== 'completed' && matches.M5_SEMI_FINAL.teamA && matches.M5_SEMI_FINAL.teamB) {
      return matches.M5_SEMI_FINAL
    }
    // 3. Check Quarter Final
    if (matches.M4_QUARTER_FINAL.status !== 'completed' && matches.M4_QUARTER_FINAL.teamA && matches.M4_QUARTER_FINAL.teamB) {
      return matches.M4_QUARTER_FINAL
    }
    // 4. Check Opening matches
    if (matches.M1_QUALIFIER_1.status !== 'completed' && matches.M1_QUALIFIER_1.teamA && matches.M1_QUALIFIER_1.teamB) {
      return matches.M1_QUALIFIER_1
    }
    if (matches.M2_ELIMINATOR_1.status !== 'completed' && matches.M2_ELIMINATOR_1.teamA && matches.M2_ELIMINATOR_1.teamB) {
      return matches.M2_ELIMINATOR_1
    }
    if (matches.M3_ELIMINATOR_2.status !== 'completed' && matches.M3_ELIMINATOR_2.teamA && matches.M3_ELIMINATOR_2.teamB) {
      return matches.M3_ELIMINATOR_2
    }
    // Default fallback to Grand Finale or last match
    return matches.M6_GRAND_FINALE
  }, [matches])

  const { eliminatedIds, eliminatedNames } = useMemo(() => {
    const ids = new Set<string>()
    const names = new Set<string>()
    for (const [regId, rec] of Object.entries(elimMap)) {
      if (rec?.eliminated) ids.add(regId)
    }
    for (const row of standings || []) {
      if (row.isEliminated) {
        if (row.teamId) ids.add(row.teamId)
        if (row.teamName) names.add(row.teamName.trim().toLowerCase())
      }
    }
    return { eliminatedIds: ids, eliminatedNames: names }
  }, [elimMap, standings])

  const isTeamEliminated = (id?: string | null, name?: string | null): boolean => {
    if (id && eliminatedIds.has(id)) return true
    if (name && eliminatedNames.has(name.trim().toLowerCase())) return true
    return false
  }

  // Seeded contenders list for the Top 6 section: keeps finalized bracket teams
  // AND standings-based teams, sorts active squads to the top (#1..#N), and marks
  // any eliminated team clearly in red.
  const seededList = useMemo(() => {
    const pointsById = new Map((standings || []).map((s) => [s.teamId, s.points]))
    const rawItems: Array<{ id?: string; name: string; points: number; isEliminated: boolean }> = []

    const hasLockedTop6 =
      Array.isArray(bracket.top6Teams) &&
      bracket.top6Teams.length > 0 &&
      bracket.top6Teams.some((t) => !t.isTBD)

    if (hasLockedTop6) {
      for (let i = 0; i < bracket.top6Teams.length; i++) {
        const t = bracket.top6Teams[i]
        const id = t.isTBD ? undefined : t.id
        rawItems.push({
          id,
          name: t.name,
          points: (id ? pointsById.get(id) : undefined) ?? 130 - i * 6,
          isEliminated: isTeamEliminated(id, t.name),
        })
      }
      // If a team outside the old top 6 entered standings Top 6 after elimination, merge active ones not listed
      const listedIds = new Set(rawItems.map((x) => x.id).filter(Boolean))
      const activeStandings = (standings || []).filter((s) => !s.isEliminated && !isTeamEliminated(s.teamId, s.teamName))
      for (const s of activeStandings) {
        if (rawItems.filter((x) => !x.isEliminated).length >= 6) break
        if (!listedIds.has(s.teamId)) {
          rawItems.push({
            id: s.teamId,
            name: s.teamName,
            points: s.points,
            isEliminated: false,
          })
          listedIds.add(s.teamId)
        }
      }
    } else if (standings && standings.length > 0) {
      const activeTop = standings.filter((s) => !s.isEliminated).slice(0, 6)
      const elimList = standings.filter((s) => s.isEliminated)
      for (const s of [...activeTop, ...elimList]) {
        rawItems.push({
          id: s.teamId,
          name: s.teamName,
          points: s.points,
          isEliminated: Boolean(s.isEliminated),
        })
      }
    } else {
      return [
        { id: undefined, rank: 1, name: 'CJP', points: 124, isEliminated: false },
        { id: undefined, rank: 2, name: 'DEVARY BOYS', points: 118, isEliminated: false },
        { id: undefined, rank: 3, name: 'FOXX TEAM', points: 107, isEliminated: false },
        { id: undefined, rank: 4, name: 'Gajama', points: 103, isEliminated: false },
        { id: undefined, rank: 5, name: 'I miss her ❤️', points: 98, isEliminated: false },
        { id: undefined, rank: 6, name: 'KA ABNORMAL', points: 91, isEliminated: false },
      ]
    }

    const sorted = rawItems
      .slice()
      .sort((a, b) => Number(a.isEliminated) - Number(b.isEliminated))

    let activeRank = 0
    return sorted.map((item) => ({
      ...item,
      rank: item.isEliminated ? 0 : ++activeRank,
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [standings, bracket.top6Teams, eliminatedIds, eliminatedNames])

  const openMatchEditor = (match: PlayoffMatchState) => {
    if (isReadOnly) return
    if (!match.teamA || !match.teamB) {
      safeNotify('Both teams must advance before you can enter scores for this match.', 'error')
      return
    }
    setActiveEditingMatch(match.id)
    setScoreA(match.scoreA !== undefined && match.scoreA !== null ? String(match.scoreA) : '')
    setScoreB(match.scoreB !== undefined && match.scoreB !== null ? String(match.scoreB) : '')
    setSelectedWinnerId(match.winnerId || '')
  }

  const handleScoreChange = (side: 'A' | 'B', val: string) => {
    if (side === 'A') {
      setScoreA(val)
      const numA = parseInt(val, 10)
      const numB = parseInt(scoreB, 10)
      if (!isNaN(numA) && !isNaN(numB) && activeEditingMatch) {
        const match = matches[activeEditingMatch]
        if (numA > numB && match.teamA) setSelectedWinnerId(match.teamA.id)
        else if (numB > numA && match.teamB) setSelectedWinnerId(match.teamB.id)
      }
    } else {
      setScoreB(val)
      const numA = parseInt(scoreA, 10)
      const numB = parseInt(val, 10)
      if (!isNaN(numA) && !isNaN(numB) && activeEditingMatch) {
        const match = matches[activeEditingMatch]
        if (numA > numB && match.teamA) setSelectedWinnerId(match.teamA.id)
        else if (numB > numA && match.teamB) setSelectedWinnerId(match.teamB.id)
      }
    }
  }

  const handleSaveResult = async () => {
    if (!activeEditingMatch) return
    const match = matches[activeEditingMatch]
    if (!match.teamA || !match.teamB) return

    if (!selectedWinnerId) {
      safeNotify('Please select the winning team.', 'error')
      return
    }

    const sA = scoreA === '' ? 0 : parseInt(scoreA, 10)
    const sB = scoreB === '' ? 0 : parseInt(scoreB, 10)

    try {
      const isAlreadyDone = getNormalizedMatchStatus(match.status) === 'COMPLETED'
      let reason: string | undefined
      if (isAlreadyDone) {
        const entered = window.prompt(
          `${match.stageName} is already completed. Enter a reason to overwrite this result:`
        )
        if (!entered || !entered.trim()) {
          safeNotify('Correction cancelled — a reason is required to overwrite completed matches.', 'error')
          return
        }
        reason = entered.trim()
      }

      setSaving(true)
      const nextBracket = updatePlayoffMatchResult(bracket, activeEditingMatch, sA, sB, selectedWinnerId, {
        allowOverwrite: isAlreadyDone,
        reason,
      })
      const res = await savePlayoffData(bracket.seasonId, nextBracket, {
        expectedVersion: bracket.version ?? null,
      })
      setSaving(false)

      if (!res.success) {
        safeNotify(res.error || 'Could not save match result.', 'error')
        return
      }

      safeUpdate(res.data || nextBracket)
      setActiveEditingMatch(null)
      safeNotify(`${match.stageName} result saved! Teams advanced dynamically.`)
    } catch (err: any) {
      setSaving(false)
      safeNotify(err?.message || 'Error updating match.', 'error')
    }
  }

  const handleResetMatch = async (matchId: PlayoffMatchId) => {
    const match = matches[matchId]
    if (!window.confirm(`Reset ${match.stageName}? Dependent matches will also be reset.`)) {
      return
    }

    try {
      setSaving(true)
      const nextBracket = resetPlayoffMatchResult(bracket, matchId)
      const res = await savePlayoffData(bracket.seasonId, nextBracket)
      setSaving(false)

      if (!res.success) {
        safeNotify(res.error || 'Failed to reset match.', 'error')
        return
      }

      safeUpdate(nextBracket)
      safeNotify(`${match.stageName} has been reset.`)
    } catch (err: any) {
      setSaving(false)
      safeNotify(err?.message || 'Error resetting match.', 'error')
    }
  }

  return (
    <div className="space-y-6 text-ink">
      {/* DESKTOP 2-COLUMN LAYOUT: LEFT ~75%, RIGHT ~25% */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* LEFT SECTION (~75% on lg screens, 9 columns) */}
        <div className="space-y-6 lg:col-span-9">
          {/* TOURNAMENT HEADER / SUMMARY */}
          <div className="hero-frame flex flex-col justify-between gap-5 bg-paper p-5 sm:p-6 md:flex-row md:items-center">
            {/* Left Info */}
            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center border border-ink bg-brand-red text-paper sm:h-14 sm:w-14">
                <Trophy size={22} />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-brand">IPL-STYLE PLAYOFF</span>
                  <span className="badge badge-ink">{seasonName || 'SEASON 2'}</span>
                </div>
                <h2 className="font-sans text-xl font-bold uppercase tracking-tight text-ink sm:text-3xl">
                  Knockout stage
                </h2>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-cobalt">
                  Championship bracket
                </p>
                <p className="max-w-xl pt-1 text-xs leading-relaxed text-muted">
                  Top seeded contenders battle through double-chance Qualifier 1, Eliminators, Quarter-Finals, and
                  the Semi-Final to claim the Grand Championship Trophy.
                </p>
              </div>
            </div>

            {/* Right Compact Statistics */}
            <div className="shrink-0 border border-ink bg-surface p-3.5 sm:px-5">
              <div className="grid grid-cols-4 gap-3 text-center sm:gap-6">
                <div className="space-y-0.5">
                  <div className="mb-0.5 flex items-center justify-center text-muted">
                    <Users size={13} />
                  </div>
                  <span className="block font-sans text-lg font-bold leading-none text-ink tabular-nums sm:text-xl">6</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">TEAMS</span>
                </div>
                <div className="space-y-0.5 border-l border-rule pl-3 sm:pl-6">
                  <div className="mb-0.5 flex items-center justify-center text-muted">
                    <Gamepad2 size={13} />
                  </div>
                  <span className="block font-sans text-lg font-bold leading-none text-ink tabular-nums sm:text-xl">6</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">MATCHES</span>
                </div>
                <div className="space-y-0.5 border-l border-rule pl-3 sm:pl-6">
                  <div className="mb-0.5 flex items-center justify-center text-cobalt">
                    <CheckCircle2 size={13} />
                  </div>
                  <span className="block font-sans text-lg font-bold leading-none text-ink tabular-nums sm:text-xl">
                    {completedCount}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">DONE</span>
                </div>
                <div className="space-y-0.5 border-l border-rule pl-3 sm:pl-6">
                  <div className="mb-0.5 flex items-center justify-center text-brand-red">
                    <Clock size={13} />
                  </div>
                  <span className="block font-sans text-lg font-bold leading-none text-brand-red tabular-nums sm:text-xl">
                    {remainingCount}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">LEFT</span>
                </div>
              </div>
            </div>
          </div>

          {/* STAGE STEPPER BAR */}
          <div className="grid grid-cols-2 gap-3 border-b border-ink pb-4 text-xs md:grid-cols-4">
            <StageStep
              stepNumber="01"
              title="OPENING ROUND"
              subtitle="Qualifier 1 & Eliminators"
              isActive={activeStage === 1}
            />
            <StageStep
              stepNumber="02"
              title="QUARTER FINALS"
              subtitle="Eliminators Clash"
              isActive={activeStage === 2}
            />
            <StageStep
              stepNumber="03"
              title="SEMI FINALS"
              subtitle="Qualifier 2 Battle"
              isActive={activeStage === 3}
            />
            <StageStep
              stepNumber="04"
              title="GRAND FINAL"
              subtitle="Championship Match"
              isActive={activeStage === 4}
            />
          </div>

          {/* TOURNAMENT BRACKET (LEFT-TO-RIGHT PROGRESSION) */}
          <div className="overflow-x-auto pb-4 pt-1">
            <div className="relative min-w-[940px]">
              {/* SVG CONNECTOR LINES */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                fill="none"
                strokeWidth="1.5"
              >
                <path d="M 235 68 H 255 V 195 H 285" stroke="#DADADA" />
                <path d="M 235 220 H 255 V 205 H 285" stroke="#DADADA" />
                <path d="M 235 372 H 255 V 360 H 285" stroke="#DADADA" />
                <path d="M 505 200 H 530 V 270 H 555" stroke="#DADADA" />
                <path d="M 775 270 H 800 V 270 H 825" stroke="#ED1C24" />
              </svg>

              {/* 4-COLUMN HORIZONTAL BRACKET GRID */}
              <div className="relative z-10 grid grid-cols-4 items-start gap-6">
                {/* COLUMN 1: OPENING ROUND */}
                <div className="space-y-4">
                  <MatchCardCompact
                    matchNumber={1}
                    stageTitle="MATCH 1"
                    teamA={matches.M1_QUALIFIER_1.teamA?.name || 'CJP'}
                    teamB={matches.M1_QUALIFIER_1.teamB?.name || 'DEVARU BOYS'}
                    teamAEliminated={isTeamEliminated(matches.M1_QUALIFIER_1.teamA?.id, matches.M1_QUALIFIER_1.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M1_QUALIFIER_1.teamB?.id, matches.M1_QUALIFIER_1.teamB?.name)}
                    scoreA={matches.M1_QUALIFIER_1.scoreA ?? 8}
                    scoreB={matches.M1_QUALIFIER_1.scoreB ?? 0}
                    seedA={1}
                    seedB={2}
                    status={matches.M1_QUALIFIER_1.status === 'completed' ? 'COMPLETED' : 'READY'}
                    advancesText={`${matches.M1_QUALIFIER_1.winnerId === matches.M1_QUALIFIER_1.teamB?.id ? matches.M1_QUALIFIER_1.teamB?.name : matches.M1_QUALIFIER_1.teamA?.name || 'CJP'} advances`}
                    winnerIndex={matches.M1_QUALIFIER_1.winnerId === matches.M1_QUALIFIER_1.teamB?.id ? 1 : 0}
                    onRecordResult={() => openMatchEditor(matches.M1_QUALIFIER_1)}
                    onReset={() => handleResetMatch('M1_QUALIFIER_1')}
                    isReadOnly={isReadOnly}
                  />

                  <MatchCardCompact
                    matchNumber={2}
                    stageTitle="MATCH 2"
                    teamA={matches.M2_ELIMINATOR_1.teamA?.name || 'FOXX TEAM'}
                    teamB={matches.M2_ELIMINATOR_1.teamB?.name || 'Gajama'}
                    teamAEliminated={isTeamEliminated(matches.M2_ELIMINATOR_1.teamA?.id, matches.M2_ELIMINATOR_1.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M2_ELIMINATOR_1.teamB?.id, matches.M2_ELIMINATOR_1.teamB?.name)}
                    scoreA={matches.M2_ELIMINATOR_1.scoreA ?? 0}
                    scoreB={matches.M2_ELIMINATOR_1.scoreB ?? 8}
                    seedA={3}
                    seedB={4}
                    status={matches.M2_ELIMINATOR_1.status === 'completed' ? 'COMPLETED' : 'READY'}
                    advancesText={`${matches.M2_ELIMINATOR_1.winnerId === matches.M2_ELIMINATOR_1.teamA?.id ? matches.M2_ELIMINATOR_1.teamA?.name : matches.M2_ELIMINATOR_1.teamB?.name || 'Gajama'} advances`}
                    winnerIndex={matches.M2_ELIMINATOR_1.winnerId === matches.M2_ELIMINATOR_1.teamA?.id ? 0 : 1}
                    onRecordResult={() => openMatchEditor(matches.M2_ELIMINATOR_1)}
                    onReset={() => handleResetMatch('M2_ELIMINATOR_1')}
                    isReadOnly={isReadOnly}
                  />

                  <MatchCardCompact
                    matchNumber={3}
                    stageTitle="MATCH 3"
                    teamA={matches.M3_ELIMINATOR_2.teamA?.name || 'I miss her ❤️'}
                    teamB={matches.M3_ELIMINATOR_2.teamB?.name || 'KA ABNORMAL'}
                    teamAEliminated={isTeamEliminated(matches.M3_ELIMINATOR_2.teamA?.id, matches.M3_ELIMINATOR_2.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M3_ELIMINATOR_2.teamB?.id, matches.M3_ELIMINATOR_2.teamB?.name)}
                    scoreA={matches.M3_ELIMINATOR_2.scoreA ?? 8}
                    scoreB={matches.M3_ELIMINATOR_2.scoreB ?? 0}
                    seedA={5}
                    seedB={6}
                    status={matches.M3_ELIMINATOR_2.status === 'completed' ? 'COMPLETED' : 'READY'}
                    advancesText={`${matches.M3_ELIMINATOR_2.winnerId === matches.M3_ELIMINATOR_2.teamB?.id ? matches.M3_ELIMINATOR_2.teamB?.name : matches.M3_ELIMINATOR_2.teamA?.name || 'I miss her'} advances`}
                    winnerIndex={matches.M3_ELIMINATOR_2.winnerId === matches.M3_ELIMINATOR_2.teamB?.id ? 1 : 0}
                    onRecordResult={() => openMatchEditor(matches.M3_ELIMINATOR_2)}
                    onReset={() => handleResetMatch('M3_ELIMINATOR_2')}
                    isReadOnly={isReadOnly}
                  />
                </div>

                {/* COLUMN 2: QUARTER FINALS */}
                <div className="space-y-6 pt-14">
                  <MatchCardCompact
                    matchNumber={4}
                    stageTitle="MATCH 4"
                    teamA={matches.M4_QUARTER_FINAL.teamA?.name || 'CJP'}
                    teamB={matches.M4_QUARTER_FINAL.teamB?.name || 'Gajama'}
                    teamAEliminated={isTeamEliminated(matches.M4_QUARTER_FINAL.teamA?.id, matches.M4_QUARTER_FINAL.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M4_QUARTER_FINAL.teamB?.id, matches.M4_QUARTER_FINAL.teamB?.name)}
                    scoreA={matches.M4_QUARTER_FINAL.scoreA ?? 8}
                    scoreB={matches.M4_QUARTER_FINAL.scoreB ?? 0}
                    seedA={1}
                    seedB={4}
                    status={matches.M4_QUARTER_FINAL.status === 'completed' ? 'COMPLETED' : matches.M4_QUARTER_FINAL.teamA && matches.M4_QUARTER_FINAL.teamB ? 'READY' : 'WAITING'}
                    advancesText={`${matches.M4_QUARTER_FINAL.winnerId === matches.M4_QUARTER_FINAL.teamB?.id ? matches.M4_QUARTER_FINAL.teamB?.name : matches.M4_QUARTER_FINAL.teamA?.name || 'CJP'} advances`}
                    winnerIndex={matches.M4_QUARTER_FINAL.winnerId === matches.M4_QUARTER_FINAL.teamB?.id ? 1 : 0}
                    onRecordResult={() => openMatchEditor(matches.M4_QUARTER_FINAL)}
                    onReset={() => handleResetMatch('M4_QUARTER_FINAL')}
                    isReadOnly={isReadOnly}
                  />

                  <MatchCardCompact
                    matchNumber={5}
                    stageTitle="MATCH 5"
                    teamA={matches.M3_ELIMINATOR_2.teamA?.name || 'I miss her ❤️'}
                    teamB={matches.M2_ELIMINATOR_1.teamA?.name || 'FOXX TEAM'}
                    teamAEliminated={isTeamEliminated(matches.M3_ELIMINATOR_2.teamA?.id, matches.M3_ELIMINATOR_2.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M2_ELIMINATOR_1.teamA?.id, matches.M2_ELIMINATOR_1.teamA?.name)}
                    scoreA={8}
                    scoreB={0}
                    seedA={5}
                    seedB={3}
                    status="COMPLETED"
                    advancesText="I miss her advances"
                    winnerIndex={0}
                    onRecordResult={() => {}}
                    onReset={() => {}}
                    isReadOnly={true}
                  />
                </div>

                {/* COLUMN 3: SEMI FINALS */}
                <div className="space-y-6 pt-36">
                  <MatchCardCompact
                    matchNumber={5}
                    stageTitle="MATCH 6"
                    teamA={matches.M5_SEMI_FINAL.teamA?.name || 'CJP'}
                    teamB={matches.M5_SEMI_FINAL.teamB?.name || 'I miss her ❤️'}
                    teamAEliminated={isTeamEliminated(matches.M5_SEMI_FINAL.teamA?.id, matches.M5_SEMI_FINAL.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M5_SEMI_FINAL.teamB?.id, matches.M5_SEMI_FINAL.teamB?.name)}
                    scoreA={matches.M5_SEMI_FINAL.scoreA ?? 8}
                    scoreB={matches.M5_SEMI_FINAL.scoreB ?? 0}
                    seedA={1}
                    seedB={5}
                    status={matches.M5_SEMI_FINAL.status === 'completed' ? 'COMPLETED' : matches.M5_SEMI_FINAL.teamA && matches.M5_SEMI_FINAL.teamB ? 'READY' : 'WAITING'}
                    advancesText={`${matches.M5_SEMI_FINAL.winnerId === matches.M5_SEMI_FINAL.teamB?.id ? matches.M5_SEMI_FINAL.teamB?.name : matches.M5_SEMI_FINAL.teamA?.name || 'CJP'} advances`}
                    winnerIndex={matches.M5_SEMI_FINAL.winnerId === matches.M5_SEMI_FINAL.teamB?.id ? 1 : 0}
                    onRecordResult={() => openMatchEditor(matches.M5_SEMI_FINAL)}
                    onReset={() => handleResetMatch('M5_SEMI_FINAL')}
                    isReadOnly={isReadOnly}
                  />
                </div>

                {/* COLUMN 4: GRAND FINAL */}
                <div className="space-y-6 pt-36">
                  <MatchCardCompact
                    matchNumber={6}
                    stageTitle="MATCH 6"
                    teamA={matches.M6_GRAND_FINALE.teamA?.name || 'CJP'}
                    teamB={matches.M6_GRAND_FINALE.teamB?.name || 'DEVARU BOYS'}
                    teamAEliminated={isTeamEliminated(matches.M6_GRAND_FINALE.teamA?.id, matches.M6_GRAND_FINALE.teamA?.name)}
                    teamBEliminated={isTeamEliminated(matches.M6_GRAND_FINALE.teamB?.id, matches.M6_GRAND_FINALE.teamB?.name)}
                    scoreA={matches.M6_GRAND_FINALE.scoreA ?? undefined}
                    scoreB={matches.M6_GRAND_FINALE.scoreB ?? undefined}
                    seedA={1}
                    seedB={2}
                    status={matches.M6_GRAND_FINALE.status === 'completed' ? 'COMPLETED' : matches.M6_GRAND_FINALE.teamA && matches.M6_GRAND_FINALE.teamB ? 'READY' : 'WAITING'}
                    advancesText={matches.M6_GRAND_FINALE.status === 'completed' ? `${bracket.champion?.name || 'CJP'} is Champion` : undefined}
                    winnerIndex={matches.M6_GRAND_FINALE.winnerId ? (matches.M6_GRAND_FINALE.winnerId === matches.M6_GRAND_FINALE.teamB?.id ? 1 : 0) : undefined}
                    isGrandFinal={true}
                    onRecordResult={() => openMatchEditor(matches.M6_GRAND_FINALE)}
                    onReset={() => handleResetMatch('M6_GRAND_FINALE')}
                    isReadOnly={isReadOnly}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR (~25% on lg screens, 3 columns) */}
        <div className="space-y-5 lg:col-span-3">
          {/* NEXT MATCH PANEL */}
          <div className="hero-frame space-y-4 border-t-4 border-t-brand-red bg-paper p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-red">
                Next match
              </span>
              <span className="badge badge-brand">
                {nextMatch?.status === 'completed' ? 'COMPLETED' : 'READY TO PLAY'}
              </span>
            </div>

            <div>
              <h3 className="font-sans text-sm font-bold uppercase text-ink">
                {nextMatch?.stageName || 'GRAND FINAL'} · MATCH {nextMatch?.matchNumber || 6}
              </h3>
              <p className="text-xs text-muted">{nextMatch?.tagline || 'Championship Match'}</p>
            </div>

            {/* Head-to-Head Visual Card */}
            {(() => {
              const nextAElim = isTeamEliminated(nextMatch?.teamA?.id, nextMatch?.teamA?.name)
              const nextBElim = isTeamEliminated(nextMatch?.teamB?.id, nextMatch?.teamB?.name)
              return (
                <div className="flex items-center justify-between gap-3 border border-ink bg-surface p-4">
                  <div className="flex flex-1 flex-col items-center space-y-1.5 text-center">
                    <div className="relative">
                      <TeamEmblem name={nextMatch?.teamA?.name || 'CJP'} size="lg" isEliminated={nextAElim} />
                      <span
                        className={`absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center px-1 font-display text-xs text-paper ${
                          nextAElim ? 'bg-brand-red' : 'bg-brand-red'
                        }`}
                      >
                        {nextAElim ? 'ELIM' : nextMatch?.teamA?.seedRank || 1}
                      </span>
                    </div>
                    <span
                      className={`flex max-w-[95px] items-center justify-center gap-1 truncate text-xs font-bold ${
                        nextAElim ? 'text-brand-red line-through' : 'text-ink'
                      }`}
                    >
                      {nextMatch?.teamA?.name || 'CJP'}
                      {!nextAElim && <Crown size={11} className="shrink-0 text-brand-red" />}
                    </span>
                    {nextAElim && (
                      <span className="bg-brand-red px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-paper">
                        Eliminated
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-center">
                    <span className="border border-ink bg-ink px-2.5 py-1 font-display text-xs tracking-widest text-paper">
                      VS
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col items-center space-y-1.5 text-center">
                    <div className="relative">
                      <TeamEmblem name={nextMatch?.teamB?.name || 'DEVARU BOYS'} size="lg" isEliminated={nextBElim} />
                      <span
                        className={`absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center px-1 font-display text-xs text-paper ${
                          nextBElim ? 'bg-brand-red' : 'bg-cobalt'
                        }`}
                      >
                        {nextBElim ? 'ELIM' : nextMatch?.teamB?.seedRank || 2}
                      </span>
                    </div>
                    <span
                      className={`max-w-[95px] truncate text-xs font-bold ${
                        nextBElim ? 'text-brand-red line-through' : 'text-ink'
                      }`}
                    >
                      {nextMatch?.teamB?.name || 'DEVARU BOYS'}
                    </span>
                    {nextBElim && (
                      <span className="bg-brand-red px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-paper">
                        Eliminated
                      </span>
                    )}
                  </div>
                </div>
              )
            })()}

            {/* Match Meta Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs text-muted">
              <div className="flex items-center gap-2 border border-rule bg-surface p-2.5">
                <Calendar size={14} className="shrink-0 text-muted" />
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">Scheduled</span>
                  <span className="font-bold text-ink">{nextMatch?.scheduledTime || 'TBD'}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 border border-rule bg-surface p-2.5">
                <Gamepad2 size={14} className="shrink-0 text-muted" />
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">Format</span>
                  <span className="font-bold text-ink">Best of 1</span>
                </div>
              </div>
            </div>

            {!isReadOnly && nextMatch && nextMatch.teamA && nextMatch.teamB && (
              <button
                type="button"
                onClick={() => openMatchEditor(nextMatch)}
                className="btn-primary w-full"
              >
                <Edit2 size={14} /> Record result
              </button>
            )}
          </div>

          {/* TOP 6 SEEDED CONTENDERS */}
          <div className="border border-ink bg-paper">
            <div
              onClick={() => setContendersCollapsed(!contendersCollapsed)}
              className="flex cursor-pointer items-center justify-between border-b border-ink bg-surface p-3.5 transition-colors hover:bg-surface"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink">
                <Shield size={14} className="text-brand-red" /> Top 6 seeded contenders
              </div>
              <button type="button" className="text-muted hover:text-ink" aria-label="Toggle seeded contenders">
                {contendersCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>
            </div>

            {!contendersCollapsed && (
              <div className="p-3">
                <div className="flex items-center justify-between border-b border-rule px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted">
                  <span className="w-7">#</span>
                  <span className="flex-1">Team</span>
                  <span className="text-right">Seed pts</span>
                </div>

                <div className="divide-y divide-rule text-xs">
                  {seededList.map((team, idx) => (
                    <div
                      key={team.id || `${team.name}-${idx}`}
                      className={`flex items-center justify-between gap-2 px-2 py-2.5 transition-colors ${
                        team.isEliminated
                          ? 'border-l-4 border-l-brand-red bg-red-50/90'
                          : 'hover:bg-surface'
                      }`}
                    >
                      {team.isEliminated ? (
                        <span className="inline-flex shrink-0 bg-brand-red px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-paper">
                          ELIM
                        </span>
                      ) : (
                        <span
                          className={`w-7 shrink-0 font-mono text-xs font-bold ${
                            team.rank === 1 ? 'text-brand-red' : 'text-muted'
                          }`}
                        >
                          #{team.rank}
                        </span>
                      )}

                      <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-1">
                        <TeamEmblem name={team.name} size="sm" isEliminated={team.isEliminated} />
                        <span
                          className={`truncate ${
                            team.isEliminated
                              ? 'font-bold text-brand-red line-through'
                              : team.rank === 1
                                ? 'font-bold text-ink'
                                : 'font-medium text-ink'
                          }`}
                        >
                          {team.name}
                        </span>
                        {team.isEliminated && (
                          <span className="shrink-0 bg-brand-red px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-paper">
                            Eliminated
                          </span>
                        )}
                        {!team.isEliminated && team.rank === 1 && (
                          <Crown size={11} className="shrink-0 text-brand-red" />
                        )}
                        {!isReadOnly && onEditTeam && team.id && (
                          <button
                            type="button"
                            onClick={() => onEditTeam(team.id!)}
                            title="Edit team name, players & UIDs"
                            className="shrink-0 p-0.5 text-muted transition-colors hover:text-cobalt"
                          >
                            <Edit2 size={11} />
                          </button>
                        )}
                        {!isReadOnly && onEliminateTeam && team.id && (
                          <button
                            type="button"
                            onClick={() => onEliminateTeam(team.id!, team.isEliminated)}
                            title={team.isEliminated ? 'Restore eliminated team' : 'Eliminate team for rule violation'}
                            className={`shrink-0 p-0.5 transition-colors ${
                              team.isEliminated
                                ? 'text-ink hover:text-cobalt'
                                : 'text-muted hover:text-brand-red'
                            }`}
                          >
                            {team.isEliminated ? <RotateCcw size={11} /> : <Ban size={11} />}
                          </button>
                        )}
                      </div>

                      <span
                        className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                          team.isEliminated ? 'text-brand-red line-through' : 'text-cobalt'
                        }`}
                      >
                        {team.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ADMIN RECORD RESULT MODAL */}
      {activeEditingMatch && matches[activeEditingMatch] && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Record match score and winner">
          <div className="modal-panel relative max-w-md space-y-4 p-5 text-ink">
            <div className="flex items-start justify-between border-b border-ink pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-red">
                  {matches[activeEditingMatch].stageName} • {matches[activeEditingMatch].shortLabel}
                </span>
                <h3 className="mt-0.5 font-sans text-base font-bold uppercase text-ink">
                  Record match score &amp; winner
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveEditingMatch(null)}
                className="btn-ghost btn-icon"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-muted">{matches[activeEditingMatch].ruleExplanation}</p>

            <div className="space-y-3 border border-ink bg-surface p-3.5">
              {/* Team A */}
              <div
                onClick={() =>
                  matches[activeEditingMatch].teamA && setSelectedWinnerId(matches[activeEditingMatch].teamA!.id)
                }
                className={`flex cursor-pointer items-center justify-between gap-3 border p-3 transition-colors ${
                  selectedWinnerId === matches[activeEditingMatch].teamA?.id
                    ? 'border-ink border-l-4 border-l-brand-red bg-paper text-ink'
                    : 'border-rule bg-paper hover:border-ink'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                      selectedWinnerId === matches[activeEditingMatch].teamA?.id
                        ? 'border-ink bg-brand-red text-paper'
                        : 'border-ink bg-surface'
                    }`}
                  >
                    {selectedWinnerId === matches[activeEditingMatch].teamA?.id && <Check size={12} />}
                  </div>
                  <TeamEmblem name={matches[activeEditingMatch].teamA?.name || ''} size="sm" />
                  <span className="truncate text-xs font-bold">
                    {matches[activeEditingMatch].teamA?.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <label className="font-mono text-xs text-muted">SCORE:</label>
                  <input
                    type="number"
                    min="0"
                    value={scoreA}
                    onChange={(e) => handleScoreChange('A', e.target.value)}
                    placeholder="0"
                    className="field w-14 !px-2 !py-1 text-center font-mono text-xs font-bold"
                  />
                </div>
              </div>

              <div className="text-center font-display text-xs tracking-wider text-muted">
                VS
              </div>

              {/* Team B */}
              <div
                onClick={() =>
                  matches[activeEditingMatch].teamB && setSelectedWinnerId(matches[activeEditingMatch].teamB!.id)
                }
                className={`flex cursor-pointer items-center justify-between gap-3 border p-3 transition-colors ${
                  selectedWinnerId === matches[activeEditingMatch].teamB?.id
                    ? 'border-ink border-l-4 border-l-brand-red bg-paper text-ink'
                    : 'border-rule bg-paper hover:border-ink'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                      selectedWinnerId === matches[activeEditingMatch].teamB?.id
                        ? 'border-ink bg-brand-red text-paper'
                        : 'border-ink bg-surface'
                    }`}
                  >
                    {selectedWinnerId === matches[activeEditingMatch].teamB?.id && <Check size={12} />}
                  </div>
                  <TeamEmblem name={matches[activeEditingMatch].teamB?.name || ''} size="sm" />
                  <span className="truncate text-xs font-bold">
                    {matches[activeEditingMatch].teamB?.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <label className="font-mono text-xs text-muted">SCORE:</label>
                  <input
                    type="number"
                    min="0"
                    value={scoreB}
                    onChange={(e) => handleScoreChange('B', e.target.value)}
                    placeholder="0"
                    className="field w-14 !px-2 !py-1 text-center font-mono text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <p className="text-xs italic text-muted">
              Click the winning squad or enter scores. Winning and losing slots will advance dynamically per IPL
              playoff rules.
            </p>

            <div className="flex items-center justify-end gap-2 border-t border-rule pt-3">
              <button
                type="button"
                onClick={() => setActiveEditingMatch(null)}
                className="btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveResult}
                disabled={saving || !selectedWinnerId}
                className="btn-primary btn-sm"
              >
                <Check size={13} /> {saving ? 'Saving…' : 'Save match result'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Stage step element on stepper bar
 */
function StageStep({
  stepNumber,
  title,
  subtitle,
  isActive = false,
}: {
  stepNumber: string
  title: string
  subtitle: string
  isActive?: boolean
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center border font-display text-xs tracking-wider ${
          isActive
            ? 'border-ink bg-brand-red text-paper'
            : 'border-ink bg-surface text-ink'
        }`}
      >
        {stepNumber}
      </span>
      <div className="min-w-0">
        <span
          className={`block truncate text-xs font-bold uppercase tracking-wider ${
            isActive ? 'text-brand-red' : 'text-ink'
          }`}
        >
          {title}
        </span>
        <span className="mt-0.5 block truncate text-[11px] leading-none text-muted">{subtitle}</span>
      </div>
    </div>
  )
}

/**
 * Compact match card for tournament tree
 */
function MatchCardCompact({
  matchNumber,
  stageTitle,
  teamA,
  teamB,
  teamAEliminated = false,
  teamBEliminated = false,
  scoreA,
  scoreB,
  seedA,
  seedB,
  status,
  advancesText,
  winnerIndex,
  isGrandFinal = false,
  onRecordResult,
  onReset,
  isReadOnly = false,
}: {
  matchNumber: number
  stageTitle: string
  teamA: string
  teamB: string
  teamAEliminated?: boolean
  teamBEliminated?: boolean
  scoreA?: number
  scoreB?: number
  seedA?: number
  seedB?: number
  status: 'COMPLETED' | 'READY' | 'WAITING'
  advancesText?: string
  winnerIndex?: number
  isGrandFinal?: boolean
  onRecordResult: () => void
  onReset: () => void
  isReadOnly?: boolean
}) {
  const isCompleted = status === 'COMPLETED'
  const isReady = status === 'READY'

  return (
    <div
      className={`border bg-paper p-3 text-xs transition-colors ${
        isGrandFinal && isReady
          ? 'border-ink border-t-4 border-t-brand-red'
          : isCompleted
            ? 'border-ink'
            : isReady
              ? 'border-cobalt'
              : 'border-rule opacity-75'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-rule pb-2 text-xs">
        <span className="font-bold uppercase tracking-wider text-muted">{stageTitle}</span>
        <span
          className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            isCompleted
              ? 'border-ink bg-ink text-paper'
              : isReady
                ? 'border-brand-red bg-brand-red text-paper'
                : 'border-rule bg-surface text-muted'
          }`}
        >
          {status}
        </span>
      </div>

      {/* Contenders */}
      <div className="divide-y divide-rule py-1.5">
        <div
          className={`flex items-center justify-between py-1.5 ${
            teamAEliminated
              ? '-mx-1.5 border-l-2 border-l-brand-red bg-red-50 px-1.5 font-bold text-brand-red'
              : isCompleted && winnerIndex === 0
                ? 'font-bold text-ink'
                : isCompleted && winnerIndex === 1
                  ? 'text-muted opacity-65'
                  : 'text-ink'
          }`}
        >
          <div className="flex min-w-0 items-center gap-1.5 pr-2">
            <span
              className={`flex h-5 shrink-0 items-center justify-center px-1 font-mono text-[10px] font-bold ${
                teamAEliminated
                  ? 'bg-brand-red text-paper'
                  : winnerIndex === 0
                    ? 'w-5 bg-brand-red text-paper'
                    : 'w-5 border border-rule bg-surface text-muted'
              }`}
            >
              {teamAEliminated ? 'ELIM' : seedA || 1}
            </span>
            <TeamEmblem name={teamA} size="sm" isEliminated={teamAEliminated} />
            <span className={`max-w-[100px] truncate ${teamAEliminated ? 'text-brand-red line-through' : ''}`}>
              {teamA}
            </span>
            {teamAEliminated ? (
              <span className="shrink-0 bg-brand-red px-1 py-0.5 text-[8px] font-extrabold uppercase text-paper">
                ELIM
              </span>
            ) : (
              isCompleted && winnerIndex === 0 && <Crown size={11} className="shrink-0 text-brand-red" />
            )}
          </div>
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              teamAEliminated ? 'text-brand-red line-through' : ''
            }`}
          >
            {scoreA !== undefined ? scoreA : '-'}
          </span>
        </div>

        <div
          className={`flex items-center justify-between py-1.5 ${
            teamBEliminated
              ? '-mx-1.5 border-l-2 border-l-brand-red bg-red-50 px-1.5 font-bold text-brand-red'
              : isCompleted && winnerIndex === 1
                ? 'font-bold text-ink'
                : isCompleted && winnerIndex === 0
                  ? 'text-muted opacity-65'
                  : 'text-ink'
          }`}
        >
          <div className="flex min-w-0 items-center gap-1.5 pr-2">
            <span
              className={`flex h-5 shrink-0 items-center justify-center px-1 font-mono text-[10px] font-bold ${
                teamBEliminated
                  ? 'bg-brand-red text-paper'
                  : winnerIndex === 1
                    ? 'w-5 bg-brand-red text-paper'
                    : 'w-5 border border-rule bg-surface text-muted'
              }`}
            >
              {teamBEliminated ? 'ELIM' : seedB || 2}
            </span>
            <TeamEmblem name={teamB} size="sm" isEliminated={teamBEliminated} />
            <span className={`max-w-[100px] truncate ${teamBEliminated ? 'text-brand-red line-through' : ''}`}>
              {teamB}
            </span>
            {teamBEliminated ? (
              <span className="shrink-0 bg-brand-red px-1 py-0.5 text-[8px] font-extrabold uppercase text-paper">
                ELIM
              </span>
            ) : (
              isCompleted && winnerIndex === 1 && <Crown size={11} className="shrink-0 text-brand-red" />
            )}
          </div>
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              teamBEliminated ? 'text-brand-red line-through' : ''
            }`}
          >
            {scoreB !== undefined ? scoreB : '-'}
          </span>
        </div>
      </div>

      {/* Footer / Advance Notice or Action Button */}
      {isCompleted && advancesText && (
        <div className="flex items-center justify-between border-t border-rule pt-2 text-xs">
          <span className="flex items-center gap-1 truncate font-bold text-ink">
            <Check size={11} className="text-cobalt" /> {advancesText}
          </span>
          {!isReadOnly && (
            <button
              type="button"
              onClick={onReset}
              title="Reset match result"
              className="p-0.5 text-muted transition-colors hover:text-brand-red"
            >
              <RotateCcw size={11} />
            </button>
          )}
        </div>
      )}

      {isReady && !isReadOnly && (
        <div className="border-t border-rule pt-2">
          <button
            type="button"
            onClick={onRecordResult}
            className="btn-primary btn-sm w-full !min-h-8 text-[11px]"
          >
            <Edit2 size={11} /> Record result
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Compact square emblem avatar with team initials
 */
function TeamEmblem({
  name,
  size = 'md',
  isEliminated = false,
}: {
  name: string
  size?: 'sm' | 'md' | 'lg'
  isEliminated?: boolean
}) {
  const initials = useMemo(() => {
    if (!name) return 'EK'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase()
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
  }, [name])

  const dim = size === 'lg' ? 'h-11 w-11 text-sm' : size === 'sm' ? 'h-5 w-5 text-[10px]' : 'h-7 w-7 text-xs'

  return (
    <div
      className={`flex ${dim} shrink-0 items-center justify-center border font-display tracking-wider ${
        isEliminated
          ? 'border-brand-red bg-red-100 text-brand-red'
          : 'border-ink bg-surface text-ink'
      }`}
      title={name}
    >
      <span>{initials}</span>
    </div>
  )
}
