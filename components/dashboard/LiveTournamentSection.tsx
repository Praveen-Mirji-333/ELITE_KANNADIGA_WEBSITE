'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Trophy,
  Swords,
  Radio,
  Flame,
  Users,
  RefreshCw,
  Crown,
  Medal,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Sparkles,
  ChevronRight,
  Shield,
  Star,
} from 'lucide-react'
import type { Tournament, TournamentRegistration, Profile } from '../../lib/types'
import { fetchTournaments, fetchTournamentRegistrationsForAdmin, fetchSiteSettingText } from '../../lib/supabase'
import { fetchLeagueSeasons, fetchLeagueData, type LeagueData } from '../../lib/league-service'
import { computeStandings } from '../../lib/league'
import { TournamentRegisterModal } from '../tournaments/TournamentRegisterModal'
import { fetchPlayoffData, isTop10Bracket } from '../../lib/playoff-service'
import type { PlayoffBracketData } from '../../lib/playoff-types'
import { PlayoffBracketGraph } from '../admin/announcements/PlayoffBracketGraph'

interface LiveTournamentSectionProps {
  currentUserProfile: Profile | null
  onProfileUpdated?: () => void
}

export function LiveTournamentSection({
  currentUserProfile,
  onProfileUpdated,
}: LiveTournamentSectionProps) {
  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [selectedTourneyId, setSelectedTourneyId] = useState<string>('')
  const [seasons, setSeasons] = useState<any[]>([])
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('')
  const [leagueData, setLeagueData] = useState<LeagueData | null>(null)
  const [playoffData, setPlayoffData] = useState<PlayoffBracketData | null>(null)
  const [viewMode, setViewMode] = useState<'standings' | 'playoffs'>('standings')
  const [registeredTeams, setRegisteredTeams] = useState<TournamentRegistration[]>([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [registerModalOpen, setRegisterModalOpen] = useState(false)

  // 1. Load tournaments and respect URL ?tournament= or live_tournament_id from site_settings
  const loadTournaments = useCallback(async () => {
    try {
      const [list, featuredId] = await Promise.all([
        fetchTournaments(),
        fetchSiteSettingText('live_tournament_id', ''),
      ])
      setTournaments(list)
      if (list.length > 0) {
        const urlTourneyId =
          typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tournament') : null
        if (urlTourneyId && list.some((t) => t.id === urlTourneyId)) {
          setSelectedTourneyId(urlTourneyId)
        } else if (featuredId && list.some((t) => t.id === featuredId)) {
          setSelectedTourneyId(featuredId)
        } else {
          // Priority to tournament with registration_open or live, otherwise the latest
          const active = list.find((t) => t.status === 'registration_open' || t.status === 'live') || list[0]
          setSelectedTourneyId(active.id)
        }
      }
    } catch (err) {
      console.error('Failed to load tournaments in LiveTournamentSection:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTournaments()
  }, [loadTournaments])

  // Support direct deep links like /live?view=playoffs&tournament=<id>
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const viewParam = params.get('view')
    const tParam = params.get('tournament')
    if (viewParam === 'playoffs') {
      setViewMode('playoffs')
    }
    if (tParam) {
      setSelectedTourneyId(tParam)
    }
  }, [])

  // Listen for admin changes to live_tournament_id in real-time
  useEffect(() => {
    const handleSettingsUpdate = async () => {
      const featuredId = await fetchSiteSettingText('live_tournament_id', '')
      if (featuredId) {
        setSelectedTourneyId(featuredId)
      }
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('site_settings_updated', handleSettingsUpdate)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('site_settings_updated', handleSettingsUpdate)
      }
    }
  }, [])

  // 2. Load seasons and registrations for the selected tournament
  const loadTournamentDetails = useCallback(async (tourneyId: string) => {
    if (!tourneyId) return
    setRefreshing(true)
    try {
      // Fetch registrations for this tournament (with automatic fallback to archived snapshot)
      const regs = await fetchTournamentRegistrationsForAdmin(tourneyId)
      setRegisteredTeams(regs)

      // Fetch league seasons
      const { seasons: sList } = await fetchLeagueSeasons(tourneyId)
      setSeasons(sList || [])
      if (sList && sList.length > 0) {
        // Select active season or first
        const activeSeason = sList.find((s) => s.status === 'active') || sList[0]
        setSelectedSeasonId(activeSeason.id)
      } else {
        setSelectedSeasonId('')
        setLeagueData(null)
      }
    } catch (err) {
      console.error('Error loading tournament details:', err)
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (selectedTourneyId) {
      loadTournamentDetails(selectedTourneyId)
    }
  }, [selectedTourneyId, loadTournamentDetails])

  // 3. Load league data when season changes
  const loadSeasonLeagueData = useCallback(async (seasonId: string, tourneyId?: string) => {
    if (!seasonId) {
      setLeagueData(null)
      setPlayoffData(null)
      return
    }
    setRefreshing(true)
    try {
      const [res, playoffs] = await Promise.all([
        fetchLeagueData(seasonId, tourneyId),
        fetchPlayoffData(seasonId, tourneyId),
      ])
      if (res.success && res.data) {
        setLeagueData(res.data)
      } else {
        setLeagueData(null)
      }
      setPlayoffData(playoffs)
    } catch (err) {
      console.error('Error fetching league data:', err)
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (selectedSeasonId) {
      loadSeasonLeagueData(selectedSeasonId, selectedTourneyId)
    }
  }, [selectedSeasonId, selectedTourneyId, loadSeasonLeagueData])

  // Refresh live registrations, points table & Playoffs when admin edits a tournament/team
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleUpdated = () => {
      loadTournaments()
      if (selectedTourneyId) {
        loadTournamentDetails(selectedTourneyId)
      }
      if (selectedSeasonId) {
        loadSeasonLeagueData(selectedSeasonId, selectedTourneyId)
      }
    }
    window.addEventListener('tournaments_updated', handleUpdated)
    window.addEventListener('site_settings_updated', handleUpdated)
    return () => {
      window.removeEventListener('tournaments_updated', handleUpdated)
      window.removeEventListener('site_settings_updated', handleUpdated)
    }
  }, [selectedTourneyId, selectedSeasonId, loadTournaments, loadTournamentDetails, loadSeasonLeagueData])

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedTourneyId) || null,
    [tournaments, selectedTourneyId]
  )

  const activeSeason = useMemo(
    () => seasons.find((s) => s.id === selectedSeasonId) || null,
    [seasons, selectedSeasonId]
  )

  // Compute live standings with points, rounds lost, and eliminated teams pushed below active squads
  const standings = useMemo(() => {
    if (!leagueData || !leagueData.teams || !leagueData.pairings) return []
    const completedTeamIds = new Set<string>()
    for (const pairing of leagueData.pairings) {
      if (pairing.status !== 'completed') continue
      completedTeamIds.add(pairing.team_a_id)
      completedTeamIds.add(pairing.team_b_id)
    }
    const rankedTeams = leagueData.teams.filter(
      (team) => team.status === 'active' || team.is_eliminated || completedTeamIds.has(team.registration_id)
    )
    const winPts = leagueData.season?.win_points || 3
    return computeStandings(rankedTeams, leagueData.pairings, leagueData.results || [], winPts)
  }, [leagueData])

  // Seeded registrations sorted with non-eliminated squads first (#1..#N) and eliminated last
  const sortedRegisteredTeams = useMemo(() => {
    const elimLookup = new Set(
      (leagueData?.teams || []).filter((t) => t.is_eliminated).map((t) => t.registration_id)
    )
    const enriched = registeredTeams.map((team) => ({
      ...team,
      is_eliminated: Boolean(team.is_eliminated || elimLookup.has(team.id)),
    }))
    return enriched.sort((a, b) => Number(Boolean(a.is_eliminated)) - Number(Boolean(b.is_eliminated)))
  }, [registeredTeams, leagueData])

  // Check if current user is registered in this tournament
  const userRegistration = useMemo(() => {
    if (!currentUserProfile) return null
    return registeredTeams.find((r) => r.user_id === currentUserProfile.id) || null
  }, [registeredTeams, currentUserProfile])

  // Check recent match results
  const recentPairings = useMemo(() => {
    if (!leagueData?.pairings) return []
    const resultsMap = new Map((leagueData.results || []).map((r) => [r.pairing_id, r]))
    const teamMap = new Map((leagueData.teams || []).map((t) => [t.registration_id, t.team_name]))

    return leagueData.pairings
      .filter((p) => p.status === 'completed' || p.status === 'locked')
      .slice(-6)
      .map((p) => ({
        ...p,
        teamAName: teamMap.get(p.team_a_id) || 'Team A',
        teamBName: teamMap.get(p.team_b_id) || 'Team B',
        result: resultsMap.get(p.id),
      }))
  }, [leagueData])

  const handleRefresh = async () => {
    if (selectedTourneyId) {
      await loadTournamentDetails(selectedTourneyId)
    }
    if (selectedSeasonId) {
      await loadSeasonLeagueData(selectedSeasonId, selectedTourneyId)
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center border border-ink bg-surface p-8 text-center">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand-red">
          <RefreshCw size={14} className="animate-spin" /> Loading live tournament data...
        </p>
      </div>
    )
  }

  if (tournaments.length === 0) {
    return (
      <div className="border border-rule bg-surface p-10 text-center">
        <span className="mx-auto mb-3 grid h-12 w-12 place-items-center border border-ink bg-paper text-brand-red">
          <Radio size={22} />
        </span>
        <h4 className="font-sans text-base font-bold uppercase text-ink">No live tournaments</h4>
        <p className="mt-1 text-xs text-muted">There are no tournaments scheduled at the moment.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Tournament Switcher */}
      <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.06)] sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#b40e15] via-[#ed1c24] to-[#2b59ff]"
        />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#b40e15] to-[#ed1c24] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-xs">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden="true" />
                LIVE ARENA
              </span>
              {selectedTournament?.status === 'registration_open' && (
                <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#d91c24]">
                  Reg Open
                </span>
              )}
              {selectedTournament?.status === 'live' && (
                <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#2563eb]">
                  Live Now
                </span>
              )}
            </div>

            <h3 className="font-sans text-2xl font-black italic uppercase tracking-tight text-ink sm:text-3xl">
              {selectedTournament?.title || 'TOURNAMENT LIVE'}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-semibold text-neutral-600">
                Mode: <strong className="text-ink">{selectedTournament?.game_mode}</strong>
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-red-200/80 bg-red-50/70 px-2 py-0.5 font-semibold text-neutral-600">
                Prize: <strong className="text-[#d91c24]">{selectedTournament?.prize_pool}</strong>
              </span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            {/* Tournament Selector */}
            {tournaments.length > 1 && (
              <select
                value={selectedTourneyId}
                onChange={(e) => setSelectedTourneyId(e.target.value)}
                className="w-full cursor-pointer rounded-xl border border-neutral-300 bg-[#f8f9fc] px-3.5 py-2 text-xs font-extrabold text-ink outline-none transition-colors hover:border-neutral-400 focus:border-[#d91c24] sm:w-auto sm:min-w-[230px]"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} {t.status === 'registration_open' ? '(Reg Open)' : ''}
                  </option>
                ))}
              </select>
            )}

            <div className="flex w-full items-center gap-2 sm:w-auto">
              {/* Refresh Button */}
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-ink shadow-2xs transition-colors hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-50 sm:flex-initial"
                title="Refresh live points & matches"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>

              {/* Register CTA Button */}
              {((selectedTournament?.status === 'registration_open' && !userRegistration) ||
                currentUserProfile?.role === 'admin') && (
                <button
                  type="button"
                  onClick={() => setRegisterModalOpen(true)}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#b40e15] to-[#e01e26] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition-all hover:brightness-110 sm:flex-initial"
                  title={currentUserProfile?.role === 'admin' ? 'Admin team registration' : 'Register for tournament'}
                >
                  {currentUserProfile?.role === 'admin' && selectedTournament?.status !== 'registration_open'
                    ? 'Admin register'
                    : 'Register'}
                  <ChevronRight size={14} />
                </button>
              )}
            </div>

            {userRegistration && (
              <span className="inline-flex w-full items-center justify-center gap-1.5 truncate rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700 sm:w-auto">
                <CheckCircle2 size={12} />
                Registered: {userRegistration.team_name || userRegistration.captain_name}
              </span>
            )}
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-neutral-200/80 pt-4 sm:grid-cols-4">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#f8f9fc] p-3.5">
            <div className="min-w-0">
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-neutral-500">
                <span className="sm:hidden">Squads</span>
                <span className="hidden sm:inline">Registered squads</span>
              </span>
              <p className="mt-0.5 truncate font-sans text-lg font-black text-ink tabular-nums sm:text-xl">
                {registeredTeams.length}
                {selectedTournament?.max_slots ? (
                  <span className="text-xs font-semibold text-neutral-500"> / {selectedTournament.max_slots}</span>
                ) : null}
              </p>
            </div>
            <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2563eb] sm:grid">
              <Users size={16} />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#f8f9fc] p-3.5">
            <div className="min-w-0">
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-neutral-500">
                <span className="sm:hidden">Season</span>
                <span className="hidden sm:inline">Active season</span>
              </span>
              <p className="mt-0.5 truncate font-sans text-lg font-black text-[#d91c24] sm:text-xl">
                {activeSeason?.name || (seasons.length > 0 ? seasons[0].name : 'Pending draw')}
              </p>
            </div>
            <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-50 text-[#d91c24] sm:grid">
              <Trophy size={16} />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#f8f9fc] p-3.5">
            <div className="min-w-0">
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-neutral-500">
                <span className="sm:hidden">Played</span>
                <span className="hidden sm:inline">Matches played</span>
              </span>
              <p className="mt-0.5 truncate font-sans text-lg font-black text-ink tabular-nums sm:text-xl">
                {leagueData?.results?.length || 0}
              </p>
            </div>
            <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 sm:grid">
              <Swords size={16} />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#f8f9fc] p-3.5">
            <div className="min-w-0">
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-neutral-500">
                <span className="sm:hidden">Tie-break</span>
                <span className="hidden sm:inline">Tie-breaker rule</span>
              </span>
              <p className="mt-1 truncate text-xs font-extrabold leading-snug text-ink">
                PTS → fewer R. lost
              </p>
            </div>
            <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 sm:grid">
              <Shield size={16} />
            </span>
          </div>
        </div>
      </div>

      {/* 2. Season Selector if multiple seasons exist */}
      {seasons.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-neutral-500">Select season:</span>
          <div className="flex flex-wrap gap-2">
            {seasons.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSeasonId(s.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider transition-all ${
                  selectedSeasonId === s.id
                    ? 'bg-gradient-to-r from-[#b40e15] to-[#e01e26] text-white shadow-xs'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Playoff / Points Table View Selector */}
      {playoffData && (
        <div className="flex gap-1.5 rounded-xl border border-neutral-200 bg-neutral-100/90 p-1.5">
          <button
            type="button"
            onClick={() => setViewMode('standings')}
            className={`flex-1 cursor-pointer rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.1em] transition-all ${
              viewMode === 'standings'
                ? 'bg-white text-ink shadow-xs'
                : 'text-neutral-500 hover:text-ink'
            }`}
          >
            Points table &amp; results
          </button>
          <button
            type="button"
            onClick={() => setViewMode('playoffs')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.1em] transition-all ${
              viewMode === 'playoffs'
                ? 'bg-[#2563eb] text-white shadow-xs'
                : 'text-neutral-500 hover:text-ink'
            }`}
          >
            <Trophy size={13} /> IPL Playoffs ({isTop10Bracket(playoffData) ? 'Top 10' : 'Top 6'})
            {playoffData.champion && (
              <span className="rounded-full bg-[#ed1c24] px-2 py-0.5 text-[10px] font-black uppercase text-white">
                Won
              </span>
            )}
          </button>
        </div>
      )}

      {/* Render Playoff Graph if in playoff view */}
      {viewMode === 'playoffs' && playoffData ? (
        <PlayoffBracketGraph
          bracket={playoffData}
          standings={standings}
          seasonName={activeSeason?.name || 'Playoffs'}
          isReadOnly={true}
        />
      ) : (
        <>
          {/* 3. Live Points Table (Standings) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                <Trophy size={14} className="text-brand-red" /> Live points table
              </p>
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                Win = {activeSeason?.win_points || 3} PTS • Tied teams ranked by lowest rounds lost
              </span>
            </div>

            {standings.length > 0 ? (
              <div className="space-y-1.5">
                {standings.map((row) => {
                  const isEliminated = Boolean(row.isEliminated)
                  const isUserTeam =
                    userRegistration &&
                    (userRegistration.team_name === row.teamName ||
                      userRegistration.captain_name === row.teamName)

                  const cardStyle = isEliminated
                    ? 'border-red-300 bg-gradient-to-r from-red-50/90 via-white to-red-50/50 shadow-[0_1px_4px_rgba(237,28,36,0.08)]'
                    : row.rank === 1
                      ? 'border-amber-400/90 bg-gradient-to-r from-[#fff8dc] via-[#fffdf2] to-[#fff5cc] shadow-[0_2px_10px_rgba(245,158,11,0.12)]'
                      : row.rank === 2
                        ? 'border-slate-300 bg-gradient-to-r from-[#f1f5f9] via-[#f8fafc] to-[#eef2f6] shadow-[0_2px_8px_rgba(100,116,139,0.09)]'
                        : row.rank === 3
                          ? 'border-orange-300 bg-gradient-to-r from-[#fff3eb] via-[#fff9f5] to-[#ffede0] shadow-[0_2px_8px_rgba(234,88,12,0.09)]'
                          : isUserTeam
                            ? 'border-brand-red/70 bg-red-50/30 shadow-[0_1px_4px_rgba(237,28,36,0.08)]'
                            : 'border-neutral-200 bg-white hover:border-neutral-300 shadow-[0_1px_3px_rgba(0,0,0,0.04)]'

                  const initials = (row.teamName || 'SQ')
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('')

                  const emblemPalette =
                    row.rank === 1
                      ? { stroke: '#d97706', fill: '#f59e0b', text: '#92400e' }
                      : row.rank === 2
                        ? { stroke: '#64748b', fill: '#94a3b8', text: '#334155' }
                        : { stroke: '#c2410c', fill: '#ea580c', text: '#9a3412' }

                  return (
                    <div
                      key={row.teamId}
                      className={`relative flex flex-row items-center justify-between gap-2 overflow-hidden rounded-xl border px-2 py-1.5 transition-all sm:px-3.5 sm:py-2 ${cardStyle}`}
                    >
                      {!isEliminated && row.rank === 1 && (
                        <Crown
                          size={44}
                          className="pointer-events-none absolute left-[52%] top-1/2 hidden -translate-y-1/2 text-amber-400/20 sm:block"
                        />
                      )}

                      {/* Left: Rank Emblem + Team Avatar + Name & Qualification Badges */}
                      <div className="relative z-10 flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
                        {isEliminated ? (
                          <span className="inline-flex h-6 min-w-[2.15rem] shrink-0 items-center justify-center rounded-md bg-brand-red px-1.5 font-sans text-[10px] font-black uppercase tracking-wider text-white sm:h-7 sm:min-w-[2.5rem]">
                            ELIM
                          </span>
                        ) : row.rank >= 1 && row.rank <= 3 ? (
                          <div
                            className="relative flex h-7 w-9 shrink-0 items-center justify-center sm:h-8 sm:w-10"
                            title={`Rank #${row.rank}`}
                          >
                            <svg viewBox="0 0 44 36" className="h-full w-full" aria-hidden="true">
                              {row.rank === 1 && (
                                <path
                                  d="M16 7 L19 3 L22 6.5 L25 3 L28 7 L27 9.5 H17 Z"
                                  fill={emblemPalette.fill}
                                />
                              )}
                              <path
                                d="M12 29 C6 25, 4 17, 7 10 C8 14, 9 16, 11 18 C8 19, 8 23, 12 29 Z"
                                fill="none"
                                stroke={emblemPalette.stroke}
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <path
                                d="M15 31 C10 29, 7 25, 6 20 M11 26 C8 24, 6 21, 6 17 M11 20 C8 18, 7 15, 8 12"
                                fill="none"
                                stroke={emblemPalette.fill}
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                              <path
                                d="M32 29 C38 25, 40 17, 37 10 C36 14, 35 16, 33 18 C36 19, 36 23, 32 29 Z"
                                fill="none"
                                stroke={emblemPalette.stroke}
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <path
                                d="M29 31 C34 29, 37 25, 38 20 M33 26 C36 24, 38 21, 38 17 M33 20 C36 18, 37 15, 36 12"
                                fill="none"
                                stroke={emblemPalette.fill}
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </svg>
                            <span
                              className="absolute inset-0 flex items-center justify-center pt-1 font-sans text-xs font-black tracking-tight sm:text-sm"
                              style={{ color: emblemPalette.text }}
                            >
                              #{row.rank}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex h-6 min-w-[2.15rem] shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 px-1.5 font-sans text-[11px] font-extrabold tracking-tight text-ink sm:h-7 sm:min-w-[2.5rem] sm:text-xs">
                            #{row.rank}
                          </span>
                        )}

                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-neutral-200 bg-[#cc182b] font-sans text-[11px] font-bold tracking-wide text-white shadow-xs sm:h-9 sm:w-9 sm:text-xs">
                          {initials}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5">
                            <h3
                              className={`min-w-0 truncate text-xs font-extrabold leading-tight sm:text-[13px] ${
                                isEliminated
                                  ? 'text-brand-red line-through'
                                  : isUserTeam
                                    ? 'text-brand-red'
                                    : 'text-ink'
                              }`}
                            >
                              {row.teamName}
                            </h3>
                            {isEliminated && (
                              <span className="inline-flex shrink-0 items-center rounded-full border border-transparent bg-[#e11d48] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap text-white sm:px-2.5 sm:py-[3px] sm:text-[10px]">
                                Eliminated
                              </span>
                            )}
                            {!isEliminated && row.rank > 0 && row.rank <= 2 && (
                              <span className="inline-flex shrink-0 items-center rounded-full border border-transparent bg-[#e11d48] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap text-white sm:px-2.5 sm:py-[3px] sm:text-[10px]">
                                Top 2 • QF
                              </span>
                            )}
                            {!isEliminated && row.rank > 2 && row.rank <= 6 && (
                              <span className="inline-flex shrink-0 items-center rounded-full border border-transparent bg-[#2563eb] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap text-white sm:px-2.5 sm:py-[3px] sm:text-[10px]">
                                Direct QF
                              </span>
                            )}
                            {!isEliminated && row.rank > 6 && row.rank <= 10 && (
                              <span className="inline-flex shrink-0 items-center rounded-full border border-neutral-400/70 bg-neutral-100 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap text-neutral-900 sm:px-2.5 sm:py-[3px] sm:text-[10px]">
                                Prelim
                              </span>
                            )}
                            {isUserTeam && (
                              <span className="inline-flex shrink-0 items-center rounded-full border border-brand-red/40 bg-red-50 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap text-brand-red sm:px-2.5 sm:py-[3px] sm:text-[10px]">
                                Your Squad
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[10px] leading-tight text-neutral-500 sm:text-[11px]">
                            <span className="hidden sm:inline">{row.played} {row.played === 1 ? 'match' : 'matches'} · </span>
                            {row.wins}W – {row.losses}L
                            <span className="sm:hidden"> · {row.roundsLost} RL</span>
                          </p>
                        </div>
                      </div>

                      {/* Right: Match Stats & Points Columns (Exact Guild Members Proportions) */}
                      <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-3">
                        <div className="hidden border-l border-neutral-200 pl-3 text-right sm:block sm:pl-3.5">
                          <p className="text-xs font-extrabold leading-tight text-ink tabular-nums">
                            {row.played}
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500">
                            P
                          </p>
                        </div>

                        <div className="hidden border-l border-neutral-200 pl-3 text-right sm:block sm:pl-3.5">
                          <p className="text-xs font-extrabold leading-tight text-ink tabular-nums">
                            {row.wins}-{row.losses}
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500">
                            W-L
                          </p>
                        </div>

                        <div className="hidden border-l border-neutral-200 pl-3 text-right sm:block sm:pl-3.5">
                          <p className="font-mono text-xs font-extrabold leading-tight text-[#e11d48] tabular-nums">
                            {row.roundsLost}
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500">
                            R. Lost
                          </p>
                        </div>

                        <div className="hidden border-l border-neutral-200 pl-3 text-right sm:block sm:pl-3.5">
                          <p className="text-xs font-extrabold leading-tight text-ink tabular-nums">
                            {row.diff > 0 ? `+${row.diff}` : row.diff}
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500">
                            Diff
                          </p>
                        </div>

                        <div className="border-neutral-200 text-right sm:min-w-[4.5rem] sm:border-l sm:pl-3.5">
                          <p
                            className={`flex items-center justify-end gap-1 text-xs font-extrabold leading-tight tabular-nums ${
                              isEliminated ? 'text-brand-red line-through' : 'text-ink'
                            }`}
                          >
                            {!isEliminated && (
                              <span className="hidden h-4 w-4 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-100 text-amber-600 sm:inline-flex">
                                <Star size={9} className="fill-current" />
                              </span>
                            )}
                            {isEliminated ? 'OUT' : row.points}
                            <span className="ml-0.5 text-[9px] font-semibold text-neutral-500 sm:hidden">PTS</span>
                          </p>
                          <p className="hidden text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500 sm:block">
                            Points
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : selectedTournament?.status !== 'completed' && registeredTeams.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border border-ink border-l-4 border-l-cobalt bg-surface px-4 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="shrink-0 text-cobalt" />
                    <span className="font-bold text-ink">
                      REGISTRATIONS OPEN: {registeredTeams.length} Squads Confirmed &amp; Seeded
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                    Seeded Standings • Match Wheel Starting Soon
                  </span>
                </div>

                {/* Desktop / Tablet Seeded Table */}
                <div className="hidden overflow-x-auto border border-ink bg-paper md:block">
                  <table className="data-table min-w-[680px]">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Team name</th>
                        <th>Captain IGN</th>
                        <th className="text-center">P</th>
                        <th className="text-center">W</th>
                        <th className="text-center">L</th>
                        <th
                          className="text-center text-brand-red"
                          title="Total Rounds Lost (Tie-breaker: team with fewer lost rounds ranks higher)"
                        >
                          R. LOST
                        </th>
                        <th className="text-center">PTS</th>
                        <th className="text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let activeSeed = 0
                        return sortedRegisteredTeams.map((team) => {
                          const isEliminated = Boolean(team.is_eliminated)
                          const seedNum = isEliminated ? 0 : ++activeSeed
                          const isUserTeam =
                            currentUserProfile && team.user_id === currentUserProfile.id

                          return (
                            <tr
                              key={team.id}
                              className={
                                isEliminated
                                  ? 'border-l-4 border-l-brand-red bg-red-50/90'
                                  : isUserTeam
                                    ? 'border-l-4 border-l-brand-red bg-surface'
                                    : ''
                              }
                            >
                              <td className="font-display text-sm text-muted">
                                {isEliminated ? (
                                  <span className="inline-flex bg-brand-red px-1.5 py-0.5 font-display text-[11px] tracking-wider text-paper">
                                    ELIM
                                  </span>
                                ) : (
                                  String(seedNum).padStart(2, '0')
                                )}
                              </td>
                              <td>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`max-w-[220px] truncate font-bold ${
                                      isEliminated
                                        ? 'text-brand-red line-through'
                                        : isUserTeam
                                          ? 'text-brand-red'
                                          : 'text-ink'
                                    }`}
                                  >
                                    {team.team_name || team.captain_name}
                                  </span>
                                  {isUserTeam && (
                                    <span className="badge badge-brand">Your squad</span>
                                  )}
                                </div>
                              </td>
                              <td className="font-mono text-xs text-muted">
                                {team.captain_name || 'Captain'}
                              </td>
                              <td className="text-center text-muted">0</td>
                              <td className="text-center text-muted">0</td>
                              <td className="text-center text-muted">0</td>
                              <td className="text-center font-mono text-brand-red">0</td>
                              <td className="text-center font-sans text-sm font-bold text-cobalt">0</td>
                              <td className="text-right">
                                {isEliminated ? (
                                  <span className="bg-brand-red px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                                    Eliminated
                                  </span>
                                ) : (
                                  <span className="badge badge-ink">Confirmed</span>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      })()}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Zero-Scroll Seeded Card View */}
                <div className="block space-y-2 md:hidden">
                  {(() => {
                    let activeSeed = 0
                    return sortedRegisteredTeams.map((team) => {
                      const isEliminated = Boolean(team.is_eliminated)
                      const seedNum = isEliminated ? 0 : ++activeSeed
                      const isUserTeam =
                        currentUserProfile && team.user_id === currentUserProfile.id

                      return (
                        <div
                          key={team.id}
                          className={`flex items-center justify-between gap-2 border px-3 py-2 text-xs ${
                            isEliminated
                              ? 'border-2 border-brand-red bg-red-50'
                              : isUserTeam
                                ? 'border-ink border-l-4 border-l-brand-red bg-surface'
                                : 'border-rule bg-paper'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isEliminated ? (
                              <span className="shrink-0 bg-brand-red px-1.5 py-0.5 font-display text-[10px] tracking-wider text-paper">
                                ELIM
                              </span>
                            ) : (
                              <span className="w-6 shrink-0 font-display text-xs text-muted">
                                #{String(seedNum).padStart(2, '0')}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p
                                  className={`truncate text-xs font-bold ${
                                    isEliminated
                                      ? 'text-brand-red line-through'
                                      : isUserTeam
                                        ? 'text-brand-red'
                                        : 'text-ink'
                                  }`}
                                >
                                  {team.team_name || team.captain_name}
                                </p>
                                {isUserTeam && <span className="badge badge-brand shrink-0">You</span>}
                              </div>
                              <p className="truncate font-mono text-[11px] text-muted">
                                Leader: {team.captain_name || 'Captain'}
                              </p>
                            </div>
                          </div>

                          {isEliminated ? (
                            <span className="shrink-0 bg-brand-red px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                              Eliminated
                            </span>
                          ) : (
                            <span className="badge badge-ink shrink-0">0 PTS</span>
                          )}
                        </div>
                      )
                    })
                  })()}
                </div>
              </div>
            ) : (
              <div className="space-y-2 border border-rule bg-surface p-8 text-center">
                <Trophy className="mx-auto text-brand-red" size={28} />
                <p className="text-xs font-bold text-ink">
                  {selectedTournament?.status === 'completed'
                    ? 'Tournament completed — Official winners and final standings are published in Tournaments Results.'
                    : seasons.length > 0
                      ? 'Matches are currently being drawn or scheduled.'
                      : 'Registrations are open! Points table will go live once tournament wheel matches begin.'}
                </p>
                <p className="text-xs text-muted">
                  {selectedTournament?.status === 'completed'
                    ? 'Visit the Tournaments page and click Results to view the final leaderboard and champions.'
                    : 'No squads registered yet. Register your squad above to be placed on the points table!'}
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* 4. Recent Live Matches Feed (if pairings exist) */}
      {recentPairings.length > 0 && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
            <Swords size={14} className="text-brand-red" /> Recent match results &amp; schedule
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {recentPairings.map((p) => {
              const completed = p.status === 'completed' && p.result
              return (
                <div
                  key={p.id}
                  className={`border p-4 ${
                    completed ? 'border-rule bg-paper' : 'border-ink border-l-4 border-l-brand-red bg-surface'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-cobalt">
                      {p.label || `R${p.round_number}-M${p.match_number}`}
                    </span>
                    <span className={`badge ${completed ? 'badge-ink' : 'badge-brand'}`}>
                      {completed ? 'Finished' : 'Locked on wheel'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`flex-1 truncate text-right font-bold ${
                        completed && p.result?.winner_id === p.team_a_id ? 'text-brand-red' : 'text-ink'
                      }`}
                    >
                      {p.teamAName}
                    </span>
                    <span className="shrink-0 border border-ink bg-surface px-2.5 py-1 font-display text-xs tracking-wider text-ink">
                      {completed
                        ? `${p.result?.team_a_score} – ${p.result?.team_b_score}`
                        : 'VS'}
                    </span>
                    <span
                      className={`flex-1 truncate text-left font-bold ${
                        completed && p.result?.winner_id === p.team_b_id ? 'text-brand-red' : 'text-ink'
                      }`}
                    >
                      {p.teamBName}
                    </span>
                  </div>

                  {completed && p.result && (
                    <div className="mt-2 border-t border-rule pt-2 text-center font-mono text-[11px] text-muted">
                      Rounds Lost: {p.teamAName} ({p.result.team_a_rounds_lost ?? 0}) • {p.teamBName} (
                      {p.result.team_b_rounds_lost ?? 0})
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 5. Registered Teams Pool */}
      {selectedTournament?.status !== 'completed' && registeredTeams.length > 0 && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
            <Users size={14} className="text-cobalt" /> Registered squads ({registeredTeams.length})
          </p>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {sortedRegisteredTeams.slice(0, 15).map((team, idx) => {
              const isEliminated = Boolean(team.is_eliminated)
              return (
                <div
                  key={team.id}
                  className={`flex min-w-0 items-center justify-between gap-2 border px-3 py-2 text-xs ${
                    isEliminated
                      ? 'border-brand-red bg-red-50'
                      : 'border-rule bg-paper'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-mono text-xs text-muted">{idx + 1}.</span>
                    <span
                      className={`truncate font-bold ${
                        isEliminated ? 'text-brand-red line-through' : 'text-ink'
                      }`}
                    >
                      {team.team_name || team.captain_name}
                    </span>
                  </div>
                  {isEliminated ? (
                    <span className="shrink-0 bg-brand-red px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-paper">
                      Eliminated
                    </span>
                  ) : (
                    <span className="badge badge-ink hidden shrink-0 sm:inline-flex">
                      Confirmed
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {registeredTeams.length > 15 && (
            <p className="text-center text-xs text-muted">
              + {registeredTeams.length - 15} more squads confirmed in this tournament.
            </p>
          )}
        </div>
      )}

      {/* Registration Modal */}
      {selectedTournament && (
        <TournamentRegisterModal
          isOpen={registerModalOpen}
          onClose={() => setRegisterModalOpen(false)}
          tournament={selectedTournament}
          currentUserProfile={currentUserProfile}
          onSuccess={() => {
            setRegisterModalOpen(false)
            if (selectedTourneyId) loadTournamentDetails(selectedTourneyId)
            onProfileUpdated?.()
          }}
        />
      )}
    </div>
  )
}
