'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart2,
  Calendar,
  Check,
  Crown,
  Flame,
  Gamepad2,
  Layers,
  Medal,
  Play,
  Radio,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Swords,
  Trophy,
  Tv,
  User,
  Users,
} from 'lucide-react'
import { SitePage } from '../components/layout/SitePage'
import { SectionHeader } from '../components/layout/SectionHeader'
import { AntonBadge, CategoryMarker, ChapterRule } from '../components/ui/editorial'
import { UserAvatar } from '../components/ui/UserAvatar'
import { HeroShowcase, type HeroSlide } from '../components/home/HeroShowcase'
import { HomeBannerCarousel } from '../components/home/HomeBannerCarousel'
import { TournamentCard } from '../components/tournaments/TournamentCard'
import {
  fetchEliteArmyGuild,
  fetchFeaturedArenaSlides,
  fetchHeroShowcaseConfig,
  fetchHeroShowcaseSlides,
  fetchRankings,
  fetchTournaments,
  type FeaturedArenaSlide,
  LeaderboardPlayer,
  trackPageVisit,
} from '../lib/supabase'
import type { Guild, GuildMember, Tournament } from '../lib/types'

type ArenaCardWatermark = 'crown' | 'trophy' | 'badge'

interface ArenaNavCard {
  title: string
  kannadaTitle: string
  description: string
  href?: string
  external?: boolean
  action?: 'dashboard'
  tag: string
  actionText: string
  isLead?: boolean
  isLive?: boolean
  icon?: 'trophy' | 'chart' | 'users' | 'user'
  watermark?: ArenaCardWatermark
  mobileImage?: string
  mobileImgClass?: string
}

const navCards: ArenaNavCard[] = [
  {
    title: 'Tournaments',
    kannadaTitle: 'ಟೂರ್ನಮೆಂಟ್ಗಳು',
    description:
      'Compete in verified Clash Squad and Battle Royale cash brackets with transparent rules and published podium results.',
    href: '/tournaments',
    tag: '₹10,000+ Cash',
    actionText: 'Enter tournaments',
    isLead: true,
    icon: 'trophy',
  },
  {
    title: 'Live Arena',
    kannadaTitle: 'ಲೈವ್ ಪ್ರಸಾರಗಳು',
    description: 'Live points table, rounds-lost tie-breakers, and official stream intel.',
    href: 'https://www.youtube.com/@elite-kannadiga',
    external: true,
    tag: 'Live Stream',
    actionText: 'Watch live',
    isLive: true,
    mobileImage: '/images/arena-live-promo.png',
    mobileImgClass: 'bottom-0 right-0 h-[176px] sm:h-[205px]',
  },
  {
    title: 'Leaderboard',
    kannadaTitle: 'ಲೀಡರ್‌ಬೋರ್ಡ್',
    description: 'Daily login streaks, Gun Gods, and Movement Gods state rankings.',
    href: '/leaderboard',
    tag: 'Top 100 Players',
    actionText: 'View rankings',
    icon: 'chart',
    mobileImage: '/images/arena-leaderboard-promo.png',
    mobileImgClass: 'bottom-0 -right-4 h-[182px] sm:h-[210px]',
  },
  {
    title: 'Elite Guild',
    kannadaTitle: 'ಎಲಿಟ್ ಗಿಲ್ಡ್',
    description: '8-tier squad hierarchy, verified roster, and 1-rank-above duels.',
    href: '/guilds',
    tag: 'Tier 1 Squad',
    actionText: 'Inspect roster',
    icon: 'users',
    watermark: 'crown',
    mobileImage: '/images/arena-guild-promo.png',
    mobileImgClass: 'bottom-0 right-0 h-[168px] sm:h-[198px]',
  },
  {
    title: 'Achievements',
    kannadaTitle: 'ಸಾಧನೆಗಳು',
    description: 'Hall of fame cards, verified player unlocks, and XP rewards.',
    href: '/achievements',
    tag: 'Badges & Trophies',
    actionText: 'Browse badges',
    icon: 'trophy',
    watermark: 'trophy',
    mobileImage: '/images/arena-achievements-promo.png',
    mobileImgClass: 'bottom-0 -right-1 h-[173px] sm:h-[202px]',
  },
  {
    title: 'My Profile',
    kannadaTitle: 'ನನ್ನ ಪ್ರೊಫೈಲ್',
    description: 'Claim daily XP streaks, update player details, and manage registrations.',
    action: 'dashboard',
    tag: 'UID & Rewards',
    actionText: 'Open profile',
    icon: 'user',
    watermark: 'badge',
    mobileImage: '/images/arena-profile-promo.png',
    mobileImgClass: 'bottom-0 -right-2 h-[168px] sm:h-[196px]',
  },
]

function renderArenaCardIcon(icon?: ArenaNavCard['icon'], isLive?: boolean) {
  if (isLive) {
    return <span className="h-2.5 w-2.5 shrink-0 bg-brand-red" aria-hidden="true" />
  }
  switch (icon) {
    case 'trophy':
      return <Trophy size={15} className="shrink-0 text-brand-red" aria-hidden="true" />
    case 'chart':
      return <BarChart2 size={15} className="shrink-0 text-brand-red" aria-hidden="true" />
    case 'users':
      return <Users size={15} className="shrink-0 text-brand-red" aria-hidden="true" />
    case 'user':
      return <User size={15} className="shrink-0 text-brand-red" aria-hidden="true" />
    default:
      return <span className="h-2.5 w-2.5 shrink-0 bg-ink" aria-hidden="true" />
  }
}

function ArenaWatermark({ kind }: { kind?: ArenaCardWatermark }) {
  if (!kind) return null

  if (kind === 'crown') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 64 56"
        fill="none"
        className="pointer-events-none absolute right-5 top-1/2 h-14 w-16 -translate-y-1/2 text-brand-red/[0.12]"
      >
        <path
          d="M8 42L4 14L20 26L32 8L44 26L60 14L56 42H8ZM8 48H56"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>
    )
  }

  if (kind === 'trophy') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        fill="currentColor"
        className="pointer-events-none absolute right-5 top-1/2 h-14 w-14 -translate-y-1/2 text-brand-red/[0.12]"
      >
        <path d="M16 10H48V24C48 33 41 40 32 40C23 40 16 33 16 24V10ZM10 14H16V24H12C9 24 8 22 8 19V16C8 14.9 8.9 14 10 14ZM48 14H54C55.1 14 56 14.9 56 16V19C56 22 55 24 52 24H48V14ZM29 40H35V49H43V54H21V49H29V40Z" />
      </svg>
    )
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 52"
      fill="none"
      className="pointer-events-none absolute right-5 top-1/2 h-12 w-16 -translate-y-1/2 text-brand-red/[0.12]"
    >
      <rect x="4" y="6" width="56" height="40" stroke="currentColor" strokeWidth="3.5" />
      <circle cx="20" cy="24" r="6" fill="currentColor" />
      <path d="M12 37C13.5 32.5 26.5 32.5 28 37" stroke="currentColor" strokeWidth="3" />
      <path d="M35 19H52M35 28H48M35 35H44" stroke="currentColor" strokeWidth="3" />
    </svg>
  )
}

export default function HomePage() {
  const router = useRouter()
  const [activeLeaderboardTab, setActiveLeaderboardTab] = useState<'XP' | 'STREAK' | 'LEVEL'>('XP')
  const [allTournaments, setAllTournaments] = useState<Tournament[]>([])
  const [dbTournaments, setDbTournaments] = useState<Tournament[]>([])
  const [rankings, setRankings] = useState<LeaderboardPlayer[]>([])
  const [guildSummary, setGuildSummary] = useState<{ guild: Guild | null; members: GuildMember[] }>({
    guild: null,
    members: [],
  })
  const [tournamentSearch, setTournamentSearch] = useState('')
  const [selectedFormat, setSelectedFormat] = useState('ALL')
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([])
  const [heroIntervalMs, setHeroIntervalMs] = useState(2000)
  const [heroSlidesLoaded, setHeroSlidesLoaded] = useState(false)
  const [arenaSlides, setArenaSlides] = useState<FeaturedArenaSlide[]>([])
  const [activeArenaSlideIndex, setActiveArenaSlideIndex] = useState(0)

  const loadHeroSlides = useCallback(async () => {
    try {
      const [slidesData, config] = await Promise.all([
        fetchHeroShowcaseSlides(false),
        fetchHeroShowcaseConfig(),
      ])
      setHeroSlides(
        slidesData.map((s) => ({
          id: s.id,
          image: s.image_url,
          title: s.title || 'ELITE ಕನ್ನಡಿಗ — Showcase',
        }))
      )
      setHeroIntervalMs(config.intervalMs)
    } catch {
      // Keep empty slides on error (no hardcoded fallback)
    } finally {
      setHeroSlidesLoaded(true)
    }
  }, [])

  const loadFeaturedArenaSlides = useCallback(async () => {
    try {
      const data = await fetchFeaturedArenaSlides()
      setArenaSlides(data)
      setActiveArenaSlideIndex(0)
    } catch {
      // Keep fallback slides on error
    }
  }, [])

  useEffect(() => {
    trackPageVisit(false)
    loadHeroSlides()
    loadFeaturedArenaSlides()
    async function loadData() {
      try {
        const [fetchedTournaments, fetchedRankings, fetchedGuild] = await Promise.all([
          fetchTournaments(),
          fetchRankings(),
          fetchEliteArmyGuild(),
        ])

        setAllTournaments(fetchedTournaments || [])
        const upcomingOrActive = (fetchedTournaments || []).filter(
          (t) => t.status !== 'completed' && t.status !== 'cancelled'
        )
        setDbTournaments((upcomingOrActive.length > 0 ? upcomingOrActive : fetchedTournaments || []).slice(0, 3))
        setRankings(fetchedRankings || [])
        setGuildSummary(fetchedGuild || { guild: null, members: [] })
      } catch {
        // Keep clean empty defaults on error
      }
    }
    loadData()

    if (typeof window !== 'undefined') {
      window.addEventListener('hero_showcase_updated', loadHeroSlides)
      window.addEventListener('featured_arena_updated', loadFeaturedArenaSlides)
      window.addEventListener('site_settings_updated', loadHeroSlides)
      window.addEventListener('site_settings_updated', loadFeaturedArenaSlides)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('hero_showcase_updated', loadHeroSlides)
        window.removeEventListener('featured_arena_updated', loadFeaturedArenaSlides)
        window.removeEventListener('site_settings_updated', loadHeroSlides)
        window.removeEventListener('site_settings_updated', loadFeaturedArenaSlides)
      }
    }
  }, [loadHeroSlides, loadFeaturedArenaSlides])

  const activeArenaSlidesList =
    arenaSlides.length > 0
      ? arenaSlides
      : [
          { id: 'default-1', image_url: '/images/featured-arena-slide-1.jpg', caption: 'Live Match 1' },
          { id: 'default-2', image_url: '/images/featured-arena-slide-2.jpg', caption: 'Live Match 2' },
        ]

  useEffect(() => {
    if (activeArenaSlidesList.length <= 1) return
    const timer = window.setInterval(() => {
      setActiveArenaSlideIndex((prev) => (prev + 1) % activeArenaSlidesList.length)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [activeArenaSlidesList.length])

  const handleNavCardClick = (card: (typeof navCards)[0]) => {
    if (card.action === 'dashboard') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open_player_dashboard'))
      }
    }
  }

  const sortedTopPlayers = [...rankings]
    .sort((a, b) => {
      if (activeLeaderboardTab === 'XP') return (b.xp || 0) - (a.xp || 0)
      if (activeLeaderboardTab === 'STREAK') return (b.logins || 0) - (a.logins || 0)
      return (b.level || 0) - (a.level || 0)
    })
    .slice(0, 5)
    .map((p, idx) => ({
      rank: idx + 1,
      ign: p.name || 'Player',
      avatar_url: p.avatar_url,
      score:
        activeLeaderboardTab === 'XP'
          ? String(p.xp || 0)
          : activeLeaderboardTab === 'STREAK'
          ? String(p.logins || 0)
          : String(p.level || 1),
      label:
        activeLeaderboardTab === 'XP'
          ? 'XP'
          : activeLeaderboardTab === 'STREAK'
          ? 'days'
          : 'LVL',
      kd: p.tier || 'BRONZE',
    }))

  const recentWinners = allTournaments
    .filter((t) => t.status === 'completed' && t.top_3_teams && t.top_3_teams.length > 0)
    .slice(0, 4)
    .map((t) => {
      const winner = t.top_3_teams?.find((team) => team.rank === 1) || t.top_3_teams?.[0]
      return {
        place: '1ST',
        name: winner?.team_name || 'Champion Squad',
        tournament: t.title,
        date: t.tournament_start
          ? new Date(t.tournament_start).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              timeZone: 'UTC',
            })
          : 'Completed',
        points: winner?.prize || t.prize_pool || 'Champion',
      }
    })

  const guildMemberCount = guildSummary.members.length
  const guildMaxMembers = 50
  const guildCapacityPercent = Math.min(100, Math.round((guildMemberCount / guildMaxMembers) * 100))

  const filteredTournaments = dbTournaments.filter((t) => {
    const title = (t.title || '').toLowerCase()
    const map = (t.map || '').toLowerCase()
    const mode = (t.game_mode || '').toUpperCase()
    const matchesSearch =
      !tournamentSearch ||
      title.includes(tournamentSearch.toLowerCase()) ||
      map.includes(tournamentSearch.toLowerCase())
    const matchesFormat =
      selectedFormat === 'ALL' ||
      mode.includes(selectedFormat)
    return matchesSearch && matchesFormat
  })

  return (
    <SitePage>
      {/* ============================================================
          TOP HOME BANNERS — CMS-managed 2:1 responsive carousel
          ============================================================ */}
      <HomeBannerCarousel />

      {/* ============================================================
          HERO SECTION — Esports Display Lockup, Borderless Showcase & Stats Bar
          ============================================================ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-paper via-[#FDF9F9] to-[#FAF3F4] pt-4 sm:pt-6">
        <div className="site-container relative z-10 pb-8 sm:pb-10">
          <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-[1fr_1.18fr] lg:gap-8 xl:gap-12">
            {/* Left column */}
            <div className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center gap-2.5">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                  <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                </span>
                <span className="text-[11px] font-extrabold uppercase italic tracking-[0.12em] text-ink">
                  Arena registrations
                </span>
                <span className="rounded-sm bg-brand-red px-2 py-0.5 text-[10px] font-extrabold uppercase italic tracking-[0.08em] text-paper">
                  Open
                </span>
              </div>

              <h1 className="select-none">
                <span className="flex items-center gap-3">
                  <span className="text-[52px] font-black italic leading-[0.9] tracking-[-0.04em] text-ink sm:text-[72px] lg:text-[82px] xl:text-[92px]">
                    ELITE
                  </span>
                  <svg viewBox="0 0 48 36" fill="none" className="h-9 w-12 text-brand-red sm:h-12 sm:w-16" aria-hidden="true">
                    <path
                      d="M6 26L2 10L15 18L24 4L33 18L46 10L42 26H6ZM6 31H42"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="square"
                    />
                  </svg>
                </span>
                <span className="font-kannada mt-1 block text-[46px] font-extrabold leading-[1.06] tracking-[-0.02em] text-brand-red sm:mt-2 sm:text-[64px] lg:text-[74px] xl:text-[84px]">
                  ಕನ್ನಡಿಗ
                </span>
              </h1>

              <p className="mt-4 max-w-[540px] text-[20px] font-extrabold italic leading-[1.2] tracking-[-0.02em] text-ink sm:mt-6 sm:text-[24px] lg:text-[27px]">
                Karnataka&apos;s Premier Free Fire{' '}
                <span className="text-brand-red">Tournament Hub.</span>
              </p>

              <p className="mt-3 max-w-[490px] text-sm leading-relaxed text-muted sm:text-base">
                Compete in verified cash tournaments, climb state leaderboards,
                and represent the Elite Army squad.
              </p>

              {/* Hero Actions */}
              <div className="mt-6 flex flex-col gap-3 sm:mt-7 sm:flex-row sm:items-center sm:gap-3.5">
                <Link
                  href="/tournaments"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-brand-red px-6 py-3 text-sm font-extrabold uppercase tracking-[0.05em] !text-paper shadow-[0_6px_20px_rgba(237,28,36,0.35)] transition-all duration-150 hover:bg-ink active:scale-[0.98]"
                >
                  <Trophy size={16} />
                  <span>Join Tournament</span>
                  <ArrowRight size={16} />
                </Link>
                <a
                  href="https://www.youtube.com/@elite-kannadiga"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-ink/25 bg-paper px-6 py-3 text-sm font-extrabold uppercase tracking-[0.05em] !text-ink shadow-sm transition-all duration-150 hover:border-ink hover:bg-ink hover:!text-paper active:scale-[0.98]"
                >
                  <Play size={15} className="text-brand-red" />
                  <span>Watch Live</span>
                </a>
              </div>
            </div>

            {/* Right column: Borderless shadow-blended carousel */}
            <HeroShowcase
              slides={heroSlides}
              intervalMs={heroIntervalMs}
              loading={!heroSlidesLoaded}
            />
          </div>

          {/* Bottom Dark Esports Stats Bar */}
          <div className="relative mt-8 overflow-hidden rounded-xl border border-brand-red/70 bg-gradient-to-r from-[#160709] via-[#0d0a0c] to-[#160709] shadow-[0_10px_30px_rgba(237,28,36,0.22)]">
            <div className="grid grid-cols-2 divide-x divide-y divide-paper/10 md:grid-cols-4 md:divide-y-0">
              {[
                { icon: Gamepad2, value: '50+', label: 'Tournaments' },
                { icon: Users, value: '10K+', label: 'Players' },
                { icon: Trophy, value: '₹10,000+', label: 'Prize Pool' },
                { icon: ShieldCheck, value: 'Verified', label: 'Guilds & Players' },
              ].map(({ icon: StatIcon, value, label }) => (
                <div
                  key={label}
                  className="flex items-center justify-center gap-3 px-4 py-3.5 sm:py-4"
                >
                  <StatIcon size={24} className="shrink-0 text-brand-red" aria-hidden="true" />
                  <div>
                    <p className="text-base font-black italic leading-none text-paper sm:text-lg">
                      {value}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-paper/70">
                      {label}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          QUICK ACCESS MOSAIC — 3-col bento with red/blush lead card
          ============================================================ */}
      <section className="section border-t-2 border-ink">
        <div className="site-container">
          <SectionHeader
            kicker="Quick access · ನೇರ ಆಯ್ಕೆಗಳು"
            accent="red"
            title={
              <>
                Arena <span className="text-brand-red">Sections</span>
              </>
            }
            description="Jump straight to tournaments, live standings, state rankings, or your player profile."
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {navCards.map((card) => {
              const isAction = Boolean(card.action)

              if (card.isLead) {
                return (
                  <Link
                    key={card.title}
                    href={card.href!}
                    className="group relative flex min-h-[363px] flex-col justify-between overflow-hidden border border-ink bg-[#FDF5F5] p-5 transition-colors duration-[180ms] sm:min-h-[388px] sm:p-6 md:min-h-0 md:p-8 lg:col-span-2 lg:row-span-2 lg:p-10"
                    data-reveal
                  >
                    {/* Top metadata strip: labels above character (z-30), rule line behind character (z-10) */}
                    <div className="relative flex items-center justify-between gap-3 pb-3.5 md:pb-4">
                      <span className="relative z-30 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-ink">
                        {renderArenaCardIcon(card.icon, card.isLive)}
                        <span>{card.tag}</span>
                      </span>
                      <span
                        className="relative z-30 h-5 w-px shrink-0 bg-[#DFD2D4] md:hidden"
                        aria-hidden="true"
                      />
                      <span className="font-kannada relative z-30 text-xs font-bold text-ink sm:text-sm">
                        {card.kannadaTitle}
                      </span>
                      <span
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-px bg-[#E5DADF]"
                        aria-hidden="true"
                      />
                    </div>

                    {/* Desktop transparent foreground character & lightning sits IN FRONT of the z-10 divider line */}
                    <img
                      src="/images/arena-tournaments-promo.png"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full object-cover object-right transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02] md:block"
                    />

                    {/* Mobile bottom-right foreground character positioned cleanly beside lower CTA */}
                    <img
                      src="/images/arena-tournaments-promo.png"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-4 bottom-0 z-20 h-[198px] w-auto max-w-none transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02] sm:h-[239px] md:hidden"
                    />

                    {/* Body copy & CTA */}
                    <div className="relative z-30 mt-4 flex flex-1 flex-col justify-between md:mt-8 md:max-w-[390px] lg:mt-10">
                      <div>
                        <h3 className="text-[38px] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink sm:text-[46px] lg:text-[54px]">
                          {card.title}
                        </h3>
                        <span
                          className="mt-2.5 block h-[3.5px] w-14 bg-brand-red md:mt-3 md:hidden"
                          aria-hidden="true"
                        />
                        <p className="mt-3.5 max-w-[225px] text-[14.5px] leading-[1.52] text-muted sm:max-w-[290px] sm:text-[15.5px] md:mt-4 md:max-w-none md:text-[16px]">
                          {card.description}
                        </p>
                      </div>

                      <div className="mt-auto pb-1.5 pt-5 md:mt-8 md:border-t md:border-[#E5DADF] md:pb-0 md:pt-5 lg:mt-10">
                        <span className="inline-flex items-center gap-2 border border-ink bg-ink px-3.5 py-2.5 text-[12.5px] font-bold text-paper transition-colors duration-[180ms] group-hover:border-brand-red group-hover:bg-brand-red sm:gap-3 sm:px-6 sm:py-3 sm:text-base">
                          <span>{card.actionText}</span>
                          <ArrowRight size={15} />
                        </span>
                      </div>
                    </div>
                  </Link>
                )
              }

              const tileBody = (
                <>
                  {/* Mobile-only redesigned editorial showcase card (0px sharp geometry) */}
                  <div className="relative flex min-h-[292px] flex-col justify-between overflow-hidden border border-ink bg-[#FDF5F5] p-4 transition-colors duration-[180ms] sm:min-h-[315px] sm:p-5 md:hidden">
                    <div className="relative flex items-center justify-between gap-3 pb-3">
                      <span className="relative z-30 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-ink">
                        {card.isLive ? (
                          <Radio size={15} className="shrink-0 text-brand-red" aria-hidden="true" />
                        ) : (
                          renderArenaCardIcon(card.icon, card.isLive)
                        )}
                        <span>{card.tag}</span>
                      </span>
                      <span
                        className="relative z-30 h-4 w-px shrink-0 bg-[#DFD2D4]"
                        aria-hidden="true"
                      />
                      <span className="font-kannada relative z-30 text-xs font-bold text-ink sm:text-sm">
                        {card.kannadaTitle}
                      </span>
                      <span
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-px bg-[#E5DADF]"
                        aria-hidden="true"
                      />
                    </div>

                    {card.mobileImage && (
                      <img
                        src={card.mobileImage}
                        alt=""
                        aria-hidden="true"
                        className={`pointer-events-none absolute z-20 w-auto max-w-none transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02] ${
                          card.mobileImgClass || 'bottom-0 right-0 h-[176px]'
                        }`}
                      />
                    )}

                    <div className="relative z-30 mt-3 flex flex-1 flex-col justify-between">
                      <div>
                        <h3 className="text-[30px] font-extrabold leading-[1.0] tracking-[-0.03em] text-ink sm:text-[34px]">
                          {card.title}
                        </h3>
                        <span
                          className="mt-2 block h-[3.5px] w-14 bg-brand-red"
                          aria-hidden="true"
                        />
                        <p className="mt-2.5 max-w-[172px] text-[13.5px] leading-[1.45] text-muted sm:max-w-[250px] sm:text-[14.5px]">
                          {card.description}
                        </p>
                      </div>

                      <div className="mt-auto pb-1 pt-4">
                        <span className="inline-flex items-center gap-2 border border-ink bg-ink px-3.5 py-2 text-[12.5px] font-bold text-paper transition-colors duration-[180ms] group-hover:border-brand-red group-hover:bg-brand-red sm:px-5 sm:py-2.5 sm:text-sm">
                          <span>{card.actionText}</span>
                          <ArrowRight size={15} />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Desktop/Tablet card (md+) — Cream, Red & Black editorial tile */}
                  <div className="relative hidden h-full flex-col justify-between overflow-hidden border border-ink bg-[#FDF5F5] p-5 transition-colors duration-[180ms] group-hover:bg-[#FAF0EE] sm:p-6 md:flex">
                    <ArenaWatermark kind={card.watermark} />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-3 border-b border-[#E5DADF] pb-3">
                        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                          {renderArenaCardIcon(card.icon, card.isLive)}
                          <span>{card.tag}</span>
                        </span>
                        <span className="font-kannada text-xs font-bold text-ink/75">
                          {card.kannadaTitle}
                        </span>
                      </div>

                      <h3 className="mt-3.5 text-[24px] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[26px]">
                        {card.title}
                      </h3>
                      <span
                        className="mt-2 block h-[3px] w-10 bg-brand-red"
                        aria-hidden="true"
                      />

                      <p
                        className={`mt-2.5 text-[13.5px] leading-[1.5] text-muted sm:text-[14px] ${
                          card.watermark ? 'max-w-[82%]' : ''
                        }`}
                      >
                        {card.description}
                      </p>
                    </div>

                    <div className="relative z-10 mt-5 flex items-center justify-between border-t border-[#E5DADF] pt-3.5">
                      <span className="inline-flex items-center gap-2 border border-ink bg-ink px-3.5 py-1.5 text-xs font-bold text-paper transition-colors duration-[180ms] group-hover:border-brand-red group-hover:bg-brand-red">
                        <span>{card.actionText}</span>
                        <ArrowRight
                          size={14}
                          className="transition-transform duration-[180ms] group-hover:translate-x-0.5"
                        />
                      </span>
                    </div>
                  </div>
                </>
              )

              if (isAction) {
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => handleNavCardClick(card)}
                    className="group block w-full text-left"
                    data-reveal
                  >
                    {tileBody}
                  </button>
                )
              }

              if (card.external) {
                return (
                  <a
                    key={card.title}
                    href={card.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block"
                    data-reveal
                  >
                    {tileBody}
                  </a>
                )
              }

              return (
                <Link key={card.title} href={card.href!} className="group block" data-reveal>
                  {tileBody}
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          LIVE BROADCAST — Premium Esports Broadcast Console & Telemetry
          ============================================================ */}
      <section className="relative overflow-hidden border-t-2 border-ink bg-gradient-to-b from-paper via-[#FDF9F9] to-paper py-10 sm:py-14 lg:py-16">
        {/* Sophisticated Diagonal Red & Ink Backdrop Composition */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <svg
            viewBox="0 0 1440 760"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="arenaDiagRed" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ed1c24" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ed1c24" stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id="arenaDiagDark" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#000000" stopOpacity="0.04" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <polygon points="880,0 1440,0 1440,360 1050,360" fill="url(#arenaDiagRed)" />
            <polygon points="1080,0 1440,0 1440,220 1200,220" fill="#ed1c24" fillOpacity="0.10" />
            <polygon points="945,0 965,0 1135,360 1115,360" fill="#ed1c24" fillOpacity="0.22" />
            <polygon points="0,560 420,760 0,760" fill="url(#arenaDiagDark)" />
          </svg>

          {/* Integrated Elite Army Masked Character in open space left of CTA */}
          <div className="absolute right-[28%] top-0 hidden h-[200px] w-[260px] overflow-hidden lg:block xl:right-[31%]">
            <img
              src="/images/arena-tournaments-promo.png"
              alt=""
              className="h-full w-full object-contain object-bottom drop-shadow-[0_10px_24px_rgba(0,0,0,0.16)]"
            />
          </div>
        </div>

        <div className="site-container relative z-10">
          {/* Header Row */}
          <div className="mb-6 flex flex-col justify-between gap-4 sm:mb-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-red opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-red" />
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink">
                  Live broadcast
                </span>
                <span className="h-[1.5px] w-14 bg-brand-red/50" aria-hidden="true" />
              </div>

              <h2 className="mt-2 text-[32px] font-extrabold uppercase italic leading-[1.0] tracking-[-0.03em] text-ink sm:text-[42px] lg:text-[46px]">
                Featured <span className="text-brand-red">Arena Match</span>
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
                Follow live custom rooms, squad tournaments, and verified league standings.
              </p>
              <span className="mt-2.5 block h-[3px] w-12 bg-brand-red" aria-hidden="true" />
            </div>

            <Link
              href="/live"
              className="relative z-20 inline-flex min-h-[42px] w-fit shrink-0 items-center justify-center gap-2 rounded-lg border border-brand-red bg-brand-red px-5 py-2 text-xs font-extrabold uppercase tracking-[0.06em] !text-paper shadow-[0_6px_18px_rgba(237,28,36,0.32)] transition-all duration-150 hover:bg-ink hover:border-ink active:scale-[0.98] sm:text-sm"
            >
              <span>Open Live Arena</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          {/* Balanced 65% / 35% Two-Column Broadcast Layout */}
          <div className="grid items-stretch gap-5 lg:grid-cols-[1.85fr_1fr] lg:gap-6">
            {/* LEFT (65%): Dark Charcoal Broadcast Player Centerpiece */}
            <div
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-brand-red/80 bg-[#0c0c10] shadow-[0_12px_36px_rgba(237,28,36,0.16)]"
              data-reveal
            >
              {/* Compact Black Branding Top Bar */}
              <div className="flex items-center justify-between border-b border-brand-red/40 bg-[#070709] px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-2">
                  <svg viewBox="0 0 28 24" fill="none" className="h-4 w-5 text-brand-red" aria-hidden="true">
                    <path
                      d="M3 18L1 6L9 12L14 3L19 12L27 6L25 18H3ZM3 21H25"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="square"
                    />
                  </svg>
                  <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-paper sm:text-[13px]">
                    ELITE <span className="text-brand-red">ARMY</span>
                  </span>
                </div>

                <span className="text-xs font-black italic uppercase tracking-[0.08em] text-paper sm:text-[13px]">
                  FREE <span className="text-brand-red">FIRE</span>
                </span>
              </div>

              {/* 16:9 Dynamic Gameplay Slider (Auto-slides every 2s) */}
              <div className="group/slider relative aspect-video w-full overflow-hidden bg-[#08080a]">
                {activeArenaSlidesList.map((slide, idx) => (
                  <img
                    key={slide.id}
                    src={slide.image_url}
                    alt={slide.caption || `Free Fire live arena broadcast slide ${idx + 1}`}
                    className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                      idx === activeArenaSlideIndex % activeArenaSlidesList.length
                        ? 'z-10 opacity-100'
                        : 'z-0 opacity-0'
                    }`}
                  />
                ))}

                {/* Official Cast & Live Viewer Overlays */}
                <span className="badge-brand absolute left-3 top-3 z-20 rounded-md sm:left-4 sm:top-4">
                  <span className="live-dot" aria-hidden="true" />
                  Official cast
                </span>
                <span className="badge-ink absolute right-3 top-3 z-20 rounded-md border border-paper/15 bg-ink/85 backdrop-blur-sm sm:right-4 sm:top-4">
                  1,420 watching
                </span>

                {/* Prev/Next Controls on Hover */}
                {activeArenaSlidesList.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveArenaSlideIndex(
                          (prev) => (prev - 1 + activeArenaSlidesList.length) % activeArenaSlidesList.length
                        )
                      }
                      className="absolute left-3 top-1/2 z-20 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md border border-paper/20 bg-ink/80 text-paper opacity-0 transition-all hover:border-brand-red hover:bg-brand-red group-hover/slider:opacity-100"
                      aria-label="Previous slide"
                    >
                      <ArrowLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveArenaSlideIndex((prev) => (prev + 1) % activeArenaSlidesList.length)
                      }
                      className="absolute right-3 top-1/2 z-20 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md border border-paper/20 bg-ink/80 text-paper opacity-0 transition-all hover:border-brand-red hover:bg-brand-red group-hover/slider:opacity-100"
                      aria-label="Next slide"
                    >
                      <ArrowRight size={15} />
                    </button>

                    {/* Bottom Slide Indicator Dots */}
                    <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-md bg-ink/75 px-2.5 py-1 backdrop-blur-sm">
                      {activeArenaSlidesList.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setActiveArenaSlideIndex(idx)}
                          className={`h-1.5 rounded-sm transition-all ${
                            idx === activeArenaSlideIndex % activeArenaSlidesList.length
                              ? 'w-5 bg-brand-red'
                              : 'w-1.5 bg-paper/50 hover:bg-paper'
                          }`}
                          aria-label={`Show slide ${idx + 1}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Integrated Match Information Footer */}
              <div className="flex flex-col justify-between gap-3 border-t border-brand-red/35 bg-gradient-to-r from-[#140709] via-[#0d0d11] to-[#140709] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-brand-red/50 bg-brand-red/15 text-brand-red">
                    <Swords size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-brand-red">
                      Custom Room · Finals
                    </p>
                    <h3 className="truncate text-[17px] font-extrabold leading-tight !text-paper sm:text-[19px]">
                      Elite Guild War — Grand Finale
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-paper/70">
                      Bermuda · Squad Battle Royale · Official Casters
                    </p>
                  </div>
                </div>

                <a
                  href="https://www.youtube.com/@elite-kannadiga"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-xs font-extrabold uppercase tracking-[0.06em] !text-paper shadow-[0_4px_14px_rgba(237,28,36,0.38)] transition-all duration-150 hover:bg-paper hover:!text-ink active:scale-[0.98] sm:px-5 sm:text-sm"
                >
                  <Play size={14} fill="currentColor" />
                  <span>Watch Stream</span>
                </a>
              </div>
            </div>

            {/* RIGHT (35%): Compact Live Match Feed + Match Telemetry */}
            <div className="flex flex-col justify-between gap-4" data-reveal>
              {/* Red/Black Live Match Feed Panel */}
              <div className="relative overflow-hidden rounded-xl border border-brand-red/90 bg-gradient-to-br from-brand-red via-[#b81018] to-[#1a0407] p-4 text-paper shadow-[0_10px_24px_rgba(237,28,36,0.24)] sm:p-5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 64 56"
                  fill="none"
                  className="pointer-events-none absolute -bottom-2 right-2 h-16 w-20 text-paper/15"
                >
                  <path
                    d="M8 42L4 14L20 26L32 8L44 26L60 14L56 42H8ZM8 48H56"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="square"
                  />
                </svg>

                <p className="relative z-10 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-paper/90 lg:text-xs">
                  <Radio size={13} className="animate-pulse lg:h-4 lg:w-4" aria-hidden="true" />
                  <span>Live match feed</span>
                </p>
                <p className="relative z-10 mt-2 text-[18px] font-extrabold leading-[1.24] tracking-[-0.02em] text-paper sm:text-[20px] lg:mt-2.5 lg:text-[23px] lg:leading-[1.26]">
                  Live points, rounds-lost tie-breakers, and room intel updated every match.
                </p>
              </div>

              {/* Esports-Styled Match Telemetry Card */}
              <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border-2 border-brand-red/85 bg-paper shadow-[0_8px_24px_rgba(237,28,36,0.12)]">
                {/* Top Header Strip */}
                <div className="flex items-center justify-between gap-2 border-b border-[#E5DADF] px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <BarChart2 size={15} className="text-brand-red" aria-hidden="true" />
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink lg:text-xs">
                      Match telemetry
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-brand-red">
                    <span className="h-2 w-2 rounded-full bg-brand-red animate-pulse" aria-hidden="true" />
                    LIVE INTEL
                  </span>
                </div>

                {/* 2x2 Divided Telemetry Grid */}
                <dl className="grid grid-cols-2 divide-x divide-y divide-[#E5DADF] border-b border-[#E5DADF] bg-paper">
                  <div className="px-4 py-3.5 sm:px-5 lg:py-4">
                    <dt className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-muted lg:text-[11px]">
                      <Tv size={13} className="shrink-0 text-brand-red" aria-hidden="true" />
                      <span>Channel</span>
                    </dt>
                    <dd className="mt-1 truncate text-sm font-extrabold text-ink sm:text-[15px] lg:text-[16px]">
                      ELITE ಕನ್ನಡಿಗ
                    </dd>
                  </div>

                  <div className="!border-t-0 px-4 py-3.5 sm:px-5 lg:py-4">
                    <dt className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-muted lg:text-[11px]">
                      <Gamepad2 size={13} className="shrink-0 text-brand-red" aria-hidden="true" />
                      <span>Game Mode</span>
                    </dt>
                    <dd className="mt-1 truncate text-sm font-extrabold text-ink sm:text-[15px] lg:text-[16px]">
                      Free Fire CS
                    </dd>
                  </div>

                  <div className="px-4 py-3.5 sm:px-5 lg:py-4">
                    <dt className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-muted lg:text-[11px]">
                      <Trophy size={13} className="shrink-0 text-brand-red" aria-hidden="true" />
                      <span>Format</span>
                    </dt>
                    <dd className="mt-1 truncate text-sm font-extrabold text-ink sm:text-[15px] lg:text-[16px]">
                      Custom Room · 4v4
                    </dd>
                  </div>

                  <div className="px-4 py-3.5 sm:px-5 lg:py-4">
                    <dt className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-muted lg:text-[11px]">
                      <Server size={13} className="shrink-0 text-brand-red" aria-hidden="true" />
                      <span>Server</span>
                    </dt>
                    <dd className="mt-1 truncate text-sm font-extrabold text-ink sm:text-[15px] lg:text-[16px]">
                      India / Karnataka
                    </dd>
                  </div>
                </dl>

                {/* Lower Esports Facet, Prize Showcase & CTA Zone */}
                <div className="relative flex flex-1 flex-col justify-between gap-4 overflow-hidden bg-gradient-to-b from-paper via-[#FDF8F8] to-[#FAF2F2] px-4 py-5 sm:px-5">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 400 180"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <polygon points="0,0 120,0 55,180 0,180" fill="#000000" fillOpacity="0.022" />
                    <polygon points="290,180 400,70 400,180" fill="#000000" fillOpacity="0.028" />
                    <polygon points="0,52 10,42 10,64 0,74" fill="#ed1c24" fillOpacity="0.88" />
                    <polygon points="358,180 400,142 400,156 374,180" fill="#ed1c24" fillOpacity="0.85" />
                    <polygon points="384,180 400,164 400,180" fill="#000000" fillOpacity="0.85" />
                  </svg>

                  <svg
                    aria-hidden="true"
                    viewBox="0 0 64 56"
                    fill="none"
                    className="pointer-events-none absolute right-4 top-3 h-14 w-16 -rotate-12 text-ink/[0.055]"
                  >
                    <path
                      d="M8 42L4 14L20 26L32 8L44 26L60 14L56 42H8ZM8 48H56"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="square"
                    />
                  </svg>

                  <div className="relative z-10 my-auto text-center">
                    <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">
                      <Trophy size={13} className="text-brand-red" aria-hidden="true" />
                      <span>Grand Finale Prize Pool</span>
                    </p>

                    <div className="mt-1.5 flex items-center justify-center gap-3">
                      <span className="flex gap-1" aria-hidden="true">
                        <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                        <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                      </span>
                      <p className="text-[24px] font-extrabold uppercase leading-none tracking-[-0.02em] text-brand-red sm:text-[26px]">
                        ₹10,000 Pool
                      </p>
                      <span className="flex gap-1" aria-hidden="true">
                        <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                        <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                      </span>
                    </div>
                  </div>

                  <Link
                    href="/live"
                    className="relative z-10 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-brand-red/80 bg-ink px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] !text-paper shadow-[0_4px_16px_rgba(237,28,36,0.28)] transition-all duration-150 hover:bg-brand-red active:scale-[0.98] sm:text-sm"
                  >
                    <span>Enter Live Arena</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          UPCOMING TOURNAMENTS — Cream, Red & Black editorial grid
          ============================================================ */}
      <section className="section border-t-2 border-ink bg-[#FAF6F2]">
        <div className="site-container">
          <SectionHeader
            kicker="Cash tournaments"
            accent="red"
            title={
              <>
                Upcoming <span className="text-brand-red">battles</span>
              </>
            }
            description="Compete with Karnataka's best squads. Verified brackets and published results."
            action={
              <Link href="/tournaments" className="btn-secondary">
                <span>View all tournaments</span>
                <ArrowRight size={16} />
              </Link>
            }
          />

          {/* Search & Square Filter Chips */}
          <div className="mb-8 flex flex-col gap-4 border border-ink bg-paper p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="text"
                placeholder="Search tournament or map (Bermuda, Purgatory)..."
                value={tournamentSearch}
                onChange={(e) => setTournamentSearch(e.target.value)}
                className="field pl-10"
                aria-label="Search upcoming tournaments"
              />
              {tournamentSearch && (
                <button
                  type="button"
                  onClick={() => setTournamentSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-bold text-ink hover:text-brand-red"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'CLASH SQUAD', 'BATTLE ROYALE'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSelectedFormat(mode)}
                  className={`chip ${selectedFormat === mode ? 'chip-active' : ''}`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {filteredTournaments.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-6 border border-ink border-l-4 border-l-brand-red bg-paper p-8 sm:flex-row sm:items-center sm:p-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-brand-red">
                  Schedule update
                </p>
                <p className="mt-2 text-[22px] font-extrabold text-ink">
                  No tournaments scheduled yet
                </p>
                <p className="mt-1.5 text-base text-muted">
                  Check back soon or explore completed events and past champions on the tournaments page.
                </p>
              </div>
              <Link href="/tournaments" className="btn-primary shrink-0">
                <span>Browse tournaments</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {filteredTournaments.map((tournament) => (
                <TournamentCard
                  key={tournament.id}
                  tournament={tournament}
                  isRegistered={false}
                  isAdmin={false}
                  onOpenRules={() => router.push('/tournaments')}
                  onOpenResults={() => router.push('/tournaments')}
                  onOpenMyTeam={() => router.push('/tournaments')}
                  onRegister={() => router.push('/tournaments')}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================
          TOP COMPETITORS — State Hall of Fame Podium & Leaderboard
          ============================================================ */}
      <section className="relative overflow-hidden border-t-2 border-ink bg-gradient-to-b from-paper via-[#FDF8F8] to-[#FAF1F1] py-8 sm:py-10 lg:py-12">
        {/* Diagonal Red & Charcoal Esports Backdrop + Integrated Character */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <svg viewBox="0 0 1440 760" preserveAspectRatio="none" className="h-full w-full">
            <defs>
              <linearGradient id="hofSashRed" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ed1c24" stopOpacity="0.92" />
                <stop offset="65%" stopColor="#b80d14" stopOpacity="0.80" />
                <stop offset="100%" stopColor="#ed1c24" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="hofSashSoft" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ed1c24" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ed1c24" stopOpacity="0.02" />
              </linearGradient>
              <radialGradient id="hofPodiumGlow" cx="28%" cy="85%" r="36%">
                <stop offset="0%" stopColor="#ed1c24" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#ed1c24" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Soft secondary diagonal */}
            <polygon points="820,0 1440,0 1440,286 995,286" fill="url(#hofSashSoft)" />
            {/* Bold crimson diagonal sash behind character */}
            <polygon points="945,0 1245,0 1055,282 795,282" fill="url(#hofSashRed)" />
            <polygon points="910,0 930,0 780,282 760,282" fill="#ed1c24" fillOpacity="0.22" />
            {/* Subtle podium floor glow */}
            <rect width="1440" height="760" fill="url(#hofPodiumGlow)" />
          </svg>

          {/* Subtle crown watermark inside crimson sash */}
          <svg
            viewBox="0 0 64 56"
            fill="none"
            className="absolute right-[10%] top-8 hidden h-24 w-28 text-paper/15 lg:block"
          >
            <path
              d="M8 42L4 14L20 26L32 8L44 26L60 14L56 42H8ZM8 48H56"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="square"
            />
          </svg>

          {/* Large Integrated Elite Army Masked Character touching near top of Leaderboard Card */}
          <div className="absolute right-[13%] top-6 hidden h-[265px] w-[315px] overflow-hidden lg:block xl:right-[16%]">
            <img
              src="/images/arena-tournaments-promo.png"
              alt=""
              className="h-full w-full object-contain object-top drop-shadow-[0_14px_28px_rgba(0,0,0,0.22)]"
            />
          </div>
        </div>

        <div className="site-container relative z-10">
          {sortedTopPlayers.length === 0 ? (
            <>
              <div className="mb-8 max-w-2xl">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 bg-brand-red" aria-hidden="true" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink">
                    State hall of fame
                  </span>
                  <span className="h-[1.5px] w-16 bg-brand-red/40" aria-hidden="true" />
                </div>
                <h2 className="mt-2.5 text-[42px] font-extrabold uppercase italic leading-[0.94] tracking-[-0.03em] text-ink sm:text-[54px] lg:text-[62px] xl:text-[68px]">
                  Top Ranked
                  <br />
                  <span className="text-brand-red">Competitors</span>
                </h2>
                <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">
                  Current top fraggers, login streak leaders, and level rankings across Karnataka.
                </p>
                <span className="mt-2.5 block h-[3px] w-12 bg-brand-red" aria-hidden="true" />
              </div>

              <div className="rounded-2xl border border-ink/20 bg-paper px-6 py-14 text-center shadow-sm">
                <Trophy size={28} className="mx-auto text-brand-red" />
                <p className="mt-3 text-base font-extrabold uppercase text-ink">No ranked players yet</p>
                <p className="mt-1 text-sm text-muted">
                  Register and compete in tournaments to climb the state leaderboard.
                </p>
              </div>
            </>
          ) : (
            <div className="grid items-end gap-8 lg:grid-cols-[1.06fr_1.14fr] lg:gap-8">
              {/* LEFT COLUMN: Header + Tall Top 3 Champions Podium */}
              <div className="flex flex-col justify-between" data-reveal>
                <div className="mb-5 sm:mb-6">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 bg-brand-red" aria-hidden="true" />
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink">
                      State hall of fame
                    </span>
                    <span className="h-[1.5px] w-16 bg-brand-red/40" aria-hidden="true" />
                  </div>

                  <h2 className="mt-2.5 text-[42px] font-extrabold uppercase italic leading-[0.94] tracking-[-0.03em] text-ink sm:text-[54px] lg:text-[62px] xl:text-[68px]">
                    Top Ranked
                    <br />
                    <span className="text-brand-red">Competitors</span>
                  </h2>

                  <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">
                    Current top fraggers, login streak leaders, and level rankings across Karnataka.
                  </p>
                  <span className="mt-2.5 block h-[3px] w-12 bg-brand-red" aria-hidden="true" />
                </div>

                {/* Tall Top 3 Champions Podium (2nd | 1st | 3rd) */}
                <div className="grid grid-cols-3 items-end gap-2.5 pt-6 sm:gap-4 sm:pt-8">
                  {[
                    { idx: 1, place: 2 },
                    { idx: 0, place: 1 },
                    { idx: 2, place: 3 },
                  ].map(({ idx, place }) => {
                    const p = sortedTopPlayers[idx]
                    if (!p) {
                      return <div key={place} className="hidden sm:block" />
                    }

                    const isFirst = place === 1
                    const isSecond = place === 2

                    const cardTheme = isFirst
                      ? 'min-h-[270px] sm:min-h-[325px] lg:min-h-[340px] border-2 border-[#F5B82E] bg-gradient-to-b from-[#4a2c08] via-[#221205] to-[#0e0803] shadow-[0_18px_44px_rgba(245,184,46,0.30)] pb-4 pt-7 sm:pb-5 sm:pt-8'
                      : isSecond
                        ? 'min-h-[235px] sm:min-h-[275px] lg:min-h-[285px] border-2 border-[#C4C9D2] bg-gradient-to-b from-[#2b2f38] via-[#17191f] to-[#0c0d10] shadow-[0_12px_30px_rgba(0,0,0,0.22)] pb-3.5 pt-6 sm:pb-4 sm:pt-7'
                        : 'min-h-[225px] sm:min-h-[260px] lg:min-h-[272px] border-2 border-[#CD7F32] bg-gradient-to-b from-[#3a1d11] via-[#1e0f09] to-[#0e0704] shadow-[0_12px_30px_rgba(205,127,50,0.22)] pb-3.5 pt-6 sm:pb-4 sm:pt-7'

                    const badgeBg = isFirst
                      ? 'bg-gradient-to-b from-[#FFE07D] to-[#D9910D] text-[#1a0f00] border-[#FFF2B2]'
                      : isSecond
                        ? 'bg-gradient-to-b from-[#F1F5F9] to-[#94A3B8] text-[#0f172a] border-[#FFFFFF]'
                        : 'bg-gradient-to-b from-[#F3B079] to-[#9C5221] text-[#1c0c04] border-[#FFD3AC]'

                    const crownColor = isFirst
                      ? 'text-[#F5C542]'
                      : isSecond
                        ? 'text-[#D6DCE5]'
                        : 'text-[#D98A4E]'

                    const tierTextColor = isFirst
                      ? 'text-[#F5C542]'
                      : isSecond
                        ? 'text-[#CBD5E1]'
                        : 'text-[#E39A64]'

                    const scorePillClass = isFirst
                      ? 'bg-gradient-to-r from-[#FFF0C2] via-[#FFFFFF] to-[#FFF0C2] text-brand-red border-[#F5B82E]'
                      : isSecond
                        ? 'bg-paper text-ink border-[#CBD5E1]'
                        : 'bg-gradient-to-r from-[#FFF5EC] to-[#FFFFFF] text-[#9C4A1A] border-[#CD7F32]'

                    return (
                      <div
                        key={`${place}-${p.ign}`}
                        className={`group relative flex flex-col items-center justify-between rounded-2xl px-2 text-center transition-transform duration-200 hover:-translate-y-1 sm:px-3.5 ${cardTheme}`}
                      >
                        {/* Top Metallic Crown */}
                        <div
                          className={`absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-ink/95 p-1.5 shadow-lg ring-1 ring-paper/20 sm:-top-5 sm:p-2 ${crownColor}`}
                          aria-hidden="true"
                        >
                          <Crown size={isFirst ? 22 : 17} fill="currentColor" />
                        </div>

                        {/* Upper Framed Portrait with Laurel Wreaths */}
                        <div className="relative flex w-full flex-1 items-center justify-center">
                          {/* Left Laurel Accent */}
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 64"
                            fill="none"
                            className={`hidden h-20 w-5 opacity-60 sm:block ${crownColor}`}
                          >
                            <path
                              d="M18 56C10 46 8 32 14 10M14 48C8 44 6 38 6 32M12 36C6 32 5 26 6 20M13 24C8 20 8 15 10 10"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                          </svg>

                          <div className="relative flex flex-col items-center">
                            <div
                              className={`overflow-hidden rounded-xl border-2 shadow-lg ${
                                isFirst
                                  ? 'h-20 w-20 border-[#FFE07D] sm:h-28 sm:w-28 lg:h-32 lg:w-32'
                                  : 'h-16 w-16 border-[#E2E8F0]/70 sm:h-22 sm:w-22 lg:h-24 lg:w-24'
                              }`}
                            >
                              {p.avatar_url && !p.avatar_url.includes('/logo.png') ? (
                                <img
                                  src={p.avatar_url}
                                  alt={p.ign}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="grid h-full w-full place-items-center bg-gradient-to-br from-brand-red/30 via-ink to-ink text-lg font-black uppercase text-paper sm:text-2xl">
                                  {p.ign.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>

                            {/* Shield Rank Number */}
                            <span
                              className={`-mt-3.5 grid h-7 w-7 place-items-center rounded-md border text-xs font-black shadow-md sm:h-8 sm:w-8 sm:text-sm ${badgeBg}`}
                            >
                              {place}
                            </span>
                          </div>

                          {/* Right Laurel Accent */}
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 64"
                            fill="none"
                            className={`hidden h-20 w-5 -scale-x-100 opacity-60 sm:block ${crownColor}`}
                          >
                            <path
                              d="M18 56C10 46 8 32 14 10M14 48C8 44 6 38 6 32M12 36C6 32 5 26 6 20M13 24C8 20 8 15 10 10"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>

                        {/* Player Name, Tier & Score Pill */}
                        <div className="mt-2 w-full min-w-0">
                          <p className="truncate text-xs font-extrabold text-paper sm:text-base lg:text-[17px]">
                            {p.ign}
                          </p>
                          <p
                            className={`mt-0.5 truncate text-[9px] font-extrabold uppercase tracking-[0.08em] sm:text-[10.5px] ${tierTextColor}`}
                          >
                            {p.kd}
                          </p>

                          <div
                            className={`mt-2.5 w-full rounded-lg border px-1.5 py-1.5 shadow-inner sm:mt-3 sm:px-2.5 sm:py-2 ${scorePillClass}`}
                          >
                            <span className="text-sm font-black tabular-nums sm:text-lg lg:text-[20px]">
                              {p.score}
                            </span>
                            <span className="ml-1 text-[9px] font-extrabold uppercase tracking-[0.06em] sm:text-[10.5px]">
                              {p.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* RIGHT COLUMN: Segmented Tabs + Elongated Leaderboard Card with Integrated CTA */}
              <div className="flex h-full flex-col justify-end lg:pt-24" data-reveal>
                {/* Segmented Filter Tabs (left-aligned to stay clear of character) */}
                <div className="mb-3 flex justify-start">
                  <div className="inline-flex rounded-xl border border-ink/20 bg-paper p-1 shadow-sm">
                    {([
                      { key: 'XP', icon: Layers },
                      { key: 'STREAK', icon: Flame },
                      { key: 'LEVEL', icon: BarChart2 },
                    ] as const).map(({ key, icon: TabIcon }) => {
                      const active = activeLeaderboardTab === key
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveLeaderboardTab(key)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-[0.08em] transition-all duration-150 sm:px-4 ${
                            active
                              ? 'bg-brand-red text-paper shadow-sm'
                              : 'bg-paper text-ink hover:bg-[#FDF5F5]'
                          }`}
                        >
                          <TabIcon size={13} aria-hidden="true" />
                          <span>{key}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Compact 4-Row Leaderboard Card with Integrated Bottom CTA */}
                <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-ink/15 bg-paper shadow-[0_10px_30px_rgba(0,0,0,0.08)]">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#E5DADF] bg-[#FAF6F2] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink sm:px-5">
                      <span className="inline-flex items-center gap-2">
                        <Crown size={14} className="text-brand-red" aria-hidden="true" />
                        <span>Rank &amp; Competitor</span>
                      </span>
                      <span>{activeLeaderboardTab} Score</span>
                    </div>

                    <div className="divide-y divide-[#EFE8EA] p-2">
                      {sortedTopPlayers.slice(0, 4).map((player) => {
                        const isFirst = player.rank === 1
                        return (
                          <div
                            key={`${player.rank}-${player.ign}`}
                            className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors sm:px-4 sm:py-3 ${
                              isFirst
                                ? 'border border-brand-red/60 bg-[#FDF2F2] shadow-[0_2px_10px_rgba(237,28,36,0.08)]'
                                : 'border border-transparent bg-paper hover:bg-[#FAF6F2]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
                              <span
                                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-black tabular-nums ${
                                  isFirst
                                    ? 'bg-brand-red text-paper shadow-sm'
                                    : 'border border-ink/20 bg-[#FAF6F2] text-ink'
                                }`}
                              >
                                {String(player.rank).padStart(2, '0')}
                              </span>

                              <UserAvatar
                                src={player.avatar_url}
                                name={player.ign}
                                size="sm"
                                className="rounded-lg border border-ink/15"
                              />

                              <div className="min-w-0">
                                <p className="truncate text-sm font-extrabold text-ink sm:text-[15px]">
                                  {player.ign}
                                </p>
                                <p className="mt-0.5 inline-flex items-center gap-1 truncate text-[10px] font-bold uppercase tracking-[0.06em] text-muted">
                                  {player.rank === 1 ? (
                                    <Crown size={11} className="shrink-0 text-[#D9910D]" aria-hidden="true" />
                                  ) : player.rank === 2 ? (
                                    <Shield size={11} className="shrink-0 text-[#64748B]" aria-hidden="true" />
                                  ) : player.rank === 3 ? (
                                    <Medal size={11} className="shrink-0 text-[#B45309]" aria-hidden="true" />
                                  ) : (
                                    <Award size={11} className="shrink-0 text-brand-red/75" aria-hidden="true" />
                                  )}
                                  <span>Tier: {player.kd}</span>
                                </p>
                              </div>
                            </div>

                            <div
                              className={`shrink-0 rounded-lg border px-3 py-1.5 text-right ${
                                isFirst
                                  ? 'border-brand-red/30 bg-paper'
                                  : 'border-[#E5DADF] bg-[#FAF6F2]'
                              }`}
                            >
                              <span
                                className={`text-sm font-black tabular-nums sm:text-base ${
                                  isFirst ? 'text-brand-red' : 'text-ink'
                                }`}
                              >
                                {player.score}
                              </span>
                              <span className="ml-1 text-[10px] font-extrabold uppercase tracking-[0.06em] text-muted">
                                {player.label}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Integrated Full Leaderboard Footer inside Card */}
                  <div className="flex items-center justify-between gap-3 border-t border-[#E5DADF] bg-[#FAF6F2] px-4 py-3.5 sm:px-5">
                    <div className="hidden items-center gap-2 sm:flex">
                      <span className="flex gap-1" aria-hidden="true">
                        <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                        <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                      </span>
                      <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
                        Karnataka State Rankings
                      </span>
                    </div>

                    <Link
                      href="/leaderboard"
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-brand-red/80 bg-ink px-5 py-2 text-xs font-extrabold uppercase tracking-[0.08em] !text-paper shadow-[0_6px_20px_rgba(237,28,36,0.28)] transition-all duration-150 hover:bg-brand-red active:scale-[0.98] sm:w-auto sm:text-sm"
                    >
                      <Trophy size={15} />
                      <span>View Full Leaderboard</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ============================================================
          FEATURED GUILD & RECENT CHAMPIONS — Esports Unit & Hall of Glory
          ============================================================ */}
      <section className="relative overflow-hidden border-t-2 border-ink bg-gradient-to-b from-[#FAF6F2] via-[#FDF9F9] to-paper py-10 sm:py-14 lg:py-16">
        <div className="site-container relative z-10">
          {/* Header with Right-Aligned Character & Flag flush to cards top & right */}
          <div className="relative mb-6 sm:mb-8">
            <div
              className="pointer-events-none absolute -bottom-6 right-0 hidden aspect-[634/195] w-[56%] overflow-hidden sm:-bottom-8 lg:block xl:w-[60%]"
              aria-hidden="true"
            >
              <img
                src="/images/elite-army-flag-hero.jpg"
                alt=""
                className="h-full w-full object-cover object-right"
              />
              <div className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#FAF6F2] to-transparent" />
              <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[#FDF9F9]/80 to-transparent" />
            </div>

            <div className="relative z-10 max-w-xl">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 bg-brand-red" aria-hidden="true" />
                <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink">
                  Squad &amp; glory
                </span>
                <span className="h-[1.5px] w-16 bg-brand-red/40" aria-hidden="true" />
              </div>

              <h2 className="mt-2.5 text-[36px] font-extrabold uppercase italic leading-[0.96] tracking-[-0.03em] text-ink sm:text-[46px] lg:text-[54px]">
                Elite Army &amp;
                <br />
                <span className="text-brand-red">Champions</span>
              </h2>

              <p className="mt-3 max-w-md text-sm text-muted sm:text-[15px]">
                Karnataka&apos;s official Tier 1 guild roster alongside verified tournament winners.
              </p>
              <span className="mt-3 block h-[3px] w-12 bg-brand-red" aria-hidden="true" />
            </div>
          </div>

          <div className="grid items-stretch gap-6 lg:grid-cols-[1.22fr_1fr] lg:gap-7">
            {/* LEFT CARD: Dark Charcoal & Crimson ELITE ARMY GUILD */}
            <div
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-brand-red/85 bg-gradient-to-br from-[#160a0c] via-[#0d0b0d] to-[#080709] text-paper shadow-[0_16px_40px_rgba(237,28,36,0.20)]"
              data-reveal
            >
              {/* Subtle Character Watermark on Right Edge */}
              <img
                src="/images/arena-tournaments-promo.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-10 h-[260px] w-auto object-contain opacity-[0.10]"
              />

              {/* Dark Top Header Strip */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-brand-red/35 bg-[#090709]/90 px-4 py-3 sm:px-6">
                <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-paper">
                  <Crown size={14} className="text-brand-red" aria-hidden="true" />
                  <span>Official Unit · Tier 1 Pro</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-brand-red/60 bg-brand-red px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-paper shadow-sm">
                  <ShieldCheck size={12} aria-hidden="true" />
                  <span>Verified Guild</span>
                </span>
              </div>

              {/* Guild Emblem + Info + Capacity + 4 Feature Badges */}
              <div className="relative z-10 flex flex-1 flex-col justify-between p-5 sm:p-7">
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  {/* Custom Shield Crest SVG Emblem */}
                  <div className="relative grid h-28 w-28 shrink-0 place-items-center self-center sm:h-32 sm:w-32 sm:self-auto">
                    <svg viewBox="0 0 120 120" fill="none" className="h-full w-full drop-shadow-[0_6px_18px_rgba(237,28,36,0.35)]">
                      {/* Laurel Wreath */}
                      <path
                        d="M24 88C12 74 10 50 18 28M18 76C10 70 8 60 10 52M15 58C8 52 8 42 12 34M96 88C108 74 110 50 102 28M102 76C110 70 112 60 110 52M105 58C112 52 112 42 108 34"
                        stroke="#ed1c24"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      {/* Shield Body */}
                      <path
                        d="M60 18L94 31V60C94 82 79 98 60 106C41 98 26 82 26 60V31L60 18Z"
                        fill="#12090b"
                        stroke="#ed1c24"
                        strokeWidth="3"
                      />
                      {/* Crown on Top */}
                      <path
                        d="M42 25L38 11L50 19L60 7L70 19L82 11L78 25H42Z"
                        fill="#ffffff"
                        stroke="#ed1c24"
                        strokeWidth="2"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pt-3 text-center">
                      <span className="text-[13px] font-black italic tracking-tight text-paper">
                        ELITE
                      </span>
                      <span className="text-[12px] font-black italic tracking-tight text-brand-red">
                        ARMY
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-[28px] font-extrabold uppercase italic leading-[0.98] tracking-[-0.025em] !text-paper sm:text-[34px]">
                      ELITE ARMY
                      <br />
                      <span className="text-brand-red">GUILD</span>
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-paper/75">
                      The frontline competitive roster of ELITE ಕನ್ನಡಿಗ. Scrims, official state
                      qualifiers, and clan tournaments across Karnataka.
                    </p>
                  </div>
                </div>

                {/* Guild Capacity Progress Bar Box */}
                <div className="mt-6 rounded-xl border border-paper/15 bg-[#120d0f]/90 p-4">
                  <div className="flex items-center justify-between gap-3 text-xs font-extrabold sm:text-sm">
                    <span className="inline-flex items-center gap-2 text-paper">
                      <Users size={15} className="text-brand-red" aria-hidden="true" />
                      <span>Guild Capacity</span>
                    </span>
                    <span className="tabular-nums text-paper">
                      <span className="text-brand-red">{guildMemberCount}</span> / {guildMaxMembers} Members
                    </span>
                  </div>
                  <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full border border-paper/15 bg-[#1e1619]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#b80d14] to-brand-red shadow-[0_0_12px_rgba(237,28,36,0.65)] transition-all duration-300"
                      style={{ width: `${guildCapacityPercent}%` }}
                    />
                  </div>
                </div>

                {/* 4 Feature Pills */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { label: 'Free Fire Tier 1', icon: Gamepad2 },
                    { label: 'Weekly Scrims', icon: Swords },
                    { label: 'Official Roster', icon: Users },
                    { label: 'Verified', icon: ShieldCheck },
                  ].map(({ label, icon: TagIcon }) => (
                    <div
                      key={label}
                      className="flex items-center gap-2 rounded-lg border border-brand-red/35 bg-[#160b0e] px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.06em] text-paper/90"
                    >
                      <TagIcon size={14} className="shrink-0 text-brand-red" aria-hidden="true" />
                      <span className="leading-tight">{label}</span>
                    </div>
                  ))}
                </div>

                {/* Bottom White CTA */}
                <div className="relative mt-5 flex items-center gap-3">
                  <Link
                    href="/guilds"
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-paper px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.06em] !text-ink shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all duration-150 hover:bg-brand-red hover:!text-paper active:scale-[0.98] sm:text-sm"
                  >
                    <span>View Full Guild Roster &amp; Apply</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>

            {/* RIGHT CARD: HALL OF GLORY / RECENT CHAMPIONS */}
            <div
              className="flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-brand-red/75 bg-paper shadow-[0_14px_36px_rgba(237,28,36,0.12)]"
              data-reveal
            >
              {/* Dark Top Header Strip */}
              <div className="flex items-center justify-between border-b-2 border-brand-red bg-gradient-to-r from-[#1a0709] via-[#0e0e12] to-[#1a0709] px-4 py-3 sm:px-5">
                <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-paper">
                  <Trophy size={14} className="text-brand-red" aria-hidden="true" />
                  <span>Hall of glory</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-paper px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink">
                  <Check size={11} className="text-brand-red" strokeWidth={3} aria-hidden="true" />
                  <span>Verified</span>
                </span>
              </div>

              {/* Champions Body */}
              <div className="flex flex-1 flex-col justify-between p-4 sm:p-6">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[22px] font-extrabold uppercase italic leading-none tracking-[-0.02em] text-ink sm:text-[26px]">
                      Recent Champions
                    </h3>
                    <span className="flex gap-1" aria-hidden="true">
                      <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                      <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                      <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {recentWinners.length === 0 ? (
                      <div className="rounded-xl border border-[#E5DADF] bg-[#FAF6F2] px-4 py-10 text-center">
                        <Trophy size={24} className="mx-auto mb-2 text-brand-red" aria-hidden="true" />
                        <p className="text-sm font-bold text-ink">
                          No completed tournament champions recorded yet.
                        </p>
                      </div>
                    ) : (
                      recentWinners.map((winner, idx) => {
                        const badgeStyle =
                          idx === 0
                            ? 'border-[#F5B82E] bg-gradient-to-br from-[#633c09] via-[#2b1804] to-[#0f0902] text-[#FFE07D]'
                            : idx === 1
                              ? 'border-[#CBD5E1] bg-gradient-to-br from-[#334155] via-[#1e293b] to-[#0f172a] text-[#F1F5F9]'
                              : idx === 2
                                ? 'border-[#D97706] bg-gradient-to-br from-[#4a220b] via-[#261106] to-[#120803] text-[#FDBA74]'
                                : 'border-brand-red bg-gradient-to-br from-[#6e0b10] via-[#2d0608] to-[#120304] text-[#FCA5A5]'

                        return (
                          <div
                            key={`${winner.place}-${winner.name}-${winner.tournament}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#E5DADF] bg-[#FDFBFB] p-2.5 shadow-sm transition-colors hover:border-brand-red/50 hover:bg-[#FDF5F5] sm:p-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={`relative grid h-11 w-16 shrink-0 place-items-center rounded-lg border font-black italic tracking-tight shadow-sm sm:w-[74px] ${badgeStyle}`}
                              >
                                <span className="text-sm sm:text-base">
                                  S{idx + 1}
                                </span>
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-extrabold uppercase text-ink sm:text-[15px]">
                                  {winner.name}
                                </p>
                                <p className="truncate text-[11px] font-bold uppercase tracking-[0.04em] text-muted">
                                  {winner.tournament}
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <span className="inline-block rounded-md border border-brand-red/25 bg-[#FDF2F2] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-brand-red">
                                {winner.points}
                              </span>
                              <p className="mt-1 inline-flex items-center justify-end gap-1 text-[10.5px] font-semibold text-muted">
                                <Calendar size={10} className="shrink-0 text-ink/70" aria-hidden="true" />
                                <span>{winner.date}</span>
                              </p>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>

                <Link
                  href="/tournaments"
                  className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-brand-red px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] !text-paper shadow-[0_6px_18px_rgba(237,28,36,0.34)] transition-all duration-150 hover:bg-ink active:scale-[0.98] sm:text-sm"
                >
                  <BarChart2 size={15} />
                  <span>Past Tournament Results</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          BOTTOM ARENA CTA — Esports Registration Showcase
          ============================================================ */}
      <section className="relative overflow-hidden border-t-2 border-ink bg-paper">
        <div className="site-container relative flex min-h-[300px] items-center py-10 sm:min-h-[330px] sm:py-12 lg:h-[341px] lg:py-0">
          {/* Original-Ratio 3:1 Panoramic Battlefield & Character strictly inside site-container (laptop/PC only) */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-full justify-end overflow-hidden lg:flex"
            aria-hidden="true"
          >
            <div className="relative h-full shrink-0">
              <img
                src="/images/arena-footer-cta-art.jpg"
                alt=""
                className="h-full w-auto max-w-none object-contain object-right-bottom"
              />
              {/* Left-edge-only fade; no fade in center or other sides */}
              <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-paper to-transparent" />
            </div>
          </div>

          <div className="relative z-10 max-w-[520px]">
            {/* Kicker: // ARENA REGISTRATIONS [OPEN] */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex gap-1" aria-hidden="true">
                <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
                <span className="h-4 w-1 -skew-x-[22deg] bg-brand-red" />
              </span>
              <span className="text-xs font-extrabold uppercase italic tracking-[0.12em] text-ink">
                Arena registrations
              </span>
              <span className="rounded-sm bg-brand-red px-2.5 py-0.5 text-[11px] font-extrabold uppercase italic tracking-[0.08em] text-paper">
                Open
              </span>
            </div>

            {/* Crown + Bold ARENA Display Lockup */}
            <div className="mt-5 inline-flex flex-col items-start">
              <div className="flex w-full justify-center pb-1">
                <svg viewBox="0 0 48 36" fill="none" className="h-8 w-11 text-brand-red" aria-hidden="true">
                  <path
                    d="M6 26L2 10L15 18L24 4L33 18L46 10L42 26H6ZM6 31H42"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="square"
                  />
                </svg>
              </div>
              <h2 className="text-[58px] font-black uppercase italic leading-[0.88] tracking-[-0.04em] text-ink sm:text-[74px] lg:text-[86px]">
                AR<span className="text-brand-red">ENA</span>
              </h2>
            </div>

            <p className="mt-5 max-w-[460px] text-sm leading-relaxed text-muted sm:text-base">
              Get your squad registered for the next weekend tournament. Cash
              prizes, live casting, and verified rankings await.
            </p>
            <span className="mt-4 block h-[3px] w-14 bg-brand-red" aria-hidden="true" />

            {/* Dual CTAs */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/tournaments"
                className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-brand-red px-6 py-3 text-sm font-extrabold uppercase tracking-[0.06em] !text-paper shadow-[0_6px_20px_rgba(237,28,36,0.34)] transition-all duration-150 hover:bg-ink active:scale-[0.98]"
              >
                <Trophy size={16} />
                <span>Enter Tournament</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg border border-brand-red/70 bg-ink px-6 py-3 text-sm font-extrabold uppercase tracking-[0.06em] !text-paper shadow-[0_4px_14px_rgba(0,0,0,0.22)] transition-all duration-150 hover:bg-brand-red active:scale-[0.98]"
              >
                <BarChart2 size={16} />
                <span>Rankings</span>
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  )
}
