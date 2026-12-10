'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  BarChart2,
  Play,
  Radio,
  Search,
  Trophy,
  User,
  Users,
} from 'lucide-react'
import { SitePage } from '../components/layout/SitePage'
import { SectionHeader } from '../components/layout/SectionHeader'
import { AntonBadge, CategoryMarker, ChapterRule } from '../components/ui/editorial'
import { HeroShowcase, type HeroSlide } from '../components/home/HeroShowcase'
import { HomeBannerCarousel } from '../components/home/HomeBannerCarousel'
import {
  fetchEliteArmyGuild,
  fetchHeroShowcaseConfig,
  fetchHeroShowcaseSlides,
  fetchRankings,
  fetchTournaments,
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

  useEffect(() => {
    trackPageVisit(false)
    loadHeroSlides()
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
      window.addEventListener('site_settings_updated', loadHeroSlides)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('hero_showcase_updated', loadHeroSlides)
        window.removeEventListener('site_settings_updated', loadHeroSlides)
      }
    }
  }, [loadHeroSlides])

  const handleNavCardClick = (card: (typeof navCards)[0]) => {
    if (card.action === 'dashboard') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('open_player_dashboard'))
      }
    }
  }

  const currentTournaments = dbTournaments.map((tournament) => ({
    id: tournament.id,
    title: tournament.title,
    game_mode: tournament.game_mode || 'FREE FIRE • BATTLE ROYALE',
    map: tournament.map || 'BERMUDA',
    tournament_start: tournament.tournament_start,
    entry_status:
      tournament.status === 'registration_open'
        ? 'Registration open'
        : tournament.status === 'completed'
        ? 'Completed'
        : 'Upcoming',
    prize_pool: tournament.prize_pool || 'TBD',
    slots_filled: tournament.slots_filled || 0,
    max_slots: tournament.max_slots || 48,
  }))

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

  const filteredTournaments = currentTournaments.filter((t) => {
    const matchesSearch =
      !tournamentSearch ||
      t.title.toLowerCase().includes(tournamentSearch.toLowerCase()) ||
      t.map.toLowerCase().includes(tournamentSearch.toLowerCase())
    const matchesFormat =
      selectedFormat === 'ALL' ||
      t.game_mode.toUpperCase().includes(selectedFormat)
    return matchesSearch && matchesFormat
  })

  return (
    <SitePage>
      {/* ============================================================
          TOP HOME BANNERS — CMS-managed 2:1 responsive carousel
          ============================================================ */}
      <HomeBannerCarousel />

      {/* ============================================================
          HERO SECTION — Strict design.md typography + sculpted showcase frame
          ============================================================ */}
      <section className="pb-14 pt-2 sm:pb-20 sm:pt-6">
        <div className="site-container">
          <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-[1fr_1.04fr] lg:gap-10 xl:gap-14">
            {/* Left column: Single-line on mobile (<640px), stacked editorial lockup from sm+ */}
            <div className="min-w-0">
              <h1 className="flex flex-row flex-nowrap items-baseline gap-2 select-none sm:flex-col sm:items-start sm:gap-0">
                <span className="whitespace-nowrap text-[calc((100vw-32px)/6.2)] font-extrabold leading-[0.94] tracking-[-0.045em] text-ink sm:text-[78px] sm:tracking-[-0.035em] lg:text-[92px] xl:text-[104px]">
                  ELITE
                </span>
                <span className="font-kannada mt-0 whitespace-nowrap text-[calc((100vw-32px)/6.8)] font-extrabold leading-[1.14] tracking-[-0.025em] text-brand-red sm:mt-5 sm:text-[72px] sm:tracking-[-0.02em] lg:mt-6 lg:text-[84px] xl:text-[96px]">
                  ಕನ್ನಡಿಗ
                </span>
              </h1>

              <p className="mt-4 max-w-[600px] text-[22px] font-extrabold leading-[1.24] tracking-[-0.02em] text-ink sm:mt-8 sm:text-[26px] lg:text-[30px]">
                Karnataka&apos;s premier Free Fire tournament hub.
              </p>

              <p className="mt-4 max-w-[540px] text-[17px] leading-[1.58] text-muted sm:mt-5 sm:text-[19px]">
                Compete in verified cash tournaments, climb state leaderboards,
                and represent the Elite Army squad.
              </p>

              {/* Hero Actions: sharp 0px buttons per design.md */}
              <div className="mt-8 flex flex-col gap-3.5 sm:mt-10 sm:flex-row sm:items-center sm:gap-4">
                <Link href="/tournaments" className="btn-primary btn-lg w-full sm:w-auto">
                  <span>Join tournament</span>
                  <ArrowRight size={18} />
                </Link>
                <a
                  href="https://www.youtube.com/@elite-kannadiga"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary btn-lg w-full sm:w-auto"
                >
                  <Play size={16} />
                  <span>Watch live</span>
                </a>
              </div>
            </div>

            {/* Right column: Layered polygon-clipped parent container */}
            <HeroShowcase
              slides={heroSlides}
              intervalMs={heroIntervalMs}
              loading={!heroSlidesLoaded}
            />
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
          LIVE BROADCAST — Asymmetric 1.55fr : 1fr console & telemetry
          ============================================================ */}
      <section className="section border-t-2 border-ink">
        <div className="site-container">
          <SectionHeader
            kicker="Live broadcast"
            accent="red"
            title={
              <>
                Featured <span className="text-brand-red">arena</span> match
              </>
            }
            description="Follow live custom rooms, squad tournaments, and verified league standings."
            action={
              <Link href="/live" className="btn-secondary">
                <span>Open live arena</span>
                <ArrowRight size={16} />
              </Link>
            }
          />

          <div className="grid gap-8 lg:grid-cols-[1.55fr_1fr] lg:gap-[50px]">
            {/* Broadcast visual frame */}
            <div className="border border-ink bg-paper" data-reveal>
              <div className="relative aspect-video w-full overflow-hidden border-b border-ink bg-surface">
                <img
                  src="/images/stream-preview.jpg"
                  alt="Free Fire live arena broadcast"
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <span className="badge-brand absolute left-4 top-4">
                  <span className="live-dot" aria-hidden="true" />
                  Official cast
                </span>
                <span className="badge-ink absolute right-4 top-4">
                  1,420 watching
                </span>
              </div>

              <div className="flex flex-col justify-between gap-4 bg-[#FAF6F2] p-6 sm:flex-row sm:items-center">
                <div>
                  <CategoryMarker accent="red">Custom Room · Finals</CategoryMarker>
                  <h3 className="mt-2 text-[24px] font-extrabold leading-[30px] text-ink">
                    Elite Guild War — Grand Finale
                  </h3>
                  <p className="mt-1 text-base text-muted">
                    Bermuda · Squad Battle Royale · Official casters
                  </p>
                </div>

                <a
                  href="https://www.youtube.com/@elite-kannadiga"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary shrink-0"
                >
                  <Play size={16} />
                  <span>Watch stream</span>
                </a>
              </div>
            </div>

            {/* Right column: Solid red editorial callout + black-header cream telemetry */}
            <div className="flex flex-col justify-between gap-6" data-reveal>
              <div className="border border-ink bg-brand-red p-6 text-paper sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-paper/90">
                  Active match feed
                </p>
                <p className="mt-3 text-[28px] font-extrabold leading-[32px] tracking-[-0.02em] text-paper">
                  Live points, rounds-lost tie-breakers, and room intel updated every match.
                </p>
              </div>

              <div className="border border-ink bg-[#FAF6F2]">
                <div className="border-b-[3px] border-brand-red bg-ink px-6 py-3.5">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-paper">
                    Match telemetry
                  </p>
                </div>
                <div className="p-6">
                  <dl className="divide-y divide-[#E5DADF]">
                    {[
                      ['Channel', 'ELITE ಕನ್ನಡಿಗ'],
                      ['Game mode', 'Free Fire Clash Squad'],
                      ['Prize pool', '₹10,000 Pool'],
                      ['Server', 'India / Karnataka'],
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between gap-4 py-3 text-base">
                        <dt className="text-muted">{label}</dt>
                        <dd className="font-bold text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>

                  <Link href="/live" className="btn-primary mt-5 w-full">
                    <span>Enter live arena</span>
                    <ArrowUpRight size={16} />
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
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {filteredTournaments.map((tournament) => {
                const filledPercent =
                  tournament.max_slots > 0
                    ? Math.min(100, Math.round((tournament.slots_filled / tournament.max_slots) * 100))
                    : 0
                const isOpen = tournament.entry_status === 'Registration open'
                const isCompleted = tournament.entry_status === 'Completed'

                return (
                  <article
                    key={tournament.id}
                    className="flex flex-col justify-between overflow-hidden border border-ink bg-[#FDF5F5]"
                    data-reveal
                  >
                    {/* Dark high-contrast top band with red accent border */}
                    <div
                      className={`flex items-center justify-between gap-2 border-b-[3px] px-5 py-3.5 text-paper ${
                        isOpen
                          ? 'border-b-ink bg-brand-red'
                          : 'border-b-brand-red bg-ink'
                      }`}
                    >
                      <span
                        className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${
                          isOpen
                            ? 'bg-ink text-paper'
                            : 'bg-brand-red text-paper'
                        }`}
                      >
                        {tournament.entry_status}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-[0.06em] text-paper/90" suppressHydrationWarning>
                        {tournament.tournament_start
                          ? new Date(tournament.tournament_start).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              timeZone: 'UTC',
                            })
                          : 'TBD'}
                      </span>
                    </div>

                    {/* Warm cream body with crisp white stat tiles */}
                    <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                      <div>
                        <h3 className="line-clamp-2 text-[24px] font-extrabold leading-[30px] text-ink">
                          {tournament.title}
                        </h3>
                        <span
                          className="mt-2 block h-[3px] w-12 bg-brand-red"
                          aria-hidden="true"
                        />

                        <p className="mt-2.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
                          {tournament.game_mode} · <span className="text-ink">{tournament.map}</span>
                        </p>

                        <div className="mt-5 grid grid-cols-2 gap-3">
                          <div className="border border-ink/20 bg-paper p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
                              Prize pool
                            </p>
                            <p className="mt-1 truncate text-base font-extrabold text-brand-red">
                              {tournament.prize_pool}
                            </p>
                          </div>
                          <div className="border border-ink/20 bg-paper p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
                              Slots filled
                            </p>
                            <p className="mt-1 text-base font-extrabold text-ink tabular-nums">
                              {tournament.slots_filled} / {tournament.max_slots}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 border border-ink/20 bg-paper p-3.5">
                          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.06em]">
                            <span className="text-muted">Slot occupancy</span>
                            <span className="text-ink tabular-nums">{filledPercent}%</span>
                          </div>
                          <div className="mt-2 h-2.5 w-full border border-ink bg-[#FAF6F2]">
                            <div
                              className="h-full bg-brand-red transition-all duration-300"
                              style={{ width: `${filledPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Anchored crisp footer */}
                    <div className="flex items-center justify-between gap-3 border-t border-ink bg-paper px-5 py-4 sm:px-6">
                      <Link
                        href="/tournaments"
                        className="text-sm font-bold text-ink hover:text-brand-red hover:underline"
                      >
                        View rules
                      </Link>
                      <Link
                        href="/tournaments"
                        className={`${isCompleted ? 'btn-primary' : 'btn-brand'} btn-sm`}
                      >
                        <span>{isCompleted ? 'View results' : 'Register'}</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================
          TOP COMPETITORS — Open editorial list with Anton rank squares
          ============================================================ */}
      <section className="section border-t-2 border-ink bg-paper">
        <div className="site-container">
          <SectionHeader
            kicker="State hall of fame"
            accent="red"
            title={
              <>
                Top ranked <span className="text-brand-red">competitors</span>
              </>
            }
            description="Current top fraggers, login streak leaders, and level rankings across Karnataka."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {(['XP', 'STREAK', 'LEVEL'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveLeaderboardTab(tab)}
                    className={`chip ${
                      activeLeaderboardTab === tab
                        ? '!border-brand-red !bg-brand-red !text-paper'
                        : ''
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            }
          />

          <div className="border border-ink bg-[#FAF6F2]">
            <div className="flex items-center justify-between border-b-[3px] border-brand-red bg-ink px-4 py-3.5 text-xs font-bold uppercase tracking-[0.08em] text-paper sm:px-6">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 bg-brand-red" aria-hidden="true" />
                Rank &amp; Competitor
              </span>
              <span>{activeLeaderboardTab} Score</span>
            </div>

            {sortedTopPlayers.length === 0 ? (
              <div className="bg-[#FDF5F5] px-6 py-12 text-center">
                <p className="text-base font-bold text-ink">No ranked players yet</p>
                <p className="mt-1 text-sm text-muted">
                  Register and compete in tournaments to climb the state leaderboard.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5DADF]">
                {sortedTopPlayers.map((player) => (
                  <div
                    key={`${player.rank}-${player.ign}`}
                    className={`flex items-center justify-between gap-4 px-4 py-4 transition-colors sm:px-6 sm:py-5 ${
                      player.rank === 1
                        ? 'border-l-4 border-l-brand-red bg-[#FDF5F5]'
                        : player.rank === 2
                          ? 'border-l-4 border-l-ink bg-paper hover:bg-[#FDF5F5]/60'
                          : player.rank === 3
                            ? 'border-l-4 border-l-ink/40 bg-[#FAF6F2] hover:bg-[#FDF5F5]/60'
                            : 'bg-paper hover:bg-[#FAF6F2]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                      <AntonBadge
                        size="sm"
                        variant={
                          player.rank === 1
                            ? 'red'
                            : player.rank <= 3
                              ? 'black'
                              : 'surface'
                        }
                      >
                        {String(player.rank).padStart(2, '0')}
                      </AntonBadge>

                      <div className="min-w-0">
                        <p className="truncate text-[18px] font-bold leading-[24px] text-ink sm:text-[20px]">
                          {player.ign}
                        </p>
                        <p className="text-xs font-bold uppercase tracking-[0.06em] text-muted">
                          Tier: <span className="text-ink">{player.kd}</span>
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 border border-ink/15 bg-paper px-3.5 py-2 text-right">
                      <p
                        className={`text-[20px] font-extrabold leading-none tabular-nums sm:text-[22px] ${
                          player.rank === 1 ? 'text-brand-red' : 'text-ink'
                        }`}
                      >
                        {player.score}
                      </p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                        {player.label}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 flex justify-end">
            <Link href="/leaderboard" className="btn-secondary">
              <span>View full leaderboard</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================
          FEATURED GUILD & RECENT CHAMPIONS — Asymmetric 1.3fr : 1fr
          ============================================================ */}
      <section className="section border-t-2 border-ink bg-[#FAF6F2]">
        <div className="site-container">
          <SectionHeader
            kicker="Squad & glory"
            accent="red"
            title={
              <>
                Elite Army &amp; <span className="text-brand-red">Champions</span>
              </>
            }
            description="Karnataka's official Tier 1 guild roster alongside verified tournament winners."
          />

          <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-10">
            {/* Featured Guild */}
            <div
              className="flex flex-col justify-between overflow-hidden border border-ink bg-[#FDF5F5]"
              data-reveal
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-brand-red bg-ink px-6 py-4 text-paper">
                <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.08em] text-paper">
                  <span className="h-2 w-2 bg-brand-red" aria-hidden="true" />
                  Official Unit · Tier 1 Pro
                </span>
                <span className="bg-brand-red px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-paper">
                  Verified Guild
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                <div>
                  <h3 className="text-[30px] font-extrabold leading-[34px] tracking-[-0.025em] text-ink sm:text-[32px]">
                    ELITE ARMY <span className="text-brand-red">GUILD</span>
                  </h3>
                  <span
                    className="mt-2.5 block h-[3.5px] w-14 bg-brand-red"
                    aria-hidden="true"
                  />

                  <p className="text-lead mt-4">
                    The frontline competitive roster of ELITE ಕನ್ನಡಿಗ. Scrims, official state
                    qualifiers, and clan tournaments across Karnataka.
                  </p>

                  <div className="mt-6 border border-ink bg-paper p-5">
                    <div className="flex items-center justify-between text-base font-bold text-ink">
                      <span>Guild capacity</span>
                      <span className="tabular-nums text-brand-red">
                        {guildMemberCount} / {guildMaxMembers} Members
                      </span>
                    </div>
                    <div className="mt-3 h-3 w-full border border-ink bg-[#FAF6F2]">
                      <div
                        className="h-full bg-brand-red"
                        style={{ width: `${guildCapacityPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {['Free Fire Tier 1', 'Weekly Scrims', 'Official Roster', 'Verified'].map((tag, idx) => (
                      <span
                        key={tag}
                        className={`badge ${idx === 0 ? '!border-ink !bg-ink !text-paper' : '!border-ink/25 !bg-paper'}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t border-ink bg-paper px-6 py-4 sm:px-8">
                <Link href="/guilds" className="btn-primary w-full">
                  <span>View full guild roster &amp; apply</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>

            {/* Recent Champions */}
            <div
              className="flex flex-col justify-between overflow-hidden border border-ink bg-[#FDF5F5]"
              data-reveal
            >
              <div className="flex items-center justify-between border-b-[3px] border-brand-red bg-ink px-6 py-4 text-paper">
                <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.08em] text-paper">
                  <span className="h-2 w-2 bg-brand-red" aria-hidden="true" />
                  Hall of glory
                </span>
                <span className="bg-paper px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                  Verified
                </span>
              </div>

              <div className="flex flex-1 flex-col p-6 sm:p-8">
                <h3 className="text-[28px] font-extrabold leading-[32px] text-ink">
                  Recent champions
                </h3>
                <span
                  className="mt-2.5 block h-[3.5px] w-12 bg-brand-red"
                  aria-hidden="true"
                />

                <div className="mt-5 space-y-3">
                  {recentWinners.length === 0 ? (
                    <div className="border border-ink/20 bg-paper px-4 py-8 text-center">
                      <Trophy size={22} className="mx-auto mb-2 text-brand-red" aria-hidden="true" />
                      <p className="text-sm font-bold text-ink">
                        No completed tournament champions recorded yet.
                      </p>
                    </div>
                  ) : (
                    recentWinners.map((winner, idx) => (
                      <div
                        key={`${winner.place}-${winner.name}-${winner.tournament}`}
                        className="flex items-center justify-between gap-4 border border-ink/20 bg-paper p-3.5 transition-colors hover:border-ink"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <AntonBadge size="sm" variant={idx === 0 ? 'red' : 'black'}>
                            {winner.place}
                          </AntonBadge>
                          <div className="min-w-0">
                            <p className="truncate text-base font-bold text-ink">
                              {winner.name}
                            </p>
                            <p className="truncate text-xs font-medium text-muted">
                              {winner.tournament}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="text-sm font-extrabold text-brand-red">
                            {winner.points}
                          </span>
                          <p className="text-[11px] text-muted">{winner.date}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-ink bg-paper px-6 py-4 sm:px-8">
                <Link href="/tournaments" className="btn-brand w-full">
                  <span>Past tournament results</span>
                  <ArrowUpRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          BOTTOM ARENA CTA — High-contrast editorial section
          ============================================================ */}
      <section className="section border-t-2 border-ink bg-paper">
        <div className="site-container">
          <div className="flex flex-col items-start justify-between gap-8 border border-ink border-l-[6px] border-l-brand-red bg-ink p-7 text-paper sm:p-10 lg:flex-row lg:items-center lg:p-14">
            <div className="max-w-[640px]">
              <span className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.08em] text-paper/85">
                <span className="h-2.5 w-2.5 bg-brand-red" aria-hidden="true" />
                <span>Arena registrations open</span>
              </span>

              <h2 className="display-section mt-4 text-paper">
                Step into the <span className="text-brand-red">arena.</span>
              </h2>

              <p className="mt-5 max-w-[560px] text-[18px] leading-[28px] text-paper/75">
                Get your squad registered for the next weekend tournament. Cash
                prizes, live casting, and verified rankings await.
              </p>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href="/tournaments" className="btn-brand btn-lg w-full sm:w-auto">
                <span>Enter tournament</span>
                <ArrowRight size={18} />
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 border border-paper/40 bg-transparent px-7 py-3 text-[18px] font-bold text-paper transition-colors duration-[180ms] hover:border-paper hover:bg-paper hover:text-ink sm:w-auto"
              >
                <span>Rankings</span>
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  )
}
