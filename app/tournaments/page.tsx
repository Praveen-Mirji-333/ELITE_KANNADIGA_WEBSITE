'use client'

import { useState, useEffect } from 'react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { SectionHeader } from '../../components/layout/SectionHeader'
import { TournamentRegisterModal } from '../../components/tournaments/TournamentRegisterModal'
import { ShowRegistrationModal } from '../../components/tournaments/ShowRegistrationModal'
import { AntonBadge, CategoryMarker } from '../../components/ui/editorial'
import {
  ArrowRight,
  Search,
  Trophy,
  CheckCircle2,
  Award,
  FileText,
  X,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  fetchTournaments,
  fetchTournamentRegistrationsForAdmin,
  fetchAvatarMap,
  getUserProfile,
  fetchUserTournamentRegistrations,
  supabase,
} from '../../lib/supabase'
import { Tournament, TournamentRegistration, Profile } from '../../lib/types'
import { UserAvatar } from '../../components/ui/UserAvatar'
import { PlayoffBracketGraph } from '../../components/admin/announcements/PlayoffBracketGraph'
import { fetchLeagueSeasons, fetchLeagueData } from '../../lib/league-service'
import { fetchPlayoffData, isTop10Bracket } from '../../lib/playoff-service'
import { computeStandings } from '../../lib/league'
import type { PlayoffBracketData } from '../../lib/playoff-types'
import type { LeagueStanding } from '../../lib/types'

const formatOptions = ['ALL', 'CS SQUAD BATTLE', 'BR SQUAD BATTLE', 'BR SOLO', 'GUILD']

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [filterType, setFilterType] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [avatarMap, setAvatarMap] = useState<Map<string, string>>(new Map())

  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null)
  const [userRegistrationsMap, setUserRegistrationsMap] = useState<Map<string, TournamentRegistration>>(new Map())

  const [registerModalOpen, setRegisterModalOpen] = useState(false)
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null)

  const [showRegTournament, setShowRegTournament] = useState<Tournament | null>(null)
  const [showRegUserRegistration, setShowRegUserRegistration] = useState<TournamentRegistration | null>(null)

  const [rulesTournament, setRulesTournament] = useState<Tournament | null>(null)

  const [resultsTournament, setResultsTournament] = useState<Tournament | null>(null)
  const [resultsList, setResultsList] = useState<TournamentRegistration[]>([])
  const [playoffBracket, setPlayoffBracket] = useState<PlayoffBracketData | null>(null)
  const [playoffSeasonName, setPlayoffSeasonName] = useState<string>('')
  const [playoffStandings, setPlayoffStandings] = useState<LeagueStanding[]>([])

  const [viewResultsModalTourney, setViewResultsModalTourney] = useState<Tournament | null>(null)
  const [viewResultsRegs, setViewResultsRegs] = useState<TournamentRegistration[]>([])
  const [resultsSearchQuery, setResultsSearchQuery] = useState('')
  const [resultsAudio, setResultsAudio] = useState<HTMLAudioElement | null>(null)
  const [isBgmPlaying, setIsBgmPlaying] = useState(false)

  async function loadUserData() {
    const prof = await getUserProfile()
    setCurrentUserProfile(prof)
    if (prof) {
      const userRegs = await fetchUserTournamentRegistrations(prof.id, prof.free_fire_uid)
      const map = new Map<string, TournamentRegistration>()
      for (const r of userRegs) {
        if (r.tournament_id) {
          map.set(r.tournament_id, r)
        }
      }
      setUserRegistrationsMap(map)
    } else {
      setUserRegistrationsMap(new Map())
    }
  }

  useEffect(() => {
    async function load() {
      const [data, avMap] = await Promise.all([
        fetchTournaments(),
        fetchAvatarMap(),
      ])
      setTournaments(data)
      setAvatarMap(avMap)
      if (data.length > 0) {
        loadResults(data[0])
      }
      await loadUserData()
    }
    load()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUserData()
    })

    const handleUpdate = async () => {
      const refreshed = await fetchTournaments()
      setTournaments(refreshed)
    }
    window.addEventListener('tournaments_updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('tournaments_updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [])

  // Keep the displayed playoff bracket fresh whenever admin updates results
  useEffect(() => {
    if (!resultsTournament || typeof window === 'undefined') return
    const handlePlayoffRefresh = () => {
      loadPlayoffsForTournament(resultsTournament)
    }
    window.addEventListener('site_settings_updated', handlePlayoffRefresh)
    window.addEventListener('tournaments_updated', handlePlayoffRefresh)
    return () => {
      window.removeEventListener('site_settings_updated', handlePlayoffRefresh)
      window.removeEventListener('tournaments_updated', handlePlayoffRefresh)
    }
  }, [resultsTournament?.id])

  const modalOpen = Boolean(
    registerModalOpen ||
      showRegTournament ||
      rulesTournament ||
      viewResultsModalTourney
  )

  useEffect(() => {
    if (!modalOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [modalOpen])

  useEffect(() => {
    if (!rulesTournament && !viewResultsModalTourney) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRulesTournament(null)
        handleCloseResultsModal()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [rulesTournament, viewResultsModalTourney, resultsAudio])

  async function loadPlayoffsForTournament(t: Tournament) {
    try {
      const { seasons } = await fetchLeagueSeasons(t.id)
      if (!seasons || seasons.length === 0) {
        setPlayoffBracket(null)
        setPlayoffSeasonName('')
        setPlayoffStandings([])
        return
      }
      // Prefer latest season that has a finalized playoff bracket
      for (let i = seasons.length - 1; i >= 0; i--) {
        const s = seasons[i]
        const bracket = await fetchPlayoffData(s.id, t.id)
        if (bracket) {
          setPlayoffBracket(bracket)
          setPlayoffSeasonName(s.name || 'Playoffs')
          const leagueRes = await fetchLeagueData(s.id, t.id)
          if (leagueRes.success && leagueRes.data) {
            const ld = leagueRes.data
            const completedTeamIds = new Set<string>()
            for (const p of ld.pairings || []) {
              if (p.status !== 'completed') continue
              completedTeamIds.add(p.team_a_id)
              completedTeamIds.add(p.team_b_id)
            }
            const rankedTeams = (ld.teams || []).filter(
              (tm: any) => tm.status === 'active' || tm.is_eliminated || completedTeamIds.has(tm.registration_id)
            )
            const st = computeStandings(
              rankedTeams,
              ld.pairings || [],
              ld.results || [],
              ld.season?.win_points || 3
            )
            setPlayoffStandings(st)
          } else {
            setPlayoffStandings([])
          }
          return
        }
      }
      setPlayoffBracket(null)
      setPlayoffSeasonName('')
      setPlayoffStandings([])
    } catch {
      setPlayoffBracket(null)
      setPlayoffSeasonName('')
      setPlayoffStandings([])
    }
  }

  async function loadResults(t: Tournament) {
    setResultsTournament(t)
    loadPlayoffsForTournament(t)
    const regs = await fetchTournamentRegistrationsForAdmin(t.id)
    const verified = regs.filter((r) => r.result_verified || r.placement || r.is_eliminated)
    verified.sort((a, b) => {
      const elimDiff = Number(Boolean(a.is_eliminated)) - Number(Boolean(b.is_eliminated))
      if (elimDiff !== 0) return elimDiff
      return (a.placement || 99) - (b.placement || 99)
    })
    setResultsList(verified)
  }

  useEffect(() => {
    return () => {
      if (resultsAudio) {
        resultsAudio.pause()
        resultsAudio.src = ''
      }
    }
  }, [resultsAudio])

  async function handleOpenResultsModal(t: Tournament) {
    let liveTourney = t
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`tourney_media_${t.id}`)
        if (raw) {
          const parsed = JSON.parse(raw)
          liveTourney = {
            ...t,
            champions_image_url: parsed.champions_image_url || t.champions_image_url,
            results_bgm_url: parsed.results_bgm_url || t.results_bgm_url,
            top_3_teams: parsed.top_3_teams && parsed.top_3_teams.length > 0 ? parsed.top_3_teams : t.top_3_teams,
          }
        }
      } catch {}
    }

    setViewResultsModalTourney(liveTourney)
    setResultsSearchQuery('')

    const songUrl = liveTourney.results_bgm_url || liveTourney.top_3_teams?.[0]?.results_bgm_url
    if (songUrl && songUrl.trim() !== '') {
      try {
        if (resultsAudio) {
          resultsAudio.pause()
          resultsAudio.src = ''
        }
        const audio = new Audio(songUrl)
        audio.preload = 'auto'
        audio.loop = true
        audio.volume = 0.75
        audio
          .play()
          .then(() => setIsBgmPlaying(true))
          .catch(() => setIsBgmPlaying(false))
        setResultsAudio(audio)
      } catch {}
    } else {
      if (resultsAudio) {
        resultsAudio.pause()
        resultsAudio.src = ''
        setResultsAudio(null)
        setIsBgmPlaying(false)
      }
    }

    const regs = await fetchTournamentRegistrationsForAdmin(t.id)
    regs.sort((a, b) => {
      const elimDiff = Number(Boolean(a.is_eliminated)) - Number(Boolean(b.is_eliminated))
      if (elimDiff !== 0) return elimDiff
      return (a.placement || 99) - (b.placement || 99)
    })
    setViewResultsRegs(regs)
  }

  function handleCloseResultsModal() {
    if (resultsAudio) {
      resultsAudio.pause()
      resultsAudio.src = ''
      setResultsAudio(null)
      setIsBgmPlaying(false)
    }
    setViewResultsModalTourney(null)
  }

  const handleRegisterClick = (t: Tournament) => {
    setSelectedTournament(t)
    setRegisterModalOpen(true)
  }

  const filteredTournaments = tournaments.filter((t) => {
    const matchesFilter =
      filterType === 'ALL' ||
      t.game_mode?.toUpperCase().includes(filterType) ||
      t.tournament_type?.toUpperCase().includes(filterType)
    const matchesSearch =
      !searchQuery ||
      t.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.game_mode?.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesFilter && matchesSearch
  })

  return (
    <SitePage>
      <div className="site-container pb-20">
        <PageHeader
          align="center"
          kicker="Arena tournaments"
          accent="red"
          title={
            <>
              Find your <span className="text-brand-red">next battle</span>
            </>
          }
          description="Verified Free Fire tournaments across Karnataka. Clear rules, real prize pools, and published results — no duplicate UIDs, no guesswork."
          meta={
            <>
              <span className="badge-ink">{filteredTournaments.length} events</span>
              <span className="badge">CS &amp; BR formats</span>
              <span className="badge-cobalt">Verified brackets</span>
            </>
          }
        />

        {/* Filter & Search Bar */}
        <div className="mt-8 mb-10 flex flex-col gap-4 border border-rule bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="sm:hidden">
            <label className="sr-only" htmlFor="tournament-format-filter">
              Tournament format
            </label>
            <select
              id="tournament-format-filter"
              value={filterType}
              onChange={(event) => setFilterType(event.target.value)}
              className="field"
            >
              {formatOptions.map((tab) => (
                <option key={tab} value={tab}>
                  {tab}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden flex-wrap items-center gap-2 sm:flex">
            {formatOptions.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterType(tab)}
                className={`chip ${filterType === tab ? 'chip-active' : ''}`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:max-w-xs lg:shrink-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              size={16}
            />
            <input
              type="text"
              placeholder="Search tournaments..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="field pl-10 pr-10"
              aria-label="Search tournaments"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center text-muted hover:text-ink"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Tournaments Grid */}
        {filteredTournaments.length === 0 ? (
          <div className="border border-rule bg-paper px-6 py-16 text-center">
            <Trophy size={28} className="mx-auto text-ink" />
            <h2 className="mt-4 text-[22px] font-bold text-ink">No tournaments found</h2>
            <p className="mx-auto mt-2 max-w-sm text-base text-muted">
              {searchQuery || filterType !== 'ALL'
                ? 'Try a different filter or clear your search.'
                : 'New events will be published here as soon as the admin announces them.'}
            </p>
            {(searchQuery || filterType !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setFilterType('ALL')
                  setSearchQuery('')
                }}
                className="btn-secondary btn-sm mt-6"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {filteredTournaments.map((t) => {
              const isRegistered = userRegistrationsMap.has(t.id)
              const isCompleted = t.status === 'completed'
              const isAdmin = currentUserProfile?.role === 'admin'
              const canRegister = !isCompleted && !isRegistered
              const slotsPercent =
                t.max_slots > 0 ? Math.min(100, Math.round(((t.slots_filled || 0) / t.max_slots) * 100)) : 0

              return (
                <article
                  key={t.id}
                  className="flex flex-col justify-between border border-rule bg-paper p-6 transition-colors duration-[180ms] hover:border-ink"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 border-b border-rule pb-4">
                      <CategoryMarker
                        accent={
                          t.status === 'registration_open'
                            ? 'red'
                            : t.status === 'live'
                              ? 'cobalt'
                              : 'black'
                        }
                      >
                        {t.status.replace(/_/g, ' ')}
                      </CategoryMarker>
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        {t.entry_type}
                      </span>
                    </div>

                    <h3 className="mt-5 line-clamp-2 text-[24px] font-bold leading-[30px] text-ink">
                      {t.title}
                    </h3>
                    <p className="mt-1.5 text-sm font-bold uppercase tracking-[0.06em] text-cobalt">
                      {t.game_mode}
                    </p>

                    <dl className="mt-5 divide-y divide-rule border-t border-rule text-sm">
                      <div className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-muted">Prize pool</dt>
                        <dd className="font-bold text-ink">{t.prize_pool}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-muted">Slots filled</dt>
                        <dd className="font-bold text-ink tabular-nums">
                          {t.slots_filled || 0} / {t.max_slots}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-muted">Closes</dt>
                        <dd className="text-right font-semibold text-ink">
                          {t.registration_end
                            ? new Date(t.registration_end).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit',
                              })
                            : 'Open until full'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-muted">Starts</dt>
                        <dd className="text-right font-semibold text-ink">
                          {new Date(t.tournament_start).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 h-2 w-full border border-ink bg-surface">
                      <div className="h-full bg-ink" style={{ width: `${slotsPercent}%` }} />
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-5">
                    <button
                      type="button"
                      onClick={() => setRulesTournament(t)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-cobalt hover:underline"
                    >
                      <FileText size={15} />
                      <span>Rules</span>
                    </button>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {(isCompleted || (t.top_3_teams && t.top_3_teams.length > 0)) && (
                        <button
                          type="button"
                          onClick={() => handleOpenResultsModal(t)}
                          className="btn-secondary btn-sm"
                        >
                          <Trophy size={14} />
                          <span>Results</span>
                        </button>
                      )}

                      {!isCompleted && isRegistered && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setShowRegTournament(t)
                              setShowRegUserRegistration(userRegistrationsMap.get(t.id) || null)
                            }}
                            className="btn-cobalt btn-sm"
                          >
                            <CheckCircle2 size={14} />
                            <span>My team</span>
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleRegisterClick(t)}
                              className="btn-secondary btn-sm"
                              title="Admin can register additional teams"
                            >
                              + Team
                            </button>
                          )}
                        </>
                      )}

                      {canRegister && (
                        <button
                          type="button"
                          onClick={() => handleRegisterClick(t)}
                          className="btn-primary btn-sm"
                        >
                          <span>
                            {isAdmin && t.status !== 'registration_open' ? 'Admin register' : 'Register'}
                          </span>
                          <ArrowRight size={14} />
                        </button>
                      )}

                      {isCompleted && isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleRegisterClick(t)}
                          className="btn-secondary btn-sm"
                          title="Admin can register teams even to completed tournaments"
                        >
                          + Admin
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {/* Published Results Section */}
        <section className="mt-16 border-t-2 border-ink pt-12 sm:mt-20 sm:pt-16">
          <SectionHeader
            kicker="Verified standings"
            accent="cobalt"
            title={
              <>
                Published <span className="text-cobalt">results</span>
              </>
            }
            description="Official placements and verified scores from completed events."
            action={
              tournaments.length > 0 ? (
                <select
                  value={resultsTournament?.id || ''}
                  onChange={(e) => {
                    const found = tournaments.find((t) => t.id === e.target.value)
                    if (found) loadResults(found)
                  }}
                  className="field md:w-80"
                  aria-label="Select tournament results"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              ) : undefined
            }
          />

          {resultsList.length === 0 ? (
            <div className="border border-rule bg-surface px-6 py-12 text-center">
              <Award size={24} className="mx-auto text-ink" />
              <p className="mt-3 text-base font-bold text-ink">Results not published yet</p>
              <p className="mt-1 text-sm text-muted">
                Verified scores appear here after the admin closes the event.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-rule border-b border-t-2 border-ink">
              {(() => {
                let activePlace = 0
                return resultsList.map((res) => {
                  const isEliminated = Boolean(res.is_eliminated)
                  const place = isEliminated ? 0 : ++activePlace
                  return (
                    <div
                      key={res.id}
                      className={`flex items-center justify-between gap-4 px-2 py-4 transition-colors sm:px-4 ${
                        isEliminated
                          ? 'border-l-4 border-l-brand-red bg-red-50/90'
                          : 'hover:bg-surface'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
                        {isEliminated ? (
                          <AntonBadge size="sm" variant="red">
                            ELIM
                          </AntonBadge>
                        ) : (
                          <AntonBadge
                            size="sm"
                            variant={
                              place === 1 ? 'red' : place === 2 ? 'cobalt' : place === 3 ? 'black' : 'surface'
                            }
                          >
                            #{place}
                          </AntonBadge>
                        )}
                        <UserAvatar
                          src={
                            avatarMap.get((res.captain_free_fire_uid || '').trim().toLowerCase()) ||
                            avatarMap.get((res.captain_name || '').trim().toLowerCase())
                          }
                          name={res.captain_name}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`truncate text-base font-bold sm:text-lg ${
                              isEliminated ? 'text-brand-red line-through' : 'text-ink'
                            }`}
                          >
                            {res.team_name || res.captain_name || 'REGISTERED SQUAD'}
                          </h3>
                          <p className="truncate text-sm text-muted">Captain: {res.captain_name}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono text-sm font-bold text-ink sm:text-base">
                          {res.kills} KILLS
                        </span>
                        {isEliminated ? (
                          <span className="bg-brand-red px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                            Eliminated
                          </span>
                        ) : (
                          <span className="hidden xs:inline-flex badge-cobalt">Verified</span>
                        )}
                      </div>
                    </div>
                  )
                })
              })()}
            </div>
          )}
        </section>

        {/* Playoffs Section (automatically shown when selected tournament has a finalized bracket) */}
        {playoffBracket && (
          <section id="playoffs" className="mt-16 border-t-2 border-ink pt-12 sm:mt-20 sm:pt-16">
            <SectionHeader
              kicker={isTop10Bracket(playoffBracket) ? 'Top 10 IPL-style playoffs' : 'IPL-style playoffs'}
              accent="red"
              title={
                <>
                  Tournament <span className="text-brand-red">playoffs</span>
                </>
              }
              description="Qualified teams, live bracket progression, match schedule, and championship results synchronized with the admin dashboard."
            />
            <PlayoffBracketGraph
              bracket={playoffBracket}
              standings={playoffStandings}
              seasonName={playoffSeasonName || resultsTournament?.title || 'Playoffs'}
              isReadOnly={true}
            />
          </section>
        )}
      </div>

      {/* Registration Modal */}
      <TournamentRegisterModal
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        tournament={selectedTournament}
        currentUserProfile={currentUserProfile}
        onSuccess={async () => {
          await loadUserData()
          const refreshedT = await fetchTournaments()
          setTournaments(refreshedT)
          if (selectedTournament) loadResults(selectedTournament)
        }}
      />

      {/* Show Registration Modal */}
      <ShowRegistrationModal
        isOpen={!!showRegTournament}
        onClose={() => {
          setShowRegTournament(null)
          setShowRegUserRegistration(null)
        }}
        tournament={showRegTournament}
        userRegistration={showRegUserRegistration}
        avatarMap={avatarMap}
      />

      {/* Rules Modal */}
      {rulesTournament && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Tournament rules"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) setRulesTournament(null)
          }}
        >
          <div className="modal-panel relative my-auto max-w-lg space-y-5 p-6 sm:p-8">
            <button
              type="button"
              onClick={() => setRulesTournament(null)}
              className="btn-icon absolute right-4 top-4 border border-rule bg-paper text-ink hover:border-ink"
              aria-label="Close rules"
            >
              <X size={18} />
            </button>

            <div className="border-b border-ink pb-4 pr-12">
              <CategoryMarker accent="cobalt">
                Official rulebook ({rulesTournament.game_mode})
              </CategoryMarker>
              <h3 className="mt-3 text-[24px] font-extrabold leading-[28px] text-ink">
                {rulesTournament.title}
              </h3>
            </div>

            <div className="max-h-[55vh] overflow-y-auto border border-rule bg-surface p-4 text-base leading-relaxed whitespace-pre-wrap text-ink">
              {rulesTournament.rules ||
                `1. All players must register with valid Free Fire UIDs.
2. Duplicate Free Fire UIDs are strictly forbidden across teams.
3. Teams must check in 15 minutes before official match start time.
4. Use of hacks, third-party scripts, or bug exploits results in immediate disqualification.
5. Admin decisions on room credentials and points calculations are final.`}
            </div>

            <button
              type="button"
              onClick={() => setRulesTournament(null)}
              className="btn-primary w-full"
            >
              I understand the rules
            </button>
          </div>
        </div>
      )}

      {/* Finished Tournament Results Showcase Modal */}
      {viewResultsModalTourney && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Tournament results"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) handleCloseResultsModal()
          }}
        >
          <div className="modal-panel relative flex max-h-[92vh] w-full max-w-4xl flex-col space-y-5 p-5 sm:p-8">
            <button
              type="button"
              onClick={handleCloseResultsModal}
              className="btn-icon absolute right-4 top-4 border border-rule bg-paper text-ink hover:border-ink"
              aria-label="Close results"
            >
              <X size={18} />
            </button>

            {/* Header */}
            <div className="flex flex-col justify-between gap-4 border-b-2 border-ink pb-5 pr-12 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <CategoryMarker accent="red">
                  {viewResultsModalTourney.game_mode} · Official standings
                </CategoryMarker>
                <h3 className="mt-2 truncate text-[28px] font-extrabold leading-[32px] text-ink">
                  {viewResultsModalTourney.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {(viewResultsModalTourney.results_bgm_url ||
                  viewResultsModalTourney.top_3_teams?.[0]?.results_bgm_url) && (
                  <button
                    type="button"
                    onClick={() => {
                      const songUrl =
                        viewResultsModalTourney.results_bgm_url ||
                        viewResultsModalTourney.top_3_teams?.[0]?.results_bgm_url
                      if (!songUrl) return

                      if (!resultsAudio) {
                        const audio = new Audio(songUrl)
                        audio.preload = 'auto'
                        audio.loop = true
                        audio.volume = 0.75
                        audio.play().then(() => setIsBgmPlaying(true)).catch(() => {})
                        setResultsAudio(audio)
                        return
                      }

                      if (isBgmPlaying) {
                        resultsAudio.pause()
                        setIsBgmPlaying(false)
                      } else {
                        resultsAudio.play().then(() => setIsBgmPlaying(true)).catch(() => {})
                      }
                    }}
                    className={isBgmPlaying ? 'btn-cobalt btn-sm' : 'btn-secondary btn-sm'}
                    title="Toggle Victory Song"
                  >
                    {isBgmPlaying ? (
                      <>
                        <Volume2 size={15} />
                        <span>Victory song playing</span>
                      </>
                    ) : (
                      <>
                        <VolumeX size={15} />
                        <span>Play victory song</span>
                      </>
                    )}
                  </button>
                )}

                {viewResultsModalTourney.prize_pool &&
                  viewResultsModalTourney.prize_pool.trim() !== '' && (
                    <div className="border border-ink bg-surface px-3.5 py-2 text-left sm:text-right">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                        Prize pool
                      </span>
                      <span className="text-base font-extrabold text-ink">
                        {viewResultsModalTourney.prize_pool}
                      </span>
                    </div>
                  )}
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-8 overflow-y-auto pr-1">
              {/* Top Champions Showcase */}
              <div className="mx-auto w-full max-w-[440px] pb-3 pr-3">
                <div className="hero-frame bg-paper">
                  <div className="relative aspect-square w-full overflow-hidden border-b border-ink bg-surface">
                    {viewResultsModalTourney.champions_image_url ? (
                      <img
                        src={viewResultsModalTourney.champions_image_url}
                        alt="Tournament Champions"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          ;(e.target as HTMLImageElement).style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-ink p-8 text-center text-paper">
                        <span className="font-display text-6xl tracking-wider">CHAMPIONS</span>
                        <span className="mt-2 text-sm uppercase tracking-widest text-paper/75">
                          Official Tournament Winners
                        </span>
                      </div>
                    )}
                    <span className="badge-brand absolute left-3 top-3">
                      Official champions
                    </span>
                  </div>

                  {viewResultsModalTourney.top_3_teams &&
                    viewResultsModalTourney.top_3_teams.length > 0 && (
                      <div className="bg-ink p-5 text-paper">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-red">
                              1st place champion squad
                            </p>
                            <h4 className="mt-1 text-2xl font-extrabold uppercase text-paper">
                              {viewResultsModalTourney.top_3_teams.find((t) => t.rank === 1)
                                ?.team_name || 'CHAMPION TEAM'}
                            </h4>
                            <p className="mt-1 text-sm text-paper/80">
                              Leader:{' '}
                              <strong className="text-paper">
                                {
                                  viewResultsModalTourney.top_3_teams.find((t) => t.rank === 1)
                                    ?.captain_name
                                }
                              </strong>
                              {viewResultsModalTourney.top_3_teams.find((t) => t.rank === 1)
                                ?.captain_uid && (
                                <span className="ml-2 font-mono text-xs text-paper/80">
                                  UID:{' '}
                                  {
                                    viewResultsModalTourney.top_3_teams.find((t) => t.rank === 1)
                                      ?.captain_uid
                                  }
                                </span>
                              )}
                            </p>
                          </div>

                          {viewResultsModalTourney.top_3_teams.find((t) => t.rank === 1)?.prize && (
                            <div className="border border-paper/40 px-3 py-1.5 text-left sm:text-right">
                              <span className="block text-[10px] font-bold uppercase tracking-wider text-paper/70">
                                Reward
                              </span>
                              <span className="text-base font-extrabold text-paper">
                                {
                                  viewResultsModalTourney.top_3_teams.find((t) => t.rank === 1)
                                    ?.prize
                                }
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                </div>
              </div>

              {/* Top 3 Podium */}
              <div className="space-y-4">
                <CategoryMarker accent="cobalt">Top 3 winning squads podium</CategoryMarker>

                {viewResultsModalTourney.top_3_teams &&
                viewResultsModalTourney.top_3_teams.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {viewResultsModalTourney.top_3_teams.map((top) => {
                      const isGold = top.rank === 1
                      const isSilver = top.rank === 2

                      return (
                        <div
                          key={top.rank}
                          className={`flex flex-col justify-between border p-5 ${
                            isGold
                              ? 'border-cobalt bg-cobalt text-paper'
                              : isSilver
                                ? 'border-ink bg-paper text-ink'
                                : 'border-rule bg-surface text-ink'
                          }`}
                        >
                          <div>
                            <div
                              className={`flex items-center justify-between gap-2 border-b pb-3 ${
                                isGold ? 'border-paper/40' : 'border-rule'
                              }`}
                            >
                              <span
                                className={`text-xs font-extrabold uppercase tracking-wider ${
                                  isGold ? 'text-paper' : 'text-ink'
                                }`}
                              >
                                {isGold
                                  ? '1st · Champion'
                                  : isSilver
                                    ? '2nd · Runner up'
                                    : '3rd · 2nd runner up'}
                              </span>
                              {top.prize && top.prize.trim() !== '' && (
                                <span
                                  className={`px-2 py-0.5 text-xs font-bold ${
                                    isGold
                                      ? 'border border-paper text-paper'
                                      : 'border border-ink bg-paper text-ink'
                                  }`}
                                >
                                  {top.prize}
                                </span>
                              )}
                            </div>

                            <h5
                              className={`mt-4 break-words text-xl font-extrabold uppercase ${
                                isGold ? 'text-paper' : 'text-ink'
                              }`}
                            >
                              {top.team_name}
                            </h5>

                            {top.player_names && top.player_names.length > 0 ? (
                              <div
                                className={`mt-4 space-y-2 border-t pt-3 text-xs ${
                                  isGold ? 'border-paper/40' : 'border-rule'
                                }`}
                              >
                                {top.player_names.map((rawName, pIdx) => {
                                  const isLeader = pIdx === 0
                                  const name =
                                    rawName?.trim() || (isLeader ? top.captain_name?.trim() || '' : '')
                                  const pUid =
                                    top.player_uids?.[pIdx]?.trim() ||
                                    (isLeader ? top.captain_uid?.trim() || '' : '')

                                  if (!name && !pUid) return null
                                  const pAvatar =
                                    avatarMap.get(pUid.toLowerCase()) ||
                                    avatarMap.get(name.toLowerCase()) ||
                                    null

                                  return (
                                    <div
                                      key={pIdx}
                                      className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 ${
                                        isGold
                                          ? 'border-paper/40 bg-paper/10 text-paper'
                                          : 'border-rule bg-paper text-ink'
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <UserAvatar
                                          src={pAvatar}
                                          name={name || `Player ${pIdx + 1}`}
                                          size="xs"
                                        />
                                        <span className="truncate font-semibold">
                                          {pIdx + 1}. {name || `Player ${pIdx + 1}`}
                                          {isLeader ? ' (C)' : ''}
                                        </span>
                                      </div>
                                      {pUid && (
                                        <span className="shrink-0 font-mono text-[11px]">
                                          {pUid}
                                        </span>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            ) : (
                              <div
                                className={`mt-3 flex items-center justify-between gap-2 border-t pt-3 text-xs ${
                                  isGold ? 'border-paper/40 text-paper' : 'border-rule text-ink'
                                }`}
                              >
                                <span className="font-semibold">Leader: {top.captain_name}</span>
                                {top.captain_uid && (
                                  <span className="font-mono">UID: {top.captain_uid}</span>
                                )}
                              </div>
                            )}
                          </div>

                          <div
                            className={`mt-4 flex items-center justify-between border-t pt-3 text-xs font-bold ${
                              isGold ? 'border-paper/40 text-paper' : 'border-rule text-ink'
                            }`}
                          >
                            <span>{top.kills && top.kills > 0 ? `${top.kills} KILLS` : ''}</span>
                            <span>{top.points || 0} POINTS</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="border border-rule p-6 text-center text-sm text-muted">
                    Top 3 podium details pending admin announcement.
                  </div>
                )}
              </div>

              {/* All Registered Teams */}
              <div className="space-y-4 border-t-2 border-ink pt-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <h4 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink">
                    <Users size={16} />
                    <span>All registered teams ({viewResultsRegs.length})</span>
                  </h4>
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={14} />
                    <input
                      type="text"
                      placeholder="Search team or UID..."
                      value={resultsSearchQuery}
                      onChange={(e) => setResultsSearchQuery(e.target.value)}
                      className="field pl-9"
                    />
                  </div>
                </div>

                {viewResultsRegs.length === 0 ? (
                  <div className="border border-rule p-6 text-center text-sm text-muted">
                    No registered teams found for this tournament.
                  </div>
                ) : (
                  <div className="max-h-80 divide-y divide-rule overflow-y-auto border border-ink bg-paper">
                    {(() => {
                      let activePlace = 0
                      return viewResultsRegs
                        .filter((r) => {
                          if (!resultsSearchQuery) return true
                          const q = resultsSearchQuery.toLowerCase()
                          return (
                            (r.team_name && r.team_name.toLowerCase().includes(q)) ||
                            (r.captain_name && r.captain_name.toLowerCase().includes(q)) ||
                            (r.captain_free_fire_uid && r.captain_free_fire_uid.includes(q))
                          )
                        })
                        .map((r) => {
                          const isEliminated = Boolean(r.is_eliminated)
                          const displayPlace = isEliminated ? 0 : ++activePlace
                          return (
                            <div
                              key={r.id}
                              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                                isEliminated
                                  ? 'border-l-4 border-l-brand-red bg-red-50/90'
                                  : 'hover:bg-surface'
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3">
                                {isEliminated ? (
                                  <AntonBadge size="sm" variant="red">
                                    ELIM
                                  </AntonBadge>
                                ) : (
                                  <AntonBadge size="sm" variant="surface">
                                    #{displayPlace}
                                  </AntonBadge>
                                )}
                                <div className="min-w-0 flex-1 space-y-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h5
                                      className={`truncate text-base font-bold ${
                                        isEliminated ? 'text-brand-red line-through' : 'text-ink'
                                      }`}
                                    >
                                      {r.team_name || r.captain_name}
                                    </h5>
                                    {isEliminated && (
                                      <span className="bg-brand-red px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                                        Eliminated
                                      </span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                                    <div className="flex items-center gap-2 border border-rule bg-paper p-2 min-w-0">
                                      <UserAvatar
                                        src={
                                          avatarMap.get((r.captain_free_fire_uid || '').trim().toLowerCase()) ||
                                          avatarMap.get((r.captain_name || '').trim().toLowerCase())
                                        }
                                        name={r.captain_name}
                                        size="xs"
                                      />
                                      <div className="min-w-0">
                                        <span className="block truncate font-bold text-ink">
                                          Leader: {r.captain_name}
                                        </span>
                                        <span className="block truncate font-mono text-muted">
                                          UID: {r.captain_free_fire_uid || 'N/A'}
                                        </span>
                                      </div>
                                    </div>
                                    {[0, 1, 2].map((pIdx) => (
                                      <div key={pIdx} className="flex items-center gap-2 border border-rule bg-surface p-2 min-w-0">
                                        <UserAvatar
                                          src={
                                            avatarMap.get((r.teammate_uids?.[pIdx] || '').trim().toLowerCase()) ||
                                            avatarMap.get((r.teammate_names?.[pIdx] || '').trim().toLowerCase())
                                          }
                                          name={r.teammate_names?.[pIdx]}
                                          size="xs"
                                        />
                                        <div className="min-w-0">
                                          <span className="block truncate font-semibold text-ink">
                                            {pIdx + 2}nd: {r.teammate_names?.[pIdx] || 'N/A'}
                                          </span>
                                          <span className="block truncate font-mono text-muted">
                                            UID: {r.teammate_uids?.[pIdx] || 'N/A'}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                                {r.kills && r.kills > 0 ? (
                                  <span className="font-mono text-sm font-bold text-ink">
                                    {r.kills} KILLS
                                  </span>
                                ) : null}
                                {isEliminated ? (
                                  <span className="bg-brand-red px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                                    Eliminated
                                  </span>
                                ) : (
                                  <span className="badge-cobalt">Verified</span>
                                )}
                              </div>
                            </div>
                          )
                        })
                    })()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </SitePage>
  )
}
