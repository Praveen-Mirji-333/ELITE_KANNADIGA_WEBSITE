'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Crown,
  MapPin,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { SitePage } from '../../../components/layout/SitePage'
import { AntonBadge, CategoryMarker } from '../../../components/ui/editorial'
import { UserAvatar } from '../../../components/ui/UserAvatar'
import type { HomeBanner, TopTeamDetail, Tournament } from '../../../lib/types'
import {
  fetchAvatarMap,
  fetchSeasonWinnerBySlug,
} from '../../../lib/supabase'
import { toSeasonSlug } from '../../../lib/utils'

function formatSeasonDate(dateStr?: string) {
  if (!dateStr) return 'Completed'
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  } catch {
    return 'Completed'
  }
}

function buildRosterRows(team: TopTeamDetail) {
  const names = team.player_names || []
  const uids = team.player_uids || []
  const maxLen = Math.max(names.length, uids.length, 1)
  const rows: { name: string; uid: string; isCaptain: boolean }[] = []

  for (let i = 0; i < maxLen; i++) {
    const isCaptain = i === 0
    const name =
      (names[i] || '').trim() || (isCaptain ? (team.captain_name || '').trim() : '')
    const uid =
      (uids[i] || '').trim() || (isCaptain ? (team.captain_uid || '').trim() : '')
    if (!name && !uid) continue
    rows.push({
      name: name || `Player ${i + 1}`,
      uid,
      isCaptain,
    })
  }

  return rows
}

export default function SeasonWinnerPage() {
  const params = useParams<{ slug: string }>()
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug || ''

  const [loading, setLoading] = useState(true)
  const [season, setSeason] = useState<Tournament | null>(null)
  const [linkedBanner, setLinkedBanner] = useState<HomeBanner | null>(null)
  const [allSeasons, setAllSeasons] = useState<Tournament[]>([])
  const [avatarMap, setAvatarMap] = useState<Map<string, string>>(new Map())
  const [isBgmPlaying, setIsBgmPlaying] = useState(false)
  const [isBgmMuted, setIsBgmMuted] = useState(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const userMutedRef = useRef(false)

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      userMutedRef.current = false
      setIsBgmMuted(false)
      setIsBgmPlaying(false)
      try {
        const [{ season: foundSeason, linkedBanner: foundBanner, allSeasons: list }, avatars] =
          await Promise.all([
            fetchSeasonWinnerBySlug(slug),
            fetchAvatarMap(),
          ])
        if (!active) return
        setSeason(foundSeason)
        setLinkedBanner(foundBanner)
        setAllSeasons(list)
        setAvatarMap(avatars)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
        audioRef.current = null
      }
      setIsBgmPlaying(false)
    }
  }, [slug])

  const songUrl =
    season?.results_bgm_url || season?.top_3_teams?.[0]?.results_bgm_url || ''

  // Autoplay victory anthem on page entry (looped & unmuted); if browser blocks
  // initial unmuted autoplay on direct URL load, start immediately on first interaction.
  useEffect(() => {
    if (!songUrl || typeof window === 'undefined') return

    let cancelled = false
    const audio = new Audio(songUrl)
    audio.preload = 'auto'
    audio.loop = true
    audio.muted = false
    audio.volume = 0.75
    audioRef.current = audio

    const removeGestureListeners = () => {
      window.removeEventListener('pointerdown', resumeOnGesture)
      window.removeEventListener('keydown', resumeOnGesture)
      window.removeEventListener('touchstart', resumeOnGesture)
    }

    const resumeOnGesture = () => {
      if (cancelled || userMutedRef.current || !audioRef.current) {
        removeGestureListeners()
        return
      }
      audioRef.current.muted = false
      audioRef.current
        .play()
        .then(() => {
          if (!cancelled) {
            setIsBgmPlaying(true)
            setIsBgmMuted(false)
          }
          removeGestureListeners()
        })
        .catch(() => {})
    }

    audio
      .play()
      .then(() => {
        if (!cancelled) {
          setIsBgmPlaying(true)
          setIsBgmMuted(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsBgmPlaying(false)
          window.addEventListener('pointerdown', resumeOnGesture, { passive: true })
          window.addEventListener('keydown', resumeOnGesture, { passive: true })
          window.addEventListener('touchstart', resumeOnGesture, { passive: true })
        }
      })

    return () => {
      cancelled = true
      removeGestureListeners()
      audio.pause()
      audio.src = ''
      if (audioRef.current === audio) {
        audioRef.current = null
      }
    }
  }, [songUrl])

  const handleToggleSong = () => {
    if (!songUrl) return
    const audio = audioRef.current
    if (!audio) {
      const fresh = new Audio(songUrl)
      fresh.preload = 'auto'
      fresh.loop = true
      fresh.muted = false
      fresh.volume = 0.75
      userMutedRef.current = false
      fresh
        .play()
        .then(() => {
          setIsBgmPlaying(true)
          setIsBgmMuted(false)
        })
        .catch(() => {})
      audioRef.current = fresh
      return
    }

    if (isBgmPlaying && !isBgmMuted) {
      userMutedRef.current = true
      audio.muted = true
      audio.pause()
      setIsBgmMuted(true)
      setIsBgmPlaying(false)
    } else {
      userMutedRef.current = false
      audio.muted = false
      audio
        .play()
        .then(() => {
          setIsBgmMuted(false)
          setIsBgmPlaying(true)
        })
        .catch(() => {})
    }
  }

  const sortedTeams = [...(season?.top_3_teams || [])].sort(
    (a, b) => (a.rank || 99) - (b.rank || 99)
  )
  const topTwoTeams = sortedTeams.filter((t) => t.rank === 1 || t.rank === 2).slice(0, 2)
  const displayTopTwo =
    topTwoTeams.length > 0 ? topTwoTeams : sortedTeams.slice(0, 2)
  const thirdPlaceTeam = sortedTeams.find((t) => t.rank === 3) || sortedTeams[2]

  // Top Winners Banner resolution:
  // 1) Linked 2:1 Home Banner (exact championship banner)
  // 2) Fallback to tournament.champions_image_url
  const topBannerImage = linkedBanner?.image_url || season?.champions_image_url || ''
  const topBannerMobileImage = linkedBanner?.mobile_image_url || ''
  const hasSeparateChampionPoster =
    Boolean(linkedBanner?.image_url) &&
    Boolean(season?.champions_image_url) &&
    linkedBanner?.image_url !== season?.champions_image_url

  return (
    <SitePage>
      {loading ? (
        <section className="pb-16 pt-4 sm:pt-8">
          <div className="site-container space-y-6">
            <div className="h-8 w-48 animate-pulse bg-surface border border-rule" />
            <div className="aspect-[2/1] w-full animate-pulse border border-ink bg-surface" />
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="h-64 animate-pulse border border-rule bg-surface" />
              <div className="h-64 animate-pulse border border-rule bg-surface" />
            </div>
          </div>
        </section>
      ) : !season ? (
        <section className="py-16">
          <div className="site-container">
            <div className="mx-auto max-w-xl border border-ink bg-paper p-8 text-center">
              <CategoryMarker accent="red">Season archive</CategoryMarker>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
                Season winners not found
              </h1>
              <p className="mt-3 text-base text-muted">
                We could not find published results for &ldquo;{slug}&rdquo;. Browse all completed seasons or return to the home page.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link href="/" className="btn-primary">
                  <ArrowLeft size={16} />
                  <span>Back to home</span>
                </Link>
                <Link href="/seasons" className="btn-secondary">
                  <span>All seasons</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* ============================================================
              TOP WINNERS BANNER + SEASON HEADER
              ============================================================ */}
          <section className="-mt-4 pb-0 sm:mt-0">
            {/* Top Utility Navigation — Home, All Seasons, and Mute aligned on one line */}
            <div className="site-container pb-4 pt-2 sm:pb-6">
              <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-rule pb-4">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                  <Link
                    href="/"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border border-ink bg-paper px-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-ink hover:text-paper sm:px-3 sm:text-xs"
                  >
                    <ArrowLeft size={13} />
                    <span>Home</span>
                  </Link>
                  <Link
                    href="/seasons"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border border-rule bg-surface px-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:border-ink sm:px-3 sm:text-xs"
                  >
                    <Trophy size={13} className="text-brand-red" />
                    <span>All Seasons</span>
                  </Link>
                </div>

                {songUrl && (
                  <button
                    type="button"
                    onClick={handleToggleSong}
                    aria-label={isBgmPlaying && !isBgmMuted ? 'Mute victory anthem' : 'Unmute victory anthem'}
                    className={`ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border px-2.5 text-[11px] font-bold uppercase tracking-[0.06em] transition-colors sm:px-3 sm:text-xs ${
                      isBgmPlaying && !isBgmMuted
                        ? 'border-cobalt bg-cobalt text-paper hover:bg-paper hover:text-cobalt'
                        : 'border-ink bg-paper text-ink hover:bg-ink hover:text-paper'
                    }`}
                  >
                    {isBgmPlaying && !isBgmMuted ? (
                      <>
                        <Volume2 size={14} />
                        <span className="sm:hidden">Mute</span>
                        <span className="hidden sm:inline">Victory Anthem · Mute</span>
                      </>
                    ) : (
                      <>
                        <VolumeX size={14} />
                        <span className="sm:hidden">{isBgmMuted ? 'Unmute' : 'Play'}</span>
                        <span className="hidden sm:inline">
                          {isBgmMuted ? 'Unmute Anthem' : 'Play Victory Anthem'}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Season Title & Metadata */}
              <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <CategoryMarker accent="red">
                    Official Champions · {season.game_mode || 'CS SQUAD BATTLE'}
                  </CategoryMarker>
                  <h1 className="mt-2 text-[36px] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink sm:text-[52px] lg:text-[64px]">
                    {season.title}{' '}
                    <span className="text-brand-red">Winners</span>
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.06em]">
                  <span className="inline-flex items-center gap-1.5 border border-rule bg-surface px-3 py-2 text-ink">
                    <MapPin size={13} className="text-brand-red" />
                    {season.map || 'BERMUDA'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 border border-rule bg-surface px-3 py-2 text-ink">
                    <Calendar size={13} className="text-cobalt" />
                    {formatSeasonDate(season.tournament_start)}
                  </span>
                  {season.prize_pool && (
                    <span className="inline-flex items-center gap-1.5 border border-ink bg-ink px-3 py-2 text-paper">
                      <Trophy size={13} className="text-brand-red" />
                      {season.prize_pool}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Winners Banner Frame — Full-bleed on mobile, 1280px container on sm+ */}
            {topBannerImage && (
              <div className="mx-auto w-full max-w-[1280px] px-0 sm:px-4">
                <div className="border-y border-ink bg-paper sm:border">
                  <div
                    className={`relative w-full overflow-hidden bg-surface ${
                      linkedBanner
                        ? topBannerMobileImage
                          ? 'aspect-[4/3] sm:aspect-[2/1]'
                          : 'aspect-[2/1]'
                        : 'aspect-[16/10] sm:aspect-[2/1]'
                    }`}
                  >
                    {topBannerMobileImage ? (
                      <picture>
                        <source media="(max-width: 639px)" srcSet={topBannerMobileImage} />
                        <img
                          src={topBannerImage}
                          alt={`${season.title} Champions Banner`}
                          className="block h-full w-full object-cover object-center"
                        />
                      </picture>
                    ) : (
                      <img
                        src={topBannerImage}
                        alt={`${season.title} Champions Banner`}
                        className={`block h-full w-full ${
                          linkedBanner
                            ? 'object-cover object-center'
                            : 'object-contain bg-paper sm:object-cover'
                        }`}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ============================================================
              TOP 2 TEAMS PODIUM SHOWCASE
              ============================================================ */}
          <section
            className={`pb-12 pt-6 sm:pb-16 sm:pt-8 ${
              topBannerImage ? '' : 'border-t-2 border-ink'
            }`}
          >
            <div className="site-container">
              <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <CategoryMarker accent="cobalt">Finalists &amp; Podium</CategoryMarker>
                  <h2 className="mt-2 text-[32px] font-extrabold leading-[1.05] tracking-[-0.025em] text-ink sm:text-[44px]">
                    Top 2 <span className="text-cobalt">Teams</span>
                  </h2>
                </div>
                <p className="max-w-md text-sm text-muted sm:text-right sm:text-base">
                  Verified champion and runner-up squads from {season.title}.
                </p>
              </div>

              {displayTopTwo.length === 0 ? (
                <div className="border border-rule bg-surface p-10 text-center">
                  <p className="text-lg font-bold text-ink">
                    Top teams have not been published for this season yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
                  {displayTopTwo.map((team, idx) => {
                    const isChampion = team.rank === 1 || idx === 0
                    const roster = buildRosterRows(team)

                    return (
                      <article
                        key={`${team.rank}-${team.team_name}`}
                        className={`flex flex-col justify-between border border-t-4 bg-paper text-ink ${
                          isChampion
                            ? 'border-ink border-t-brand-red bg-[#FDF5F5]'
                            : 'border-ink border-t-cobalt bg-paper'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="p-5 sm:p-7">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                            <div className="flex items-center gap-3">
                              <AntonBadge
                                size="sm"
                                variant={isChampion ? 'red' : 'cobalt'}
                              >
                                {String(team.rank || idx + 1).padStart(2, '0')}
                              </AntonBadge>
                              <div>
                                <p
                                  className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                                    isChampion ? 'text-brand-red' : 'text-cobalt'
                                  }`}
                                >
                                  {isChampion ? '1st Place · Champions' : '2nd Place · Runners-Up'}
                                </p>
                                <h3 className="mt-0.5 text-2xl font-extrabold uppercase tracking-tight text-ink sm:text-3xl">
                                  {team.team_name || 'Squad'}
                                </h3>
                              </div>
                            </div>

                            {isChampion && (
                              <span className="inline-flex items-center gap-1.5 border border-brand-red bg-brand-red px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-paper">
                                <Crown size={13} />
                                Champions
                              </span>
                            )}
                          </div>

                          {/* Key Stats Strip */}
                          <div className="mt-4 grid grid-cols-3 gap-2">
                            <div
                              className={`border border-rule px-3 py-2.5 ${
                                isChampion ? 'bg-paper' : 'bg-surface'
                              }`}
                            >
                              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                                Captain
                              </span>
                              <span className="mt-0.5 block truncate text-sm font-bold text-ink">
                                {team.captain_name || roster[0]?.name || 'Leader'}
                              </span>
                            </div>

                            <div
                              className={`border border-rule px-3 py-2.5 ${
                                isChampion ? 'bg-paper' : 'bg-surface'
                              }`}
                            >
                              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                                Points
                              </span>
                              <span className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-ink">
                                {team.points ?? 0} PTS
                              </span>
                            </div>

                            <div
                              className={`border border-rule px-3 py-2.5 ${
                                isChampion ? 'bg-paper' : 'bg-surface'
                              }`}
                            >
                              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                                {team.prize ? 'Reward' : 'Kills'}
                              </span>
                              <span className="mt-0.5 block truncate font-mono text-sm font-bold tabular-nums text-ink">
                                {team.prize && team.prize.trim() !== ''
                                  ? team.prize
                                  : `${team.kills ?? 0} Kills`}
                              </span>
                            </div>
                          </div>

                          {/* Squad Roster */}
                          <div className="mt-5">
                            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                              Playing 4 Squad Roster
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {roster.map((player, pIdx) => {
                                const avatar =
                                  (player.uid &&
                                    avatarMap.get(player.uid.toLowerCase())) ||
                                  avatarMap.get(player.name.toLowerCase()) ||
                                  null
                                return (
                                  <div
                                    key={`${pIdx}-${player.name}`}
                                    className={`flex items-center justify-between gap-2.5 border border-rule px-3 py-2 ${
                                      isChampion ? 'bg-paper' : 'bg-surface'
                                    }`}
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <UserAvatar
                                        src={avatar}
                                        name={player.name}
                                        size="xs"
                                      />
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-bold text-ink">
                                          {player.name}
                                        </p>
                                        {player.uid && (
                                          <p className="truncate font-mono text-[11px] text-muted">
                                            UID: {player.uid}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                    {player.isCaptain && (
                                      <span
                                        className={`shrink-0 px-1.5 py-0.5 text-[10px] font-bold uppercase text-paper ${
                                          isChampion ? 'bg-brand-red' : 'bg-cobalt'
                                        }`}
                                      >
                                        IGL
                                      </span>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}

              {/* Optional 3rd Place Honorable Finish */}
              {thirdPlaceTeam && (
                <div className="mt-6 flex flex-col justify-between gap-4 border border-rule bg-surface p-5 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    <AntonBadge size="sm" variant="surface">
                      03
                    </AntonBadge>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                        3rd Place · Podium Finish
                      </p>
                      <h3 className="text-lg font-extrabold uppercase text-ink">
                        {thirdPlaceTeam.team_name}
                      </h3>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-muted">
                    <span>
                      Captain: <strong className="text-ink">{thirdPlaceTeam.captain_name}</strong>
                    </span>
                    <span className="border border-rule bg-paper px-2.5 py-1 font-mono text-ink">
                      {thirdPlaceTeam.points ?? 0} PTS
                    </span>
                  </div>
                </div>
              )}

              {/* Separate Official Victory Poster (if distinct from top 2:1 banner) */}
              {hasSeparateChampionPoster && season.champions_image_url && (
                <div className="mt-10 border border-ink bg-paper p-5 sm:p-6">
                  <div className="grid items-center gap-6 md:grid-cols-[260px_1fr]">
                    <div className="aspect-square w-full overflow-hidden border border-ink bg-surface">
                      <img
                        src={season.champions_image_url}
                        alt={`${season.title} Official Champion Poster`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div>
                      <CategoryMarker accent="red">Official Trophy Frame</CategoryMarker>
                      <h3 className="mt-2 text-2xl font-extrabold text-ink sm:text-3xl">
                        {displayTopTwo[0]?.team_name || season.title} — Champions Artwork
                      </h3>
                      <p className="mt-2 max-w-xl text-sm text-muted sm:text-base">
                        Official commemorative champion card awarded to the winning squad of{' '}
                        {season.title}.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ============================================================
              OTHER COMPLETED SEASONS NAVIGATION
              ============================================================ */}
          {allSeasons.length > 1 && (
            <section className="section border-t-2 border-ink bg-surface">
              <div className="site-container">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CategoryMarker accent="red">Championship History</CategoryMarker>
                    <h2 className="mt-2 text-2xl font-extrabold text-ink sm:text-3xl">
                      Explore Other Seasons
                    </h2>
                  </div>
                  <Link href="/seasons" className="btn-secondary btn-sm">
                    <span>View all seasons</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {allSeasons.map((item) => {
                    const itemSlug = toSeasonSlug(item.title || item.slug || item.id)
                    const isCurrent = item.id === season.id
                    const champ =
                      item.top_3_teams?.find((t) => t.rank === 1) ||
                      item.top_3_teams?.[0]

                    return (
                      <Link
                        key={item.id}
                        href={`/seasons/${itemSlug}`}
                        className={`flex flex-col justify-between border p-5 transition-colors ${
                          isCurrent
                            ? 'border-ink border-l-4 border-l-brand-red bg-paper'
                            : 'border-rule bg-paper hover:border-ink'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-[0.08em] text-cobalt">
                              {formatSeasonDate(item.tournament_start)}
                            </span>
                            {isCurrent && (
                              <span className="badge-brand">Viewing</span>
                            )}
                          </div>
                          <h3 className="mt-2 text-xl font-extrabold text-ink">
                            {item.title}
                          </h3>
                          {champ && (
                            <p className="mt-1 text-sm text-muted">
                              Champion: <strong className="text-ink">{champ.team_name}</strong>
                            </p>
                          )}
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-rule pt-3 text-xs font-bold text-ink">
                          <span>View winners &amp; top 2 teams</span>
                          <ArrowRight size={14} />
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </SitePage>
  )
}
