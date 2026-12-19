'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Dices,
  Edit2,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react'
import type { LeagueSeason, Tournament, TournamentRegistration } from '../../../lib/types'
import {
  fetchTournamentRegistrationsForAdmin,
  fetchTournaments,
  setTournamentTeamEliminated,
} from '../../../lib/supabase'
import { EditRegistrationModal } from '../EditRegistrationModal'
import {
  deleteLeagueSeason,
  fetchLeagueData,
  fetchLeagueSeasons,
  regenerateLeagueSchedule,
  setSeasonTeamStatus,
  syncSeasonTeams,
  updateLeagueSeason,
  type LeagueData,
} from '../../../lib/league-service'
import { SeasonDialog } from './SeasonDialog'
import { TeamPool } from './TeamPool'
import { SpinWheelPanel } from './SpinWheelPanel'
import { PairingsList } from './PairingsList'
import { ResultsPanel } from './ResultsPanel'
import { PlayoffBracketGraph } from './PlayoffBracketGraph'
import type { PlayoffBracketData } from '../../../lib/playoff-types'
import { fetchPlayoffData, isTop10Bracket } from '../../../lib/playoff-service'
import { computeStandings } from '../../../lib/league'

interface AnnouncementsTabProps {
  showNotification: (text: string, type?: 'success' | 'error') => void
}

type SubTab = 'WHEEL' | 'RESULTS' | 'PLAYOFFS'

export function AnnouncementsTab({ showNotification }: AnnouncementsTabProps) {
  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [tournamentId, setTournamentId] = useState('')
  const [seasons, setSeasons] = useState<LeagueSeason[]>([])
  const [seasonId, setSeasonId] = useState('')
  const [data, setData] = useState<LeagueData | null>(null)
  const [playoffData, setPlayoffData] = useState<PlayoffBracketData | null>(null)
  const [subTab, setSubTab] = useState<SubTab>('WHEEL')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [seasonDialogOpen, setSeasonDialogOpen] = useState(false)
  const [editingReg, setEditingReg] = useState<TournamentRegistration | null>(null)
  // Guards against a slow response for an old season overwriting a new one.
  const requestRef = useRef('')

  // Load tournaments once.
  useEffect(() => {
    let active = true
    fetchTournaments().then((list) => {
      if (!active) return
      setTournaments(list)
      if (list.length) setTournamentId(list[0].id)
    })
    return () => {
      active = false
    }
  }, [])

  const loadSeasonList = useCallback(async (selectedTournamentId: string, preferredSeasonId?: string) => {
    if (!selectedTournamentId) {
      setSeasons([])
      setSeasonId('')
      return
    }

    const list = await fetchLeagueSeasons(selectedTournamentId)
    if (list.error) {
      setSeasons([])
      setSeasonId('')
      setError(list.error)
      return
    }

    setError('')
    setSeasons(list.seasons)

    const preferred =
      preferredSeasonId && list.seasons.some((season) => season.id === preferredSeasonId)
        ? preferredSeasonId
        : list.seasons.length
          ? list.seasons[list.seasons.length - 1].id
          : ''

    setSeasonId(preferred)
  }, [])

  // Load seasons whenever the tournament changes.
  useEffect(() => {
    requestRef.current = ''
    setData(null)
    setError('')
    loadSeasonList(tournamentId)
  }, [tournamentId, loadSeasonList])

  const loadData = useCallback(
    async (selectedSeasonId: string) => {
      if (!selectedSeasonId) {
        requestRef.current = ''
        setData(null)
        setLoading(false)
        return
      }

      requestRef.current = selectedSeasonId
      setLoading(true)
      const [result, playoffs] = await Promise.all([
        fetchLeagueData(selectedSeasonId),
        fetchPlayoffData(selectedSeasonId),
      ])

      // A newer season was selected while this request was in flight.
      if (requestRef.current !== selectedSeasonId) return

      setLoading(false)

      if (!result.success || !result.data) {
        setData(null)
        setPlayoffData(null)
        setError(result.error || 'Could not load this season.')
        return
      }

      setError('')
      setData(result.data)
      setPlayoffData(playoffs)
    },
    []
  )

  useEffect(() => {
    setData(null)
    setPlayoffData(null)
    loadData(seasonId)
  }, [seasonId, loadData])

  const refresh = useCallback(async () => {
    if (seasonId) {
      await loadData(seasonId)
      const playoffs = await fetchPlayoffData(seasonId)
      setPlayoffData(playoffs)
    }
  }, [seasonId, loadData])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleUpdated = () => {
      refresh()
    }
    window.addEventListener('tournaments_updated', handleUpdated)
    window.addEventListener('site_settings_updated', handleUpdated)
    return () => {
      window.removeEventListener('tournaments_updated', handleUpdated)
      window.removeEventListener('site_settings_updated', handleUpdated)
    }
  }, [refresh])

  const tournament = tournaments.find((item) => item.id === tournamentId) || null
  const season = data?.season || seasons.find((item) => item.id === seasonId) || null
  const nextSeasonNumber = useMemo(
    () => Math.max(0, ...seasons.map((item) => item.season_number)) + 1,
    [seasons]
  )

  const standings = useMemo(() => {
    if (!data) return []
    const completedTeamIds = new Set<string>()
    for (const pairing of data.pairings) {
      if (pairing.status !== 'completed') continue
      completedTeamIds.add(pairing.team_a_id)
      completedTeamIds.add(pairing.team_b_id)
    }
    const rankedTeams = data.teams.filter(
      (team) => team.status === 'active' || team.is_eliminated || completedTeamIds.has(team.registration_id)
    )
    return computeStandings(rankedTeams, data.pairings, data.results, (data.season || season)?.win_points || 3)
  }, [data, season])

  const notify = (text: string, type: 'success' | 'error' = 'success') => showNotification(text, type)

  const handleExcludeTeam = async (registrationId: string) => {
    const team = data?.teams.find((item) => item.registration_id === registrationId)
    if (
      !window.confirm(
        `Remove ${team?.team_name || 'this team'} from the wheel?\n\nIts scheduled and locked pairings will be cancelled. Completed results stay in the standings.`
      )
    ) {
      return
    }

    setBusy(true)
    const result = await setSeasonTeamStatus(seasonId, registrationId, 'excluded')
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not exclude the team.', 'error')

    const cancelled = result.data?.cancelled || 0
    notify(
      `${team?.team_name || 'Team'} removed from the wheel${cancelled ? ` — ${cancelled} pairing(s) cancelled` : ''}.`
    )
    await refresh()
  }

  const handleRestoreTeam = async (registrationId: string) => {
    const team = data?.teams.find((item) => item.registration_id === registrationId)
    setBusy(true)
    const result = await setSeasonTeamStatus(seasonId, registrationId, 'active')
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not restore the team.', 'error')
    notify(
      `${team?.team_name || 'Team'} restored. Cancelled pairings stay cancelled — restore them or add new pairings.`
    )
    await refresh()
  }

  const handleSyncTeams = async () => {
    setBusy(true)
    const result = await syncSeasonTeams(seasonId)
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not sync registrations.', 'error')

    const added = result.data?.added || 0
    notify(
      added
        ? `${added} new team(s) added to the season. Regenerate or add pairings manually to include them.`
        : 'All tournament registrations are already in this season.'
    )
    await refresh()
  }

  const handleRegenerate = async () => {
    if (
      !window.confirm(
        'Regenerate the entire schedule for this season?\n\nAll scheduled and cancelled pairings will be replaced. Locked/completed pairings must be unlocked first.'
      )
    ) {
      return
    }

    setBusy(true)
    const result = await regenerateLeagueSchedule(seasonId)
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not regenerate the schedule.', 'error')

    const warnings: string[] = result.data?.warnings || []
    notify(
      `Schedule regenerated: ${result.data?.matchCount} matches across ${result.data?.roundCount} rounds.${
        warnings.length ? ` ${warnings.join(' ')}` : ''
      }`
    )
    await refresh()
  }

  const handleDeleteSeason = async () => {
    if (!season) return
    if (
      !window.confirm(
        `Delete ${season.name} permanently?\n\nAll pairings and results for this season will be deleted. This cannot be undone.`
      )
    ) {
      return
    }

    setBusy(true)
    const result = await deleteLeagueSeason(season.id)
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not delete the season.', 'error')

    notify(`${season.name} deleted.`)
    await loadSeasonList(tournamentId)
  }

  const handleCompleteSeason = async () => {
    if (!season) return
    if (!window.confirm(`Mark ${season.name} as completed? Pairings and results stay editable.`)) return

    setBusy(true)
    const result = await updateLeagueSeason(season.id, { status: 'completed' })
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not complete the season.', 'error')
    notify(`${season.name} marked completed.`)
    await loadSeasonList(tournamentId, season.id)
    await refresh()
  }

  const handleRenameSeason = async () => {
    if (!season) return
    const next = window.prompt('Season name', season.name)
    if (next === null) return
    const trimmed = next.trim()
    if (!trimmed || trimmed === season.name) return

    setBusy(true)
    const result = await updateLeagueSeason(season.id, { name: trimmed })
    setBusy(false)
    if (!result.success) return notify(result.error || 'Could not rename the season.', 'error')

    notify('Season renamed.')
    await loadSeasonList(tournamentId, season.id)
    await refresh()
  }

  const handleOpenEditTeam = async (registrationId: string) => {
    if (!tournamentId || !registrationId) return
    const regs = await fetchTournamentRegistrationsForAdmin(tournamentId)
    const found = regs.find((r) => r.id === registrationId)
    if (!found) {
      notify('Could not find registered team details.', 'error')
      return
    }
    setEditingReg(found)
  }

  const handleEliminateTeam = async (registrationId: string, currentlyEliminated?: boolean) => {
    if (!tournamentId || !registrationId) return
    const team = data?.teams.find((t) => t.registration_id === registrationId)
    const teamLabel = team?.team_name || 'this team'
    const nextElim = !currentlyEliminated

    if (
      !window.confirm(
        nextElim
          ? `Eliminate "${teamLabel}" from this tournament for rule violation?\n\nThey will be highlighted as ELIMINATED in red and remaining teams will automatically re-arrange in the points table.`
          : `Restore "${teamLabel}" back into active standings?`
      )
    ) {
      return
    }

    setBusy(true)
    const res = await setTournamentTeamEliminated({
      tournamentId,
      registrationId,
      eliminated: nextElim,
      reason: 'Rule violation',
    })
    setBusy(false)
    if (!res.success) {
      return notify(res.error || 'Could not update team elimination status.', 'error')
    }
    notify(
      nextElim
        ? `"${teamLabel}" marked ELIMINATED — remaining teams re-arranged in points table.`
        : `"${teamLabel}" restored to active competition.`
    )
    await refresh()
  }

  return (
    <div className="space-y-5">
      <div className="border border-ink border-l-4 border-l-brand-red bg-surface p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-red">
              Season control
            </p>
            <h3 className="mt-1 font-sans text-lg font-bold uppercase tracking-tight text-ink sm:text-xl">
              Announcements — Draw &amp; Results
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Every pairing is generated before the wheel spins. The wheel only reveals a pre-made pairing, so a
              duplicate opponent is impossible.
            </p>
          </div>
          <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
            <Trophy size={20} />
          </span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 border border-brand-red bg-surface p-3.5 text-xs font-medium text-brand-red">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-3 border border-ink bg-paper p-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:max-w-2xl">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
              Tournament
            </label>
            <select
              value={tournamentId}
              onChange={(event) => setTournamentId(event.target.value)}
              className="field text-xs font-bold"
            >
              {tournaments.length === 0 && <option value="">No tournaments</option>}
              {tournaments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
              Season
            </label>
            <select
              value={seasonId}
              onChange={(event) => setSeasonId(event.target.value)}
              disabled={seasons.length === 0}
              className="field text-xs font-bold disabled:opacity-40"
            >
              {seasons.length === 0 && <option value="">No seasons yet</option>}
              {seasons.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSeasonDialogOpen(true)}
            disabled={!tournament}
            className="btn-primary btn-sm whitespace-nowrap"
          >
            <Plus size={14} /> New season
          </button>

          <button
            type="button"
            onClick={() => loadSeasonList(tournamentId, seasonId)}
            disabled={!tournamentId || loading}
            className="btn-secondary btn-sm"
            title="Reload seasons"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {season && (
            <>
              <button
                type="button"
                onClick={handleRenameSeason}
                disabled={busy}
                className="btn-secondary btn-sm"
                title="Rename this season"
              >
                <Edit2 size={13} /> Rename
              </button>

              {season.status !== 'completed' && (
                <button
                  type="button"
                  onClick={handleCompleteSeason}
                  disabled={busy}
                  className="btn-cobalt btn-sm"
                >
                  <CheckCircle2 size={14} /> Complete
                </button>
              )}
              <button
                type="button"
                onClick={handleDeleteSeason}
                disabled={busy}
                className="btn-danger btn-icon !h-9 !w-9"
                title="Delete season"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>

      {season && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-rule pb-3.5 text-xs font-bold uppercase tracking-wider text-muted sm:text-sm">
          <span className="inline-flex items-center gap-2 text-ink">
            <Calendar size={14} className="text-brand-red" /> {season.name}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} className="text-cobalt" />{' '}
            {data?.teams.filter((team) => team.status === 'active').length || 0} teams
          </span>
          <span>{season.matches_per_team} matches / team</span>
          <span>{season.win_points} pts / win</span>
          <span className="inline-flex items-center gap-1.5">Round {season.current_round}</span>
          <span className={`badge ${season.status === 'completed' ? 'badge-ink' : 'badge-brand'}`}>
            {season.status}
          </span>
        </div>
      )}

      {season && (
        <div className="flex gap-1.5 border-2 border-ink bg-[#0B0B10] p-1.5 shadow-[4px_4px_0_0_#000000]">
          <button
            type="button"
            onClick={() => setSubTab('WHEEL')}
            className={`flex flex-1 items-center justify-center gap-1.5 truncate px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all sm:px-4 sm:py-3 ${
              subTab === 'WHEEL'
                ? 'bg-gradient-to-r from-[#F5C518] to-[#EAB308] text-black'
                : 'text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Dices size={15} className="shrink-0" /> <span className="truncate">Spin Wheel</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('RESULTS')}
            className={`flex flex-1 items-center justify-center gap-1.5 truncate px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all sm:px-4 sm:py-3 ${
              subTab === 'RESULTS'
                ? 'bg-gradient-to-r from-[#ED1C24] to-[#B91C1C] text-white'
                : 'text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <BarChart3 size={15} className="shrink-0" />{' '}
            <span className="sm:hidden">Standings</span>
            <span className="hidden sm:inline">Results &amp; Standings</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('PLAYOFFS')}
            className={`flex flex-1 items-center justify-center gap-1.5 truncate px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all sm:px-4 sm:py-3 ${
              subTab === 'PLAYOFFS'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white'
                : 'text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Trophy size={15} className="shrink-0" />{' '}
            <span className="sm:hidden">Playoffs</span>
            <span className="hidden sm:inline">
              IPL Playoffs ({playoffData && !isTop10Bracket(playoffData) ? 'Top 6' : 'Top 10'})
            </span>
            {playoffData?.champion && (
              <span className="ml-1 hidden bg-[#F5C518] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-black sm:inline">
                Won
              </span>
            )}
          </button>
        </div>
      )}

      {loading && !data && (
        <div className="border border-rule bg-surface p-10 text-center text-xs font-bold uppercase tracking-widest text-muted">
          Loading season…
        </div>
      )}

      {!tournament && tournaments.length === 0 && (
        <div className="border border-rule bg-surface p-6 text-center text-xs text-muted">
          No tournaments found. Create a tournament in the TOURNAMENTS tab first.
        </div>
      )}

      {!loading && !season && tournament && !error && (
        <div className="flex flex-col items-center justify-center border border-ink bg-surface p-10 text-center">
          <Dices size={38} className="mb-3 text-brand-red" />
          <p className="font-sans text-sm font-bold uppercase tracking-wider text-ink">
            No season for this tournament yet
          </p>
          <p className="mt-1 max-w-md text-xs leading-5 text-muted">
            Create a season and the full opponent schedule will be generated automatically from every registered team.
          </p>
          <button
            type="button"
            onClick={() => setSeasonDialogOpen(true)}
            className="btn-primary btn-sm mt-4"
          >
            <Plus size={14} /> Create first season
          </button>
        </div>
      )}

      {season && data && (
        <>
          {subTab === 'WHEEL' && (
            <div className="space-y-6">
              <TeamPool
                season={season}
                teams={data.teams}
                pairings={data.pairings}
                busy={busy || loading}
                onExclude={handleExcludeTeam}
                onRestore={handleRestoreTeam}
                onEditTeam={handleOpenEditTeam}
                onSync={handleSyncTeams}
                onRegenerate={handleRegenerate}
              />

              <SpinWheelPanel
                season={season}
                teams={data.teams}
                pairings={data.pairings}
                results={data.results}
                busy={busy || loading}
                onRefresh={refresh}
                notify={notify}
              />

              <PairingsList
                season={season}
                teams={data.teams}
                pairings={data.pairings}
                results={data.results}
                busy={busy || loading}
                onRefresh={refresh}
                notify={notify}
              />
            </div>
          )}

          {subTab === 'RESULTS' && (
            <ResultsPanel
              season={season}
              teams={data.teams}
              pairings={data.pairings}
              results={data.results}
              busy={busy || loading}
              onRefresh={refresh}
              notify={notify}
              onOpenPlayoffs={() => setSubTab('PLAYOFFS')}
              playoffBracket={playoffData}
              onPlayoffFinalized={(bracket) => setPlayoffData(bracket)}
              onEditTeam={handleOpenEditTeam}
              onEliminateTeam={handleEliminateTeam}
            />
          )}

          {subTab === 'PLAYOFFS' &&
            (playoffData ? (
              <PlayoffBracketGraph
                bracket={playoffData}
                standings={standings}
                seasonName={season.name}
                onUpdate={(updated) => setPlayoffData(updated)}
                notify={notify}
                onEditTeam={handleOpenEditTeam}
                onEliminateTeam={handleEliminateTeam}
              />
            ) : (
              <div className="flex flex-col items-center justify-center space-y-3 border border-ink bg-surface p-12 text-center">
                <Trophy size={40} className="text-brand-red" />
                <h3 className="font-sans text-base font-bold uppercase tracking-wider text-ink">
                  Playoffs not finalized yet
                </h3>
                <p className="max-w-md text-xs leading-relaxed text-muted">
                  Once all tournament wheel spins and round matches are complete, go to the{' '}
                  <strong className="text-ink">Results &amp; Standings</strong> tab and click the{' '}
                  <strong className="text-brand-red">Finalize Top 10</strong> button below the Points Table to select and lock
                  in the Top 10 teams.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('RESULTS')}
                  className="btn-secondary btn-sm mt-2"
                >
                  <BarChart3 size={14} /> View Points Table &amp; Results
                </button>
              </div>
            ))}
        </>
      )}

      <SeasonDialog
        isOpen={seasonDialogOpen}
        tournament={tournament}
        nextSeasonNumber={nextSeasonNumber}
        onClose={() => setSeasonDialogOpen(false)}
        onCreated={async ({ seasonId: createdId, message }) => {
          notify(message)
          await loadSeasonList(tournamentId, createdId)
        }}
      />

      <EditRegistrationModal
        registration={editingReg}
        tournamentIdFallback={tournamentId}
        onClose={() => setEditingReg(null)}
        notify={notify}
        onSaved={async () => {
          setEditingReg(null)
          await refresh()
        }}
      />
    </div>
  )
}
