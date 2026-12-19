'use client'

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Edit2,
  Flame,
  History,
  Medal,
  Radio,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import {
  fetchTournamentEliminations,
  getUserProfile,
  type TournamentEliminationRecord,
} from '../../../lib/supabase'
import type {
  PlayoffBracketData,
  PlayoffMatchId,
  PlayoffMatchLifecycleStatus,
  PlayoffMatchState,
  PlayoffParticipant,
  Top10PlayoffMatchId,
} from '../../../lib/playoff-types'
import {
  getDownstreamMatchIds,
  getNormalizedMatchStatus,
  getPlayoffEliminationMap,
  getPlayoffMatchesInOrder,
  getTeamPlayoffJourneys,
  resetPlayoffMatchResult,
  savePlayoffData,
  TOP10_MATCH_ORDER,
  updatePlayoffMatchResult,
} from '../../../lib/playoff-service'
import type { LeagueStanding } from '../../../lib/types'

interface Top10PlayoffViewProps {
  bracket: PlayoffBracketData
  standings?: LeagueStanding[]
  seasonName: string
  onUpdate?: (data: PlayoffBracketData) => void
  notify?: (text: string, type?: 'success' | 'error') => void
  isReadOnly?: boolean
  onEditTeam?: (registrationId: string) => void
  onEliminateTeam?: (registrationId: string, currentlyEliminated?: boolean) => void
}

type ViewTab = 'BRACKET' | 'TEAMS' | 'SCHEDULE' | 'RESULTS' | 'AUDIT'

interface ConnectorSpec {
  id: string
  from: Top10PlayoffMatchId
  to: Top10PlayoffMatchId
  kind: 'winner' | 'loser'
  label?: string
}

const BRACKET_CONNECTORS: ConnectorSpec[] = [
  { id: 'p2-qf1', from: 'P2_PRELIM_2', to: 'QF1_QUARTER_1', kind: 'winner' },
  { id: 'p1-qf2', from: 'P1_PRELIM_1', to: 'QF2_QUARTER_2', kind: 'winner' },
  { id: 'qf1-q1', from: 'QF1_QUARTER_1', to: 'Q1_QUALIFIER_1', kind: 'winner' },
  { id: 'qf2-q1', from: 'QF2_QUARTER_2', to: 'Q1_QUALIFIER_1', kind: 'winner' },
  { id: 'qf3-e', from: 'QF3_QUARTER_3', to: 'E_ELIMINATOR', kind: 'winner' },
  { id: 'qf4-e', from: 'QF4_QUARTER_4', to: 'E_ELIMINATOR', kind: 'winner' },
  { id: 'q1-gf', from: 'Q1_QUALIFIER_1', to: 'GF_GRAND_FINAL', kind: 'winner', label: 'WINNER' },
  { id: 'q1-q2', from: 'Q1_QUALIFIER_1', to: 'Q2_QUALIFIER_2', kind: 'loser', label: 'LOSER' },
  { id: 'e-q2', from: 'E_ELIMINATOR', to: 'Q2_QUALIFIER_2', kind: 'winner' },
  { id: 'q2-gf', from: 'Q2_QUALIFIER_2', to: 'GF_GRAND_FINAL', kind: 'winner' },
]

type StageTheme = 'cobalt' | 'red' | 'crimson' | 'amber' | 'gold'

function getMatchTheme(matchId?: string): StageTheme {
  switch (matchId) {
    case 'P1_PRELIM_1':
    case 'P2_PRELIM_2':
      return 'cobalt'
    case 'QF1_QUARTER_1':
    case 'QF2_QUARTER_2':
    case 'QF3_QUARTER_3':
    case 'QF4_QUARTER_4':
      return 'red'
    case 'Q1_QUALIFIER_1':
      return 'crimson'
    case 'E_ELIMINATOR':
    case 'Q2_QUALIFIER_2':
      return 'amber'
    case 'GF_GRAND_FINAL':
      return 'gold'
    default:
      return 'cobalt'
  }
}

const THEME_HEADER_BG: Record<StageTheme, string> = {
  cobalt: 'bg-[#1D4ED8] text-white',
  red: 'bg-[#DC2626] text-white',
  crimson: 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white',
  amber: 'bg-gradient-to-r from-[#D97706] to-[#B45309] text-white',
  gold: 'bg-gradient-to-r from-[#F5C518] via-[#EAB308] to-[#C99700] text-black',
}

const THEME_BORDER: Record<StageTheme, string> = {
  cobalt: 'border-[#2563EB]',
  red: 'border-[#DC2626]',
  crimson: 'border-[#ED1C24]',
  amber: 'border-[#D97706]',
  gold: 'border-[#F5C518]',
}

function getTeamEmblemColor(seed?: number): string {
  if (!seed) return 'bg-zinc-800 text-zinc-200 border-zinc-600'
  if (seed <= 2) return 'bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black border-[#A16207]'
  if (seed <= 4) return 'bg-gradient-to-br from-[#ED1C24] to-[#B91C1C] text-white border-[#991B1B]'
  if (seed <= 6) return 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white border-[#1E40AF]'
  if (seed <= 8) return 'bg-gradient-to-br from-[#D97706] to-[#B45309] text-white border-[#92400E]'
  return 'bg-gradient-to-br from-[#3F3F46] to-[#18181B] text-white border-[#52525B]'
}

function formatScheduleLabel(value?: string | null): string {
  if (!value) return 'Schedule TBD'
  try {
    const dt = new Date(value)
    if (Number.isNaN(dt.getTime())) return value
    return dt.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return value
  }
}

export function Top10PlayoffView({
  bracket,
  standings,
  seasonName,
  onUpdate,
  notify,
  isReadOnly = false,
  onEditTeam,
  onEliminateTeam,
}: Top10PlayoffViewProps) {
  const [viewTab, setViewTab] = useState<ViewTab>('BRACKET')
  const [scheduleFilter, setScheduleFilter] = useState<'ALL' | PlayoffMatchLifecycleStatus>('ALL')
  const [expandedJourneyTeamId, setExpandedJourneyTeamId] = useState<string | null>(null)
  const [elimMap, setElimMap] = useState<Record<string, TournamentEliminationRecord>>({})

  // Simple winner-only selection popup state
  const [editingMatchId, setEditingMatchId] = useState<Top10PlayoffMatchId | null>(null)
  const [selectedWinnerId, setSelectedWinnerId] = useState('')
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  // SVG connector lines state
  const bracketCanvasRef = useRef<HTMLDivElement | null>(null)
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 })
  const [svgPaths, setSvgPaths] = useState<
    Array<{
      id: string
      d: string
      active: boolean
      kind: 'winner' | 'loser'
      x1: number
      y1: number
      x2: number
      y2: number
      lx?: number
      ly?: number
      label?: string
    }>
  >([])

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

  const safeNotify = (text: string, type: 'success' | 'error' = 'success') => {
    if (notify) notify(text, type)
  }

  const getActorInfo = async () => {
    try {
      const profile = await getUserProfile()
      if (profile) {
        return {
          actorId: profile.id,
          actorName: profile.ign || profile.username || profile.full_name || 'Admin',
        }
      }
    } catch {
      // Non-fatal
    }
    return { actorId: null, actorName: 'Admin' }
  }

  const { disqualifiedIds, disqualifiedNames } = useMemo(() => {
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
    return { disqualifiedIds: ids, disqualifiedNames: names }
  }, [elimMap, standings])

  const isTeamDisqualified = useCallback(
    (id?: string | null, name?: string | null): boolean => {
      if (id && disqualifiedIds.has(id)) return true
      if (name && disqualifiedNames.has(name.trim().toLowerCase())) return true
      return false
    },
    [disqualifiedIds, disqualifiedNames]
  )

  const matches = bracket.matches as Record<Top10PlayoffMatchId, PlayoffMatchState<Top10PlayoffMatchId>>
  const orderedMatches = useMemo(() => getPlayoffMatchesInOrder(bracket), [bracket])
  const playoffElimMap = useMemo(() => getPlayoffEliminationMap(bracket), [bracket])
  const journeys = useMemo(
    () => getTeamPlayoffJourneys(bracket, disqualifiedIds),
    [bracket, disqualifiedIds]
  )

  const stats = useMemo(() => {
    let completed = 0
    let live = 0
    let upcoming = 0
    let cancelled = 0
    for (const id of TOP10_MATCH_ORDER) {
      const status = getNormalizedMatchStatus(matches[id]?.status)
      if (status === 'COMPLETED') completed++
      else if (status === 'LIVE') live++
      else if (status === 'CANCELLED') cancelled++
      else upcoming++
    }
    return {
      totalTeams: (bracket.top10Teams || []).filter((t) => !t.isTBD).length || 10,
      totalMatches: TOP10_MATCH_ORDER.length,
      completed,
      live,
      upcoming,
      cancelled,
      remaining: TOP10_MATCH_ORDER.length - completed - cancelled,
      progressPct: Math.round((completed / TOP10_MATCH_ORDER.length) * 100),
    }
  }, [matches, bracket.top10Teams])

  const activeStage = useMemo(() => {
    const gf = matches.GF_GRAND_FINAL
    if (gf && (getNormalizedMatchStatus(gf.status) === 'COMPLETED' || (gf.teamA && gf.teamB))) return 4
    const q1 = matches.Q1_QUALIFIER_1
    const e = matches.E_ELIMINATOR
    const q2 = matches.Q2_QUALIFIER_2
    if (
      (q1 && (q1.teamA || q1.teamB)) ||
      (e && (e.teamA || e.teamB)) ||
      (q2 && (q2.teamA || q2.teamB))
    ) {
      return 3
    }
    const p1Done = getNormalizedMatchStatus(matches.P1_PRELIM_1?.status) === 'COMPLETED'
    const p2Done = getNormalizedMatchStatus(matches.P2_PRELIM_2?.status) === 'COMPLETED'
    if (p1Done && p2Done) return 2
    return 1
  }, [matches])

  // Compute pixel-accurate SVG connector paths
  const recomputeConnectors = useCallback(() => {
    const container = bracketCanvasRef.current
    if (!container) return
    const cRect = container.getBoundingClientRect()
    if (cRect.width === 0 || cRect.height === 0) return

    const nextPaths: typeof svgPaths = []

    for (const conn of BRACKET_CONNECTORS) {
      const fromEl = container.querySelector(`[data-match-node="${conn.from}"]`) as HTMLElement | null
      const toEl = container.querySelector(`[data-match-node="${conn.to}"]`) as HTMLElement | null
      if (!fromEl || !toEl) continue

      const fRect = fromEl.getBoundingClientRect()
      const tRect = toEl.getBoundingClientRect()
      const active = getNormalizedMatchStatus(matches[conn.from]?.status) === 'COMPLETED'

      let x1 = 0
      let y1 = 0
      let x2 = 0
      let y2 = 0
      let d = ''
      let lx: number | undefined
      let ly: number | undefined

      if (conn.id === 'q1-q2') {
        x1 = fRect.left - cRect.left + fRect.width * 0.5
        y1 = fRect.bottom - cRect.top
        x2 = tRect.left - cRect.left + tRect.width * 0.5
        y2 = tRect.top - cRect.top
        const midY = (y1 + y2) / 2
        d = `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`
        lx = x1 + (x2 - x1) * 0.5
        ly = midY
      } else if (conn.id === 'q1-gf') {
        x1 = fRect.right - cRect.left
        y1 = fRect.top - cRect.top + fRect.height * 0.42
        x2 = tRect.left - cRect.left
        y2 = tRect.top - cRect.top + tRect.height * 0.35
        const midX = x1 + (x2 - x1) * 0.5
        d = `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`
        lx = x1 + 42
        ly = y1 - 11
      } else if (conn.id === 'q2-gf') {
        x1 = fRect.right - cRect.left
        y1 = fRect.top - cRect.top + fRect.height * 0.5
        x2 = tRect.left - cRect.left
        y2 = tRect.top - cRect.top + tRect.height * 0.65
        const midX = x1 + (x2 - x1) * 0.5
        d = `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`
      } else {
        x1 = fRect.right - cRect.left
        y1 = fRect.top - cRect.top + fRect.height * 0.5
        x2 = tRect.left - cRect.left
        y2 = tRect.top - cRect.top + tRect.height * 0.5
        const midX = x1 + (x2 - x1) * 0.5
        d = `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`
      }

      nextPaths.push({ id: conn.id, d, active, kind: conn.kind, x1, y1, x2, y2, lx, ly, label: conn.label })
    }

    setSvgSize({ width: cRect.width, height: cRect.height })
    setSvgPaths(nextPaths)
  }, [matches])

  useLayoutEffect(() => {
    if (viewTab !== 'BRACKET') return
    recomputeConnectors()
    const timer = window.setTimeout(recomputeConnectors, 90)

    const container = bracketCanvasRef.current
    if (!container || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', recomputeConnectors)
      return () => {
        window.clearTimeout(timer)
        window.removeEventListener('resize', recomputeConnectors)
      }
    }

    const ro = new ResizeObserver(() => recomputeConnectors())
    ro.observe(container)
    window.addEventListener('resize', recomputeConnectors)
    return () => {
      window.clearTimeout(timer)
      ro.disconnect()
      window.removeEventListener('resize', recomputeConnectors)
    }
  }, [viewTab, recomputeConnectors, bracket.updatedAt])

  const openMatchModal = (matchId: Top10PlayoffMatchId) => {
    if (isReadOnly) return
    const m = matches[matchId]
    if (!m) return
    if (!m.teamA || !m.teamB || m.teamA.isTBD || m.teamB.isTBD) {
      safeNotify('Waiting for both competing teams to be decided first.', 'error')
      return
    }
    setEditingMatchId(matchId)
    setSelectedWinnerId(m.winnerId || '')
    setModalError('')
  }

  const editingMatch = editingMatchId ? matches[editingMatchId] : null
  const editingMatchNormStatus = editingMatch ? getNormalizedMatchStatus(editingMatch.status) : 'UPCOMING'
  const editingMatchCompleted = editingMatchNormStatus === 'COMPLETED'
  const editingMatchTheme = getMatchTheme(editingMatchId ?? undefined)

  const affectedCompletedDownstream = useMemo(() => {
    if (!editingMatchId) return []
    return getDownstreamMatchIds(editingMatchId)
      .map((id) => matches[id as Top10PlayoffMatchId])
      .filter((m) => m && getNormalizedMatchStatus(m.status) === 'COMPLETED')
      .map((m) => m.matchCode || m.stageName)
  }, [editingMatchId, matches])

  const persistBracket = async (
    nextBracket: PlayoffBracketData,
    action: string,
    successMsg: string
  ) => {
    setSaving(true)
    const res = await savePlayoffData(bracket.seasonId, nextBracket, {
      expectedVersion: bracket.version ?? null,
      action,
      metadata: { tournamentId: bracket.tournamentId },
    })
    setSaving(false)

    if (!res.success) {
      setModalError(res.error || 'Could not save playoff update.')
      safeNotify(res.error || 'Could not save playoff update.', 'error')
      return false
    }

    onUpdate?.(res.data || nextBracket)
    safeNotify(successMsg)
    return true
  }

  const handleConfirmWinner = async () => {
    if (!editingMatchId || !editingMatch) return
    setModalError('')

    if (!selectedWinnerId) {
      setModalError('Please tap a team card to select the winner.')
      return
    }

    if (
      editingMatchCompleted &&
      selectedWinnerId !== editingMatch.winnerId &&
      affectedCompletedDownstream.length > 0
    ) {
      const ok = window.confirm(
        `Changing the winner of ${editingMatch.matchCode || editingMatch.stageName} will reset downstream completed match(es): ${affectedCompletedDownstream.join(', ')}.\n\nContinue?`
      )
      if (!ok) return
    }

    try {
      const actor = await getActorInfo()
      const sA = selectedWinnerId === editingMatch.teamA?.id ? 1 : 0
      const sB = selectedWinnerId === editingMatch.teamB?.id ? 1 : 0

      const nextBracket = updatePlayoffMatchResult(bracket, editingMatchId, sA, sB, selectedWinnerId, {
        allowOverwrite: editingMatchCompleted,
        reason: editingMatchCompleted ? 'Admin updated winning team' : undefined,
        actorId: actor.actorId,
        actorName: actor.actorName,
      })

      const winnerName =
        selectedWinnerId === editingMatch.teamA?.id ? editingMatch.teamA?.name : editingMatch.teamB?.name

      const ok = await persistBracket(
        nextBracket,
        editingMatchCompleted ? 'MANUAL_CORRECTION' : 'RESULT_SUBMITTED',
        `${editingMatch.matchCode} winner confirmed: ${winnerName} advances!`
      )
      if (ok) setEditingMatchId(null)
    } catch (err: any) {
      setModalError(err?.message || 'Could not save match winner.')
    }
  }

  const handleResetMatch = async (matchId: Top10PlayoffMatchId) => {
    const m = matches[matchId]
    if (!m) return
    const downstreamCompleted = getDownstreamMatchIds(matchId)
      .map((id) => matches[id as Top10PlayoffMatchId])
      .filter((dm) => dm && getNormalizedMatchStatus(dm.status) === 'COMPLETED')
      .map((dm) => dm.matchCode || dm.stageName)

    const confirmed = window.confirm(
      `Reset ${m.matchCode || m.stageName}?${
        downstreamCompleted.length
          ? `\n\nDownstream match(es) will also be cleared: ${downstreamCompleted.join(', ')}.`
          : ''
      }`
    )
    if (!confirmed) return

    const actor = await getActorInfo()
    const nextBracket = resetPlayoffMatchResult(bracket, matchId, {
      reason: 'Admin reset match',
      actorId: actor.actorId,
      actorName: actor.actorName,
    })

    const ok = await persistBracket(
      nextBracket,
      'MATCH_RESET',
      `${m.matchCode || m.stageName} has been reset.`
    )
    if (ok && editingMatchId === matchId) {
      setEditingMatchId(null)
    }
  }

  const filteredScheduleMatches = useMemo(() => {
    if (scheduleFilter === 'ALL') return orderedMatches
    return orderedMatches.filter((m) => getNormalizedMatchStatus(m.status) === scheduleFilter)
  }, [orderedMatches, scheduleFilter])

  const qualifiedTeams = bracket.top10Teams || []
  const eliminatedJourneys = journeys.filter(
    (j) => j.currentStatus === 'ELIMINATED' || j.currentStatus === 'DISQUALIFIED'
  )
  const activeJourneys = journeys.filter((j) => j.currentStatus === 'ACTIVE')

  const champion = bracket.champion
  const runnerUp = bracket.runnerUp
  const thirdPlace = bracket.thirdPlace

  return (
    <div className="space-y-6 text-ink">
      {/* =================================================================
          1. VIBRANT CHAMPIONSHIP HERO BANNER
          ================================================================= */}
      <div className="relative overflow-hidden border-2 border-ink bg-[#0B0B10] text-white">
        {/* Bold Red -> Gold -> Cobalt top accent bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#ED1C24] via-[#F5C518] to-[#2563EB]" />
        {/* Subtle arena glow */}
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #F5C518 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
        />

        <div className="relative flex flex-col justify-between gap-6 p-5 sm:p-7 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center border-2 border-[#F5C518] bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black shadow-lg sm:h-16 sm:w-16">
              <Trophy size={28} strokeWidth={2.5} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 bg-gradient-to-r from-[#F5C518] to-[#EAB308] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-black">
                  <Crown size={11} /> Top 10 IPL-Style Playoffs
                </span>
                <span className="border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  {seasonName}
                </span>
                {stats.live > 0 && (
                  <span className="inline-flex items-center gap-1 bg-[#ED1C24] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    <Radio size={10} className="animate-pulse" /> {stats.live} LIVE
                  </span>
                )}
              </div>
              <h2 className="font-sans text-2xl font-extrabold uppercase tracking-tight text-white sm:text-4xl">
                Championship <span className="text-[#F5C518]">Playoffs</span>
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
                Top 10 squads fight through Preliminary, Quarter-Finals, Qualifier 1, Eliminator, Qualifier 2 &amp;
                Grand Final. Pick each winner to advance teams automatically.
              </p>
            </div>
          </div>

          {/* Colorful KPI Stat Grid */}
          <div className="grid shrink-0 grid-cols-5 gap-2 sm:gap-2.5">
            <HeroStatTile value={stats.totalTeams} label="Teams" colorClass="border-[#F5C518]/50 bg-[#F5C518]/10 text-[#F5C518]" />
            <HeroStatTile value={stats.totalMatches} label="Matches" colorClass="border-white/20 bg-white/5 text-white" />
            <HeroStatTile value={stats.completed} label="Done" colorClass="border-[#22C55E]/50 bg-[#22C55E]/15 text-[#4ADE80]" />
            <HeroStatTile value={stats.live} label="Live" colorClass="border-[#ED1C24]/60 bg-[#ED1C24]/15 text-[#F87171]" />
            <HeroStatTile value={stats.remaining} label="Left" colorClass="border-[#3B82F6]/50 bg-[#3B82F6]/15 text-[#60A5FA]" />
          </div>
        </div>

        {/* Tournament Progress Bar */}
        <div className="relative border-t border-white/10 bg-black/40 px-5 py-2.5 sm:px-7">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-300">
            <span className="flex items-center gap-1.5">
              <Flame size={12} className="text-[#F5C518]" /> Tournament Progress
            </span>
            <span className="font-mono text-[#F5C518]">
              {stats.completed} / {stats.totalMatches} COMPLETED ({stats.progressPct}%)
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden bg-zinc-800">
            <div
              className="h-full bg-gradient-to-r from-[#ED1C24] via-[#F5C518] to-[#22C55E] transition-all duration-500"
              style={{ width: `${stats.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* CHAMPION SHOWCASE BANNER */}
      {champion && (
        <div className="relative overflow-hidden border-2 border-[#F5C518] bg-gradient-to-r from-[#09090B] via-[#1C1400] to-[#09090B] p-6 text-white">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center border-2 border-white/40 bg-gradient-to-br from-[#FDE047] via-[#F5C518] to-[#B45309] text-black shadow-xl">
                <Crown size={32} strokeWidth={2.5} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#F5C518]">
                  🏆 {seasonName} · Official Champion
                </p>
                <h3 className="mt-1 truncate font-sans text-3xl font-extrabold uppercase tracking-tight text-white sm:text-4xl">
                  {champion.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-amber-200/80">
                  League Seed #{champion.seedRank || '–'} · Grand Final Winner
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              {runnerUp && (
                <div className="border border-zinc-400/50 bg-white/10 px-4 py-2.5 text-xs">
                  <span className="block text-[9px] font-extrabold uppercase tracking-widest text-zinc-300">
                    🥈 Runner-up
                  </span>
                  <span className="mt-0.5 block font-bold text-white">{runnerUp.name}</span>
                </div>
              )}
              {thirdPlace && (
                <div className="border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
                  <span className="block text-[9px] font-extrabold uppercase tracking-widest text-amber-300">
                    🥉 3rd Place
                  </span>
                  <span className="mt-0.5 block font-bold text-white">{thirdPlace.name}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          2. COLORFUL STAGE STEPPER
          ================================================================= */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StageStepCard
          stepNumber="01"
          title="Preliminary"
          subtitle="P1 & P2 (#7–#10)"
          accent="cobalt"
          isActive={activeStage === 1}
          isDone={
            getNormalizedMatchStatus(matches.P1_PRELIM_1?.status) === 'COMPLETED' &&
            getNormalizedMatchStatus(matches.P2_PRELIM_2?.status) === 'COMPLETED'
          }
        />
        <StageStepCard
          stepNumber="02"
          title="Quarter-Finals"
          subtitle="QF1–QF4 (4 Matches)"
          accent="red"
          isActive={activeStage === 2}
          isDone={['QF1_QUARTER_1', 'QF2_QUARTER_2', 'QF3_QUARTER_3', 'QF4_QUARTER_4'].every(
            (id) => getNormalizedMatchStatus(matches[id as Top10PlayoffMatchId]?.status) === 'COMPLETED'
          )}
        />
        <StageStepCard
          stepNumber="03"
          title="Final Four"
          subtitle="Q1, Eliminator & Q2"
          accent="amber"
          isActive={activeStage === 3}
          isDone={['Q1_QUALIFIER_1', 'E_ELIMINATOR', 'Q2_QUALIFIER_2'].every(
            (id) => getNormalizedMatchStatus(matches[id as Top10PlayoffMatchId]?.status) === 'COMPLETED'
          )}
        />
        <StageStepCard
          stepNumber="04"
          title="Grand Final"
          subtitle="Championship Decider"
          accent="gold"
          isActive={activeStage === 4}
          isDone={getNormalizedMatchStatus(matches.GF_GRAND_FINAL?.status) === 'COMPLETED'}
        />
      </div>

      {/* =================================================================
          3. COLORFUL SUB-VIEW TABS
          ================================================================= */}
      <div className="flex flex-wrap gap-1.5 border-2 border-ink bg-[#0B0B10] p-1.5">
        {(
          [
            { id: 'BRACKET', label: 'Playoff Bracket', icon: Trophy, activeCls: 'bg-gradient-to-r from-[#F5C518] to-[#EAB308] text-black' },
            { id: 'TEAMS', label: 'Qualified Top 10', icon: Users, activeCls: 'bg-[#2563EB] text-white' },
            { id: 'SCHEDULE', label: 'Match Schedule', icon: Calendar, activeCls: 'bg-[#ED1C24] text-white' },
            { id: 'RESULTS', label: 'Results & Podium', icon: CheckCircle2, activeCls: 'bg-[#16A34A] text-white' },
            ...(!isReadOnly
              ? [{ id: 'AUDIT' as ViewTab, label: 'Audit History', icon: History, activeCls: 'bg-white text-black' }]
              : []),
          ] as Array<{ id: ViewTab; label: string; icon: typeof Trophy; activeCls: string }>
        ).map((tab) => {
          const Icon = tab.icon
          const active = viewTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewTab(tab.id)}
              className={`flex flex-1 min-w-[130px] items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all ${
                active ? tab.activeCls : 'text-zinc-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon size={14} className="shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* =================================================================
          TAB B: VIBRANT DARK-ARENA PLAYOFF BRACKET
          ================================================================= */}
      {viewTab === 'BRACKET' && (
        <div className="space-y-5">
          {/* Legend strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border border-ink bg-paper px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-ink">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2">
                <span className="h-1 w-6 bg-[#22C55E]" /> Completed path
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-6 border-t-2 border-dashed border-[#F5C518]" /> Q1 loser → Q2
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-6 bg-[#52525B]" /> Upcoming path
              </span>
            </div>
            <span className="text-[10px] font-semibold text-muted">
              Click <strong className="text-brand-red">Select Winner</strong> on any ready match
            </span>
          </div>

          {/* Dark Broadcast Arena Bracket Canvas */}
          <div className="overflow-x-auto border-2 border-ink bg-[#0D0E14] p-5 shadow-lg sm:p-7">
            <div ref={bracketCanvasRef} className="relative min-w-[1260px]">
              {/* Subtle radial highlights */}
              <div
                className="pointer-events-none absolute right-0 top-0 h-80 w-80 opacity-15 blur-3xl"
                style={{ background: 'radial-gradient(circle, #F5C518 0%, transparent 70%)' }}
              />
              <div
                className="pointer-events-none absolute left-1/4 bottom-0 h-72 w-72 opacity-15 blur-3xl"
                style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
              />

              {/* Pixel-Accurate SVG Connector Overlay */}
              {svgSize.width > 0 && svgSize.height > 0 && (
                <svg
                  className="pointer-events-none absolute inset-0 z-0"
                  width={svgSize.width}
                  height={svgSize.height}
                  viewBox={`0 0 ${svgSize.width} ${svgSize.height}`}
                  fill="none"
                >
                  {svgPaths.map((p) => {
                    const strokeColor =
                      p.kind === 'loser'
                        ? p.active
                          ? '#F5C518'
                          : '#71717A'
                        : p.active
                          ? '#22C55E'
                          : '#3F3F46'
                    return (
                      <g key={p.id}>
                        <path
                          d={p.d}
                          stroke={strokeColor}
                          strokeWidth={p.active ? 3 : 2}
                          strokeDasharray={p.kind === 'loser' ? '6 5' : undefined}
                          fill="none"
                        />
                        <circle cx={p.x1} cy={p.y1} r={p.active ? 4 : 3} fill={strokeColor} />
                        <circle cx={p.x2} cy={p.y2} r={p.active ? 4 : 3} fill={strokeColor} />
                        {p.label && p.lx !== undefined && p.ly !== undefined && (
                          <g transform={`translate(${p.lx}, ${p.ly})`}>
                            <rect
                              x={-26}
                              y={-9}
                              width={52}
                              height={18}
                              fill={p.kind === 'loser' ? '#18181B' : '#052E16'}
                              stroke={p.kind === 'loser' ? '#F5C518' : '#22C55E'}
                              strokeWidth="1.2"
                            />
                            <text
                              x="0"
                              y="3.5"
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="800"
                              fill={p.kind === 'loser' ? '#FDE047' : '#4ADE80'}
                              fontFamily="ui-monospace, monospace"
                            >
                              {p.label}
                            </text>
                          </g>
                        )}
                      </g>
                    )
                  })}
                </svg>
              )}

              {/* 5-COLUMN BROADCAST BRACKET GRID */}
              <div className="relative z-10 grid grid-cols-[215px_235px_230px_225px_245px] items-stretch gap-x-8">
                {/* COL 1: PRELIMINARY */}
                <div className="flex flex-col">
                  <BracketColHeader title="Stage 1" subtitle="Preliminary (2)" accent="cobalt" />
                  <div className="flex flex-1 flex-col gap-5 pt-5">
                    <BracketMatchCard
                      match={matches.P2_PRELIM_2}
                      nodeId="P2_PRELIM_2"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('P2_PRELIM_2')}
                      onReset={() => handleResetMatch('P2_PRELIM_2')}
                      nextSlotHint="Winner → QF1"
                    />
                    <BracketMatchCard
                      match={matches.P1_PRELIM_1}
                      nodeId="P1_PRELIM_1"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('P1_PRELIM_1')}
                      onReset={() => handleResetMatch('P1_PRELIM_1')}
                      nextSlotHint="Winner → QF2"
                    />
                  </div>
                </div>

                {/* COL 2: QUARTER-FINALS */}
                <div className="flex flex-col">
                  <BracketColHeader title="Stage 2" subtitle="Quarter-Finals (4)" accent="red" />
                  <div className="flex flex-1 flex-col justify-between gap-5 pt-5">
                    <BracketMatchCard
                      match={matches.QF1_QUARTER_1}
                      nodeId="QF1_QUARTER_1"
                      highlightTopSeed
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('QF1_QUARTER_1')}
                      onReset={() => handleResetMatch('QF1_QUARTER_1')}
                      nextSlotHint="Winner → Qualifier 1"
                    />
                    <BracketMatchCard
                      match={matches.QF2_QUARTER_2}
                      nodeId="QF2_QUARTER_2"
                      highlightTopSeed
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('QF2_QUARTER_2')}
                      onReset={() => handleResetMatch('QF2_QUARTER_2')}
                      nextSlotHint="Winner → Qualifier 1"
                    />
                    <BracketMatchCard
                      match={matches.QF3_QUARTER_3}
                      nodeId="QF3_QUARTER_3"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('QF3_QUARTER_3')}
                      onReset={() => handleResetMatch('QF3_QUARTER_3')}
                      nextSlotHint="Winner → Eliminator"
                    />
                    <BracketMatchCard
                      match={matches.QF4_QUARTER_4}
                      nodeId="QF4_QUARTER_4"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('QF4_QUARTER_4')}
                      onReset={() => handleResetMatch('QF4_QUARTER_4')}
                      nextSlotHint="Winner → Eliminator"
                    />
                  </div>
                </div>

                {/* COL 3: QUALIFIER 1 & ELIMINATOR */}
                <div className="flex flex-col">
                  <BracketColHeader title="Stage 3A" subtitle="Q1 & Eliminator" accent="amber" />
                  <div className="flex flex-1 flex-col justify-around gap-12 py-12">
                    <BracketMatchCard
                      match={matches.Q1_QUALIFIER_1}
                      nodeId="Q1_QUALIFIER_1"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('Q1_QUALIFIER_1')}
                      onReset={() => handleResetMatch('Q1_QUALIFIER_1')}
                      nextSlotHint="W → Final · L → Q2"
                    />
                    <BracketMatchCard
                      match={matches.E_ELIMINATOR}
                      nodeId="E_ELIMINATOR"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('E_ELIMINATOR')}
                      onReset={() => handleResetMatch('E_ELIMINATOR')}
                      nextSlotHint="Winner → Qualifier 2"
                    />
                  </div>
                </div>

                {/* COL 4: QUALIFIER 2 */}
                <div className="flex flex-col">
                  <BracketColHeader title="Stage 3B" subtitle="Qualifier 2" accent="amber" />
                  <div className="flex flex-1 flex-col justify-center pt-36">
                    <BracketMatchCard
                      match={matches.Q2_QUALIFIER_2}
                      nodeId="Q2_QUALIFIER_2"
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('Q2_QUALIFIER_2')}
                      onReset={() => handleResetMatch('Q2_QUALIFIER_2')}
                      nextSlotHint="W → Final · L → 3rd"
                    />
                  </div>
                </div>

                {/* COL 5: GRAND FINAL & CHAMPION */}
                <div className="flex flex-col">
                  <BracketColHeader title="Stage 4" subtitle="Grand Final" accent="gold" />
                  <div className="flex flex-1 flex-col justify-center gap-5 pt-5">
                    <BracketMatchCard
                      match={matches.GF_GRAND_FINAL}
                      nodeId="GF_GRAND_FINAL"
                      isGrandFinal
                      isDisqualified={isTeamDisqualified}
                      isReadOnly={isReadOnly}
                      onOpen={() => openMatchModal('GF_GRAND_FINAL')}
                      onReset={() => handleResetMatch('GF_GRAND_FINAL')}
                      nextSlotHint={champion ? `${champion.name} 🏆` : 'Championship Match'}
                    />

                    {/* Champion Trophy Card */}
                    <div
                      className={`relative overflow-hidden border-2 p-4 text-center ${
                        champion
                          ? 'border-[#F5C518] bg-gradient-to-b from-[#2A1E00] to-[#0B0B10] text-white shadow-[0_0_24px_rgba(245,197,24,0.25)]'
                          : 'border-dashed border-[#F5C518]/70 bg-white/5 text-zinc-200'
                      }`}
                    >
                      <div className="mx-auto grid h-11 w-11 place-items-center bg-gradient-to-br from-[#FDE047] to-[#C99700] text-black">
                        <Crown size={22} strokeWidth={2.5} />
                      </div>
                      <span className="mt-2.5 block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#F5C518]">
                        {seasonName} Champion
                      </span>
                      <p className="mt-1 truncate font-sans text-base font-extrabold uppercase text-white">
                        {champion ? champion.name : 'To Be Crowned'}
                      </p>
                      {runnerUp && (
                        <p className="mt-1 truncate text-[11px] font-medium text-zinc-300">
                          Runner-up: {runnerUp.name}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Colorful Top 10 Qualified Strip below bracket */}
          <div className="border-2 border-ink bg-paper p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink">
                <Shield size={15} className="text-brand-red" /> Qualified Top 10 Contenders
              </p>
              <button
                type="button"
                onClick={() => setViewTab('TEAMS')}
                className="inline-flex items-center gap-1 bg-ink px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5C518] hover:bg-brand-red hover:text-white"
              >
                Full stats &amp; journeys <ArrowRight size={11} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {qualifiedTeams.map((team, idx) => {
                const seed = team.seedRank ?? idx + 1
                const isTop2 = seed <= 2
                const isDisq = isTeamDisqualified(team.id, team.name)
                const elimIn = playoffElimMap.get(team.id)
                const isChamp = champion?.id === team.id
                return (
                  <div
                    key={team.id}
                    className={`flex items-center gap-2.5 border-2 p-2.5 text-xs transition-colors ${
                      isChamp
                        ? 'border-[#C99700] bg-gradient-to-r from-[#0B0B10] to-[#261C00] text-white'
                        : isDisq || elimIn
                          ? 'border-red-300 bg-red-50 opacity-85'
                          : isTop2
                            ? 'border-[#C99700] bg-gradient-to-r from-[#FFFBEB] to-white'
                            : seed <= 6
                              ? 'border-ink bg-white'
                              : 'border-[#2563EB]/40 bg-[#EFF6FF]/60'
                    }`}
                  >
                    <span
                      className={`grid h-7 w-8 shrink-0 place-items-center font-display text-xs ${
                        isChamp || isTop2
                          ? 'bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black'
                          : seed <= 6
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#2563EB] text-white'
                      }`}
                    >
                      #{seed}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate font-extrabold ${
                          isChamp
                            ? 'text-white'
                            : isDisq || elimIn
                              ? 'text-red-700 line-through'
                              : 'text-ink'
                        }`}
                      >
                        {team.name}
                      </p>
                      <span
                        className={`block truncate text-[9px] font-bold uppercase tracking-wider ${
                          isChamp
                            ? 'text-[#F5C518]'
                            : isDisq || elimIn
                              ? 'text-red-600'
                              : isTop2
                                ? 'text-[#92400E]'
                                : seed <= 6
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#1D4ED8]'
                        }`}
                      >
                        {isChamp
                          ? '🏆 Champion'
                          : isDisq
                            ? 'Disqualified'
                            : elimIn
                              ? `Out · ${elimIn}`
                              : isTop2
                                ? 'Top 2 • Direct QF'
                                : seed <= 6
                                  ? 'Direct QF'
                                  : 'Preliminary'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          TAB A: QUALIFIED TEAMS (FULL STATS & JOURNEY)
          ================================================================= */}
      {viewTab === 'TEAMS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-[#2563EB] bg-[#EFF6FF] p-4">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink">
                Top 10 Qualified Teams &amp; Playoff Journeys
              </h3>
              <p className="text-xs text-muted">
                League rankings (#1–#10) preserved as playoff seeds. Top 2 are highlighted in gold as direct QF hosts.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px] font-extrabold uppercase tracking-wider">
              <span className="inline-flex items-center gap-1 bg-gradient-to-r from-[#F5C518] to-[#EAB308] px-2.5 py-1 text-black">
                <Crown size={11} /> Top 2 • Direct QF
              </span>
              <span className="bg-[#DC2626] px-2.5 py-1 text-white">#3–#6 Direct QF</span>
              <span className="bg-[#2563EB] px-2.5 py-1 text-white">#7–#10 Prelim</span>
            </div>
          </div>

          <div className="overflow-x-auto border-2 border-ink bg-paper">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr className="bg-[#0B0B10] text-white">
                  <th className="!text-white">Seed</th>
                  <th className="!text-white">Team</th>
                  <th className="!text-center !text-white">Entry</th>
                  <th className="!text-center !text-white">P</th>
                  <th className="!text-center !text-white">W-L</th>
                  <th className="!text-center !text-[#F87171]">R. Lost</th>
                  <th className="!text-center !text-white">Diff</th>
                  <th className="!text-center !text-[#F5C518]">Pts</th>
                  <th className="!text-center !text-white">Playoff Status</th>
                  <th className="!text-right !text-white">Journey</th>
                </tr>
              </thead>
              <tbody>
                {journeys.map((journey, idx) => {
                  const t = journey.team
                  const seed = t.seedRank ?? idx + 1
                  const isTop2 = seed <= 2
                  const isExpanded = expandedJourneyTeamId === t.id
                  const isDisq = journey.currentStatus === 'DISQUALIFIED'
                  const isElim = journey.currentStatus === 'ELIMINATED'
                  const isChamp = journey.currentStatus === 'CHAMPION'
                  const isRunner = journey.currentStatus === 'RUNNER_UP'

                  return (
                    <Fragment key={t.id}>
                      <tr
                        className={
                          isChamp
                            ? 'border-l-4 border-l-[#F5C518] bg-[#FFFBEB]'
                            : isDisq || isElim
                              ? 'border-l-4 border-l-[#ED1C24] bg-red-50/70'
                              : isTop2
                                ? 'border-l-4 border-l-[#F5C518] bg-[#FFFDF2]'
                                : seed <= 6
                                  ? 'border-l-4 border-l-[#DC2626]'
                                  : 'border-l-4 border-l-[#2563EB]'
                        }
                      >
                        <td>
                          <span
                            className={`inline-flex h-7 w-8 items-center justify-center font-display text-xs ${
                              isChamp || isTop2
                                ? 'bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black'
                                : seed <= 6
                                  ? 'bg-[#DC2626] text-white'
                                  : 'bg-[#2563EB] text-white'
                            }`}
                          >
                            #{seed}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <TeamEmblem
                              name={t.name}
                              logoUrl={t.logoUrl}
                              seed={seed}
                              isEliminated={isDisq || isElim}
                            />
                            <span
                              className={`font-extrabold ${
                                isDisq || isElim ? 'text-red-700 line-through' : 'text-ink'
                              }`}
                            >
                              {t.name}
                            </span>
                            {isTop2 && !isDisq && !isElim && (
                              <Crown size={13} className="shrink-0 text-[#C99700]" />
                            )}
                            {!isReadOnly && onEditTeam && !t.isTBD && (
                              <button
                                type="button"
                                onClick={() => onEditTeam(t.id)}
                                className="p-0.5 text-muted hover:text-cobalt"
                                title="Edit team details"
                              >
                                <Edit2 size={12} />
                              </button>
                            )}
                            {!isReadOnly && onEliminateTeam && !t.isTBD && (
                              <button
                                type="button"
                                onClick={() => onEliminateTeam(t.id, isDisq)}
                                className={`p-0.5 ${isDisq ? 'text-ink hover:text-cobalt' : 'text-muted hover:text-brand-red'}`}
                                title={isDisq ? 'Restore team' : 'Disqualify for rule violation'}
                              >
                                {isDisq ? <RotateCcw size={12} /> : <Ban size={12} />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="text-center">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                              isTop2
                                ? 'bg-[#FDE68A] text-[#78350F]'
                                : seed <= 6
                                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                                  : 'bg-[#DBEAFE] text-[#1E40AF]'
                            }`}
                          >
                            {isTop2 ? 'Top 2 • QF' : seed <= 6 ? 'Direct QF' : 'Prelim'}
                          </span>
                        </td>
                        <td className="text-center font-mono text-xs tabular-nums">{t.played ?? '–'}</td>
                        <td className="text-center font-mono text-xs font-bold tabular-nums">
                          {t.wins ?? '–'}-{t.losses ?? '–'}
                        </td>
                        <td className="text-center font-mono text-xs font-bold text-[#DC2626] tabular-nums">
                          {t.roundsLost ?? '–'}
                        </td>
                        <td className="text-center font-mono text-xs tabular-nums">
                          {t.diff !== undefined ? (t.diff > 0 ? `+${t.diff}` : t.diff) : '–'}
                        </td>
                        <td className="text-center font-mono text-sm font-extrabold text-ink tabular-nums">
                          {t.points ?? '–'}
                        </td>
                        <td className="text-center">
                          {isChamp && (
                            <span className="inline-flex items-center gap-1 bg-gradient-to-r from-[#F5C518] to-[#EAB308] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-black">
                              <Crown size={10} /> Champion
                            </span>
                          )}
                          {isRunner && (
                            <span className="inline-flex bg-ink px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                              Runner-up
                            </span>
                          )}
                          {isDisq && (
                            <span className="inline-flex bg-[#ED1C24] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                              Disqualified
                            </span>
                          )}
                          {isElim && !isDisq && (
                            <span className="inline-flex bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              Out · {journey.eliminatedIn}
                            </span>
                          )}
                          {journey.currentStatus === 'ACTIVE' && (
                            <span className="inline-flex bg-[#16A34A] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                              In contention
                            </span>
                          )}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => setExpandedJourneyTeamId(isExpanded ? null : t.id)}
                            className="inline-flex items-center gap-1 border border-ink bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink hover:bg-ink hover:text-white"
                          >
                            {journey.matches.length} Match{journey.matches.length === 1 ? '' : 'es'}
                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#0B0B10]">
                          <td colSpan={10} className="p-4">
                            {journey.matches.length === 0 ? (
                              <p className="text-xs text-zinc-400">No playoff matches assigned yet.</p>
                            ) : (
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                {journey.matches.map((entry) => (
                                  <div
                                    key={entry.matchId}
                                    className="border border-zinc-700 bg-zinc-900 p-3 text-xs text-white"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono font-extrabold text-[#F5C518]">
                                        {entry.matchCode}
                                      </span>
                                      <span className="text-[10px] font-bold uppercase text-zinc-400">
                                        {entry.stageName}
                                      </span>
                                    </div>
                                    <p className="mt-1 truncate font-bold text-white">
                                      vs {entry.opponentName}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between border-t border-zinc-700 pt-2">
                                      <span className="text-[10px] text-zinc-400">{entry.status}</span>
                                      <OutcomePill outcome={entry.outcome} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================
          TAB C: COLORFUL MATCH SCHEDULE (ALL 10 MATCHES)
          ================================================================= */}
      {viewTab === 'SCHEDULE' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink">
                Playoff Match Schedule (10 Matches)
              </h3>
              <p className="text-xs text-muted">
                Every knockout match grouped by stage with instant winner confirmation.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'UPCOMING', 'LIVE', 'COMPLETED', 'CANCELLED'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setScheduleFilter(status)}
                  className={
                    scheduleFilter === status
                      ? 'bg-[#ED1C24] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white'
                      : 'border border-ink bg-paper px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink hover:bg-surface'
                  }
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredScheduleMatches.map((m) => {
              const normStatus = getNormalizedMatchStatus(m.status)
              const theme = getMatchTheme(m.id)
              const winnerName =
                normStatus === 'COMPLETED'
                  ? m.winnerId === m.teamA?.id
                    ? m.teamA?.name
                    : m.teamB?.name
                  : null
              const ready = Boolean(m.teamA && m.teamB && !m.teamA.isTBD && !m.teamB.isTBD)
              return (
                <div
                  key={m.id}
                  className={`flex flex-col justify-between overflow-hidden border-2 bg-paper ${THEME_BORDER[theme]}`}
                >
                  <div className={`flex items-center justify-between gap-2 px-4 py-2.5 ${THEME_HEADER_BG[theme]}`}>
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-extrabold">{m.matchCode || `M${m.matchNumber}`}</span>
                      <span className="ml-2 text-xs font-extrabold uppercase tracking-wider">{m.stageName}</span>
                    </div>
                    <StatusBadge status={normStatus} onColor />
                  </div>

                  <div className="space-y-3 p-4">
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm">
                      <div className="min-w-0">
                        <p
                          className={`truncate font-extrabold ${
                            normStatus === 'COMPLETED' && m.winnerId === m.teamA?.id
                              ? 'text-[#15803D]'
                              : normStatus === 'COMPLETED'
                                ? 'text-muted line-through'
                                : 'text-ink'
                          }`}
                        >
                          {m.teamA ? m.teamA.name : m.teamAPlaceholder || 'TBD'}
                        </p>
                        <span className="text-[11px] font-semibold text-muted">
                          {m.teamA?.seedRank ? `Seed #${m.teamA.seedRank}` : m.teamAPlaceholder || 'Waiting'}
                        </span>
                      </div>

                      <div className="bg-[#0B0B10] px-3 py-1 font-display text-xs tracking-widest text-[#F5C518]">
                        VS
                      </div>

                      <div className="min-w-0 text-right">
                        <p
                          className={`truncate font-extrabold ${
                            normStatus === 'COMPLETED' && m.winnerId === m.teamB?.id
                              ? 'text-[#15803D]'
                              : normStatus === 'COMPLETED'
                                ? 'text-muted line-through'
                                : 'text-ink'
                          }`}
                        >
                          {m.teamB ? m.teamB.name : m.teamBPlaceholder || 'TBD'}
                        </p>
                        <span className="text-[11px] font-semibold text-muted">
                          {m.teamB?.seedRank ? `Seed #${m.teamB.seedRank}` : m.teamBPlaceholder || 'Waiting'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-muted">
                        <Clock size={12} /> {formatScheduleLabel(m.scheduledTime)}
                      </span>

                      <div className="flex items-center gap-2">
                        {winnerName && (
                          <span className="inline-flex items-center gap-1 bg-[#DCFCE7] px-2 py-0.5 font-extrabold text-[#166534]">
                            <Crown size={11} /> {winnerName}
                          </span>
                        )}
                        {!isReadOnly && ready && (
                          <button
                            type="button"
                            onClick={() => openMatchModal(m.id as Top10PlayoffMatchId)}
                            className="inline-flex items-center gap-1 bg-ink px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white hover:bg-[#ED1C24]"
                          >
                            {normStatus === 'COMPLETED' ? 'Change Winner' : 'Select Winner'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* =================================================================
          TAB D: COLORFUL RESULTS & PODIUM
          ================================================================= */}
      {viewTab === 'RESULTS' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <ResultPodiumCard rankLabel="Champion" team={champion} subtitle="Grand Final Winner" variant="gold" />
            <ResultPodiumCard rankLabel="Runner-up" team={runnerUp} subtitle="Grand Final Finalist" variant="silver" />
            <ResultPodiumCard rankLabel="3rd Place" team={thirdPlace} subtitle="Qualifier 2" variant="bronze" />
          </div>

          <div className="border-2 border-ink bg-[#0B0B10] p-5 text-white">
            <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#F5C518]">
              <Trophy size={15} /> Grand Final Lineup
            </h4>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { label: 'Qualifier 1 Winner', team: matches.GF_GRAND_FINAL?.teamA },
                { label: 'Qualifier 2 Winner', team: matches.GF_GRAND_FINAL?.teamB },
              ].map((slot) => (
                <div
                  key={slot.label}
                  className="flex items-center justify-between border border-[#F5C518]/50 bg-white/5 p-4"
                >
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#F5C518]">
                      {slot.label}
                    </span>
                    <span className="mt-1 block text-base font-extrabold text-white">
                      {slot.team ? slot.team.name : 'To be decided'}
                    </span>
                  </div>
                  {slot.team?.seedRank && (
                    <span className="bg-gradient-to-br from-[#F5C518] to-[#C99700] px-2.5 py-1 font-display text-sm text-black">
                      #{slot.team.seedRank}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="overflow-hidden border-2 border-[#16A34A] bg-paper">
              <div className="flex items-center justify-between bg-[#16A34A] px-4 py-2.5 text-white">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
                  <CheckCircle2 size={14} /> Still in Contention
                </span>
                <span className="bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-[#166534]">
                  {activeJourneys.length}
                </span>
              </div>
              <div className="divide-y divide-rule p-4 text-xs">
                {activeJourneys.length === 0 ? (
                  <p className="py-4 text-muted">{champion ? 'Tournament concluded.' : 'No active squads.'}</p>
                ) : (
                  activeJourneys.map((j) => (
                    <div key={j.team.id} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="bg-[#DCFCE7] px-2 py-0.5 font-mono font-extrabold text-[#166534]">
                          #{j.team.seedRank}
                        </span>
                        <span className="font-bold text-ink">{j.team.name}</span>
                      </div>
                      <span className="text-[10px] font-bold uppercase text-[#15803D]">
                        {j.entryStage === 'TOP_2_QF' ? 'Top 2 Seed' : j.entryStage === 'DIRECT_QF' ? 'Direct QF' : 'From Prelim'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="overflow-hidden border-2 border-[#DC2626] bg-paper">
              <div className="flex items-center justify-between bg-[#DC2626] px-4 py-2.5 text-white">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
                  <Ban size={14} /> Eliminated Teams
                </span>
                <span className="bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-[#991B1B]">
                  {eliminatedJourneys.length}
                </span>
              </div>
              <div className="divide-y divide-rule p-4 text-xs">
                {eliminatedJourneys.length === 0 ? (
                  <p className="py-4 text-muted">No teams eliminated yet.</p>
                ) : (
                  eliminatedJourneys.map((j) => (
                    <div key={j.team.id} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="bg-red-100 px-2 py-0.5 font-mono font-extrabold text-[#991B1B]">
                          #{j.team.seedRank}
                        </span>
                        <span className="font-bold text-red-700 line-through">{j.team.name}</span>
                      </div>
                      <span className="bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        {j.currentStatus === 'DISQUALIFIED' ? 'Disqualified' : j.eliminatedIn}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          TAB E: ADMIN AUDIT HISTORY
          ================================================================= */}
      {viewTab === 'AUDIT' && !isReadOnly && (
        <div className="overflow-hidden border-2 border-ink bg-paper">
          <div className="flex items-center justify-between bg-[#0B0B10] px-5 py-3.5 text-white">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider">
                <History size={15} className="text-[#F5C518]" /> Playoff Audit History
              </h3>
              <p className="text-xs text-zinc-400">Every finalization, winner update, and reset logged.</p>
            </div>
            <span className="bg-[#F5C518] px-2.5 py-0.5 font-mono text-xs font-extrabold text-black">
              v{bracket.version || 1}
            </span>
          </div>

          {!bracket.auditLog || bracket.auditLog.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No audit events recorded yet.</p>
          ) : (
            <div className="divide-y divide-rule px-5 text-xs">
              {bracket.auditLog.map((entry) => (
                <div key={entry.id} className="space-y-1 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                          entry.action === 'MANUAL_CORRECTION'
                            ? 'bg-[#ED1C24] text-white'
                            : entry.action === 'MATCH_RESET'
                              ? 'bg-ink text-[#F5C518]'
                              : entry.action === 'FINALIZE'
                                ? 'bg-[#F5C518] text-black'
                                : 'bg-[#16A34A] text-white'
                        }`}
                      >
                        {entry.action.replace(/_/g, ' ')}
                      </span>
                      {entry.matchCode && (
                        <span className="font-mono font-extrabold text-[#1D4ED8]">{entry.matchCode}</span>
                      )}
                      <span className="font-medium text-muted">by {entry.actorName || 'Admin'}</span>
                    </div>
                    <span className="font-mono text-[11px] text-muted">
                      {formatScheduleLabel(entry.timestamp)}
                    </span>
                  </div>
                  <p className="font-semibold text-ink">{entry.summary}</p>
                  {entry.reason && <p className="text-[11px] italic text-muted">Reason: {entry.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          ULTRA-CLEAN WINNER-ONLY SELECTION POPUP
          ================================================================= */}
      {editingMatch && editingMatchId && !isReadOnly && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Select winner for ${editingMatch.stageName}`}
          onMouseDown={(e) => {
            if (e.currentTarget === e.target && !saving) setEditingMatchId(null)
          }}
        >
          <div className="relative my-auto w-full max-w-md overflow-hidden border-2 border-ink bg-white shadow-[8px_8px_0_0_#000000]">
            {/* Bold Stage Color Header */}
            <div className={`flex items-start justify-between gap-3 px-5 py-4 ${THEME_HEADER_BG[editingMatchTheme]}`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="bg-black/30 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider">
                    {editingMatch.matchCode || editingMatch.shortLabel}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-90">
                    {editingMatch.stageName}
                  </span>
                </div>
                <h3 className="mt-1.5 font-sans text-xl font-extrabold uppercase tracking-tight">
                  Select Winning Team
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMatchId(null)}
                disabled={saving}
                className="grid h-8 w-8 shrink-0 place-items-center bg-black/25 text-current transition-colors hover:bg-black/45"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body: ONLY the two competing teams */}
            <div className="space-y-4 p-5">
              {modalError && (
                <div className="flex items-center gap-2 border border-[#DC2626] bg-red-50 px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {editingMatchCompleted && affectedCompletedDownstream.length > 0 && (
                <p className="border-l-4 border-l-[#D97706] bg-amber-50 px-3 py-2 text-[11px] font-semibold text-[#92400E]">
                  Changing the winner will reset downstream: {affectedCompletedDownstream.join(', ')}.
                </p>
              )}

              <div className="space-y-2.5">
                {[editingMatch.teamA, editingMatch.teamB].map((team, idx) => {
                  if (!team) return null
                  const isSelected = selectedWinnerId === team.id
                  return (
                    <Fragment key={team.id}>
                      {idx === 1 && (
                        <div className="flex items-center gap-3 py-0.5">
                          <span className="h-px flex-1 bg-rule" />
                          <span className="bg-[#0B0B10] px-3 py-0.5 font-display text-xs tracking-[0.2em] text-[#F5C518]">
                            VS
                          </span>
                          <span className="h-px flex-1 bg-rule" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWinnerId(team.id)
                          setModalError('')
                        }}
                        className={`flex w-full items-center gap-3.5 border-2 p-4 text-left transition-all ${
                          isSelected
                            ? 'border-[#16A34A] bg-gradient-to-r from-[#DCFCE7] to-[#F0FDF4] shadow-[4px_4px_0_0_#16A34A]'
                            : 'border-ink bg-white hover:border-[#ED1C24] hover:bg-red-50/40'
                        }`}
                      >
                        <TeamEmblem name={team.name} logoUrl={team.logoUrl} seed={team.seedRank} size="lg" />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {team.seedRank && (
                              <span
                                className={`px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                                  team.seedRank <= 2
                                    ? 'bg-[#F5C518] text-black'
                                    : 'bg-[#0B0B10] text-white'
                                }`}
                              >
                                #{team.seedRank}
                              </span>
                            )}
                            {isSelected && (
                              <span className="bg-[#16A34A] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                                Winner
                              </span>
                            )}
                          </div>
                          <span className="mt-1 block break-words text-base font-extrabold leading-tight text-ink">
                            {team.name}
                          </span>
                        </div>

                        <div
                          className={`grid h-7 w-7 shrink-0 place-items-center border-2 transition-colors ${
                            isSelected
                              ? 'border-[#16A34A] bg-[#16A34A] text-white'
                              : 'border-zinc-400 bg-white'
                          }`}
                        >
                          {isSelected && <Check size={16} strokeWidth={3} />}
                        </div>
                      </button>
                    </Fragment>
                  )
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-rule bg-surface px-5 py-3.5">
              {editingMatchCompleted ? (
                <button
                  type="button"
                  onClick={() => handleResetMatch(editingMatchId)}
                  disabled={saving}
                  className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#DC2626] hover:underline"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingMatchId(null)}
                  disabled={saving}
                  className="text-xs font-bold uppercase tracking-wider text-muted hover:text-ink"
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                onClick={handleConfirmWinner}
                disabled={saving || !selectedWinnerId}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-[#ED1C24] to-[#B91C1C] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Crown size={14} />
                {saving ? 'Saving…' : 'Confirm Winner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =====================================================================
   SUB-COMPONENTS
   ===================================================================== */

function HeroStatTile({
  value,
  label,
  colorClass,
}: {
  value: number
  label: string
  colorClass: string
}) {
  return (
    <div className={`min-w-[58px] border px-2.5 py-2.5 text-center sm:min-w-[68px] sm:px-3 ${colorClass}`}>
      <span className="block font-sans text-xl font-extrabold leading-none tabular-nums sm:text-2xl">
        {value}
      </span>
      <span className="mt-1 block text-[9px] font-extrabold uppercase tracking-widest opacity-85">
        {label}
      </span>
    </div>
  )
}

function BracketColHeader({
  title,
  subtitle,
  accent,
}: {
  title: string
  subtitle: string
  accent: StageTheme
}) {
  return (
    <div className={`px-3 py-2 text-center shadow-sm ${THEME_HEADER_BG[accent]}`}>
      <span className="block text-[9px] font-extrabold uppercase tracking-[0.16em] opacity-90">
        {title}
      </span>
      <span className="block text-xs font-extrabold uppercase tracking-wider">{subtitle}</span>
    </div>
  )
}

function BracketMatchCard({
  match,
  nodeId,
  highlightTopSeed = false,
  isGrandFinal = false,
  isDisqualified,
  isReadOnly,
  onOpen,
  onReset,
  nextSlotHint,
}: {
  match: PlayoffMatchState<PlayoffMatchId>
  nodeId: Top10PlayoffMatchId
  highlightTopSeed?: boolean
  isGrandFinal?: boolean
  isDisqualified: (id?: string | null, name?: string | null) => boolean
  isReadOnly: boolean
  onOpen: () => void
  onReset: () => void
  nextSlotHint: string
}) {
  if (!match) return null
  const theme = getMatchTheme(nodeId)
  const status = getNormalizedMatchStatus(match.status)
  const isCompleted = status === 'COMPLETED'
  const isLive = status === 'LIVE'
  const ready = Boolean(match.teamA && match.teamB && !match.teamA.isTBD && !match.teamB.isTBD)

  const renderTeamRow = (slot: PlayoffParticipant | null, placeholder: string) => {
    const isWinner = isCompleted && slot && match.winnerId === slot.id
    const isLoser = isCompleted && slot && match.winnerId && match.winnerId !== slot.id
    const disq = slot ? isDisqualified(slot.id, slot.name) : false
    const isTop2 = Boolean(highlightTopSeed && slot?.seedRank && slot.seedRank <= 2)

    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs transition-colors ${
          disq
            ? 'bg-red-50 text-red-700'
            : isWinner
              ? isGrandFinal
                ? 'bg-gradient-to-r from-[#FEF08A] to-[#FEF9C3] font-extrabold text-black'
                : 'bg-[#DCFCE7] font-extrabold text-[#14532D]'
              : isLoser
                ? 'bg-zinc-50 text-zinc-400'
                : 'bg-white text-ink'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`grid h-5 min-w-6 shrink-0 place-items-center px-1 font-mono text-[9px] font-extrabold ${
              disq
                ? 'bg-[#ED1C24] text-white'
                : isWinner
                  ? 'bg-[#16A34A] text-white'
                  : isTop2
                    ? 'bg-gradient-to-br from-[#F5C518] to-[#C99700] text-black'
                    : slot?.seedRank
                      ? 'bg-[#0B0B10] text-white'
                      : 'border border-dashed border-zinc-400 bg-zinc-100 text-zinc-500'
            }`}
          >
            {disq ? 'DQ' : slot?.seedRank ? `#${slot.seedRank}` : '–'}
          </span>
          {slot && !slot.isTBD ? (
            <span className={`truncate text-[12px] ${disq || isLoser ? 'line-through' : 'font-bold'}`}>
              {slot.name}
            </span>
          ) : (
            <span className="truncate text-[11px] font-medium italic text-zinc-400">{placeholder}</span>
          )}
        </div>
        {isWinner && !disq && (
          <span className="shrink-0">
            {isGrandFinal ? (
              <Crown size={14} className="text-[#A16207]" />
            ) : (
              <CheckCircle2 size={14} className="text-[#16A34A]" />
            )}
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      data-match-node={nodeId}
      className={`flex flex-col overflow-hidden border-2 bg-white shadow-[0_6px_20px_rgba(0,0,0,0.45)] ${
        isGrandFinal
          ? 'border-[#F5C518] shadow-[0_0_24px_rgba(245,197,24,0.28)]'
          : isLive
            ? 'border-[#ED1C24] shadow-[0_0_20px_rgba(237,28,36,0.35)]'
            : isCompleted
              ? 'border-[#22C55E]'
              : THEME_BORDER[theme]
      }`}
    >
      {/* Colored Header */}
      <div className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 ${THEME_HEADER_BG[theme]}`}>
        <span className="truncate text-[10px] font-extrabold uppercase tracking-wider">
          {match.matchCode || `M${match.matchNumber}`} ·{' '}
          {match.stageName.replace('QUARTER-FINAL ', 'QF ').replace('PRELIMINARY ', 'PRELIM ')}
        </span>
        <StatusBadge status={status} compact onColor />
      </div>

      {/* Team Rows */}
      <div className="divide-y divide-zinc-200">
        {renderTeamRow(match.teamA, match.teamAPlaceholder || 'TBD')}
        {renderTeamRow(match.teamB, match.teamBPlaceholder || 'TBD')}
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-100 px-2.5 py-1.5">
        <span className="truncate text-[9px] font-bold uppercase tracking-wider text-zinc-600">
          {nextSlotHint}
        </span>

        {!isReadOnly && (ready || isCompleted) && (
          <div className="flex shrink-0 items-center gap-1">
            {isCompleted && (
              <button
                type="button"
                onClick={onReset}
                title="Reset match"
                className="grid h-6 w-6 place-items-center bg-white text-zinc-600 hover:bg-[#DC2626] hover:text-white"
              >
                <RotateCcw size={11} />
              </button>
            )}
            <button
              type="button"
              onClick={onOpen}
              className={`px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider transition-colors ${
                isCompleted
                  ? 'bg-[#0B0B10] text-white hover:bg-[#2563EB]'
                  : 'bg-[#ED1C24] text-white hover:bg-[#B91C1C]'
              }`}
            >
              {isCompleted ? 'Edit' : 'Enter'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function StageStepCard({
  stepNumber,
  title,
  subtitle,
  accent,
  isActive,
  isDone,
}: {
  stepNumber: string
  title: string
  subtitle: string
  accent: StageTheme
  isActive?: boolean
  isDone?: boolean
}) {
  return (
    <div
      className={`flex items-center gap-3 border-2 p-3 transition-all ${
        isDone
          ? 'border-[#16A34A] bg-[#F0FDF4]'
          : isActive
            ? `${THEME_BORDER[accent]} bg-white shadow-[3px_3px_0_0_#000000]`
            : 'border-rule bg-surface'
      }`}
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center font-display text-sm tracking-wider ${
          isDone ? 'bg-[#16A34A] text-white' : THEME_HEADER_BG[accent]
        }`}
      >
        {isDone ? <Check size={15} strokeWidth={3} /> : stepNumber}
      </span>
      <div className="min-w-0">
        <span className="block truncate text-xs font-extrabold uppercase tracking-wider text-ink">
          {title}
        </span>
        <span className="block truncate text-[11px] font-medium text-muted">{subtitle}</span>
      </div>
    </div>
  )
}

function StatusBadge({
  status,
  compact = false,
  onColor = false,
}: {
  status: PlayoffMatchLifecycleStatus
  compact?: boolean
  onColor?: boolean
}) {
  const cls = onColor
    ? status === 'COMPLETED'
      ? 'bg-[#16A34A] text-white'
      : status === 'LIVE'
        ? 'bg-white text-[#DC2626]'
        : status === 'CANCELLED'
          ? 'bg-black/50 text-red-200'
          : 'bg-black/30 text-white'
    : status === 'COMPLETED'
      ? 'bg-[#16A34A] text-white'
      : status === 'LIVE'
        ? 'bg-[#ED1C24] text-white'
        : status === 'CANCELLED'
          ? 'bg-red-100 text-[#991B1B]'
          : 'bg-zinc-200 text-zinc-700'

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 font-extrabold uppercase tracking-wider ${
        compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-2 py-0.5 text-[9px]'
      } ${cls}`}
    >
      {status === 'LIVE' && <span className="h-1.5 w-1.5 animate-pulse bg-current" />}
      {status === 'COMPLETED' ? 'DONE' : status}
    </span>
  )
}

function OutcomePill({ outcome }: { outcome: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    CHAMPION: { label: '🏆 Champion', cls: 'bg-[#F5C518] text-black' },
    RUNNER_UP: { label: '🥈 Runner-up', cls: 'bg-zinc-200 text-black' },
    WIN: { label: 'Won', cls: 'bg-[#16A34A] text-white' },
    LOSS_SECOND_CHANCE: { label: 'To Q2', cls: 'bg-[#D97706] text-white' },
    LOSS_ELIMINATED: { label: 'Eliminated', cls: 'bg-[#DC2626] text-white' },
    LIVE: { label: 'Live', cls: 'bg-[#ED1C24] text-white' },
    CANCELLED: { label: 'Cancelled', cls: 'bg-zinc-700 text-zinc-200' },
    UPCOMING: { label: 'Upcoming', cls: 'bg-zinc-700 text-zinc-200' },
  }
  const meta = map[outcome] || map.UPCOMING
  return (
    <span className={`px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${meta.cls}`}>
      {meta.label}
    </span>
  )
}

function ResultPodiumCard({
  rankLabel,
  team,
  subtitle,
  variant,
}: {
  rankLabel: string
  team?: PlayoffParticipant | null
  subtitle: string
  variant: 'gold' | 'silver' | 'bronze'
}) {
  const styles =
    variant === 'gold'
      ? 'border-[#C99700] bg-gradient-to-br from-[#0B0B10] via-[#261B00] to-[#0B0B10] text-white'
      : variant === 'silver'
        ? 'border-zinc-400 bg-gradient-to-br from-[#18181B] to-[#3F3F46] text-white'
        : 'border-[#B45309] bg-gradient-to-br from-[#451A03] to-[#78350F] text-white'

  const iconBg =
    variant === 'gold'
      ? 'bg-gradient-to-br from-[#FDE047] to-[#C99700] text-black'
      : variant === 'silver'
        ? 'bg-gradient-to-br from-zinc-100 to-zinc-400 text-black'
        : 'bg-gradient-to-br from-amber-300 to-amber-700 text-black'

  return (
    <div className={`border-2 p-5 shadow-md ${styles}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FDE68A]">
          {rankLabel}
        </span>
        <span className={`grid h-8 w-8 place-items-center ${iconBg}`}>
          {variant === 'gold' ? <Crown size={16} /> : <Medal size={16} />}
        </span>
      </div>
      <h4 className="mt-3 truncate font-sans text-2xl font-extrabold uppercase tracking-tight text-white">
        {team ? team.name : 'Pending'}
      </h4>
      <p className="mt-1 text-xs font-medium text-white/75">
        {team?.seedRank ? `Seed #${team.seedRank} · ` : ''}
        {subtitle}
      </p>
    </div>
  )
}

function TeamEmblem({
  name,
  logoUrl,
  seed,
  size = 'md',
  isEliminated = false,
}: {
  name: string
  logoUrl?: string | null
  seed?: number
  size?: 'sm' | 'md' | 'lg'
  isEliminated?: boolean
}) {
  const initials = useMemo(() => {
    if (!name) return 'EK'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
  }, [name])

  const dim =
    size === 'lg'
      ? 'h-12 w-12 text-sm'
      : size === 'sm'
        ? 'h-5 w-5 text-[9px]'
        : 'h-7 w-7 text-[11px]'

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={name}
        className={`${dim} shrink-0 border-2 border-ink object-cover`}
      />
    )
  }

  return (
    <div
      className={`flex ${dim} shrink-0 items-center justify-center border font-display tracking-wider ${
        isEliminated
          ? 'border-red-500 bg-red-100 text-red-700'
          : getTeamEmblemColor(seed)
      }`}
    >
      {initials}
    </div>
  )
}
