'use client'

import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BarChart2,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  Crosshair,
  Crown,
  Flame,
  HelpCircle,
  Radio,
  Search,
  Star,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import {
  fetchRankings,
  fetchPlayerHonors,
  type LeaderboardPlayer,
  type PlayerHonor,
} from '../../lib/supabase'
import { UserAvatar } from '../../components/ui/UserAvatar'

type LeaderboardTab = 'LOGIN STREAK' | 'GUN GODS' | 'MOVEMENT GODS'

const tabs: { name: LeaderboardTab; short: string; icon: typeof Flame }[] = [
  { name: 'LOGIN STREAK', short: 'Streak', icon: Flame },
  { name: 'GUN GODS', short: 'Gun Gods', icon: Crosshair },
  { name: 'MOVEMENT GODS', short: 'Movement', icon: Zap },
]

function getTierInfo(tier?: string, rank?: string) {
  const label =
    rank === '01' || tier === 'ELITE MASTER'
      ? 'ELITE MASTER'
      : rank === '02' || tier === 'ELITE HEROIC'
        ? 'ELITE HEROIC'
        : rank === '03' || tier === 'PLATINUM'
          ? 'PLATINUM'
          : rank === '04' || tier === 'GOLD'
            ? 'GOLD'
            : rank === '05' || tier === 'SILVER'
              ? 'SILVER'
              : 'BRONZE'

  switch (label) {
    case 'ELITE MASTER':
      return {
        label,
        pillClass:
          'bg-gradient-to-r from-[#7a120d] via-[#9e3f10] to-[#b86f16] text-amber-100 border-[1.5px] border-amber-400/70',
        rowPillClass: 'bg-[#a9181e] text-white border border-[#7f1015]',
      }
    case 'ELITE HEROIC':
      return {
        label,
        pillClass:
          'bg-gradient-to-r from-[#1e3a8a] to-[#2b59ff] text-white border-[1.5px] border-blue-300/60',
        rowPillClass: 'bg-[#2b59ff] text-white border border-[#1d4ed8]',
      }
    case 'PLATINUM':
      return {
        label,
        pillClass:
          'bg-gradient-to-r from-[#0f766e] to-[#0891b2] text-white border-[1.5px] border-cyan-300/60',
        rowPillClass: 'bg-[#0e7490] text-white border border-[#0c5e75]',
      }
    case 'GOLD':
      return {
        label,
        pillClass:
          'bg-gradient-to-r from-[#a16207] to-[#ca8a04] text-white border-[1.5px] border-yellow-300/60',
        rowPillClass: 'bg-[#b45309] text-white border border-[#92400e]',
      }
    case 'SILVER':
      return {
        label,
        pillClass:
          'bg-gradient-to-r from-[#475569] to-[#64748b] text-white border-[1.5px] border-slate-300/60',
        rowPillClass: 'bg-[#64748b] text-white border border-[#475569]',
      }
    default:
      return {
        label: 'BRONZE',
        pillClass:
          'bg-gradient-to-r from-[#7c4318] to-[#9a5b25] text-white border-[1.5px] border-amber-200/50',
        rowPillClass: 'bg-[#8d5524] text-white border border-[#6e4119]',
      }
  }
}

function TierPill({
  tier,
  rank,
  variant = 'row',
}: {
  tier?: string
  rank?: string
  variant?: 'champion' | 'row'
}) {
  const info = getTierInfo(tier, rank)
  if (variant === 'champion') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider shadow-sm ${info.pillClass}`}
      >
        <Crown size={12} className="text-amber-300" />
        {info.label}
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${info.rowPillClass}`}
    >
      <Star size={9} className="fill-current" />
      {info.label}
    </span>
  )
}

function CardCornerAccents() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-5 -right-5 h-10 w-10 rotate-45 bg-[#d91c24]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 right-1 h-3 w-3 rotate-45 border-r-2 border-t-2 border-white/85"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-5 -left-5 h-10 w-10 rotate-45 bg-[#d91c24]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1 h-3 w-3 rotate-45 border-b-2 border-l-2 border-white/85"
      />
    </>
  )
}

function LaurelRank({ rank }: { rank: string }) {
  const displayRank = Number.parseInt(rank, 10) || rank
  return (
    <div className="relative flex h-8 w-9 items-center justify-center">
      <svg
        viewBox="0 0 44 36"
        className="h-7 w-9 text-amber-500"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M10.5 29.5c-4.5-2.6-7.4-7.5-7.4-13 0-3.2.9-6.2 2.6-8.7.4-.6 1.2-.5 1.4.2.5 1.9 1.5 3.6 2.9 4.9.3.3.1.8-.3.9-1.5.4-2.8 1.2-3.8 2.4-.2.3 0 .8.4.8 1.6.1 3.1.8 4.3 1.9.3.3.1.8-.3.9-1.4.4-2.7 1.2-3.6 2.3-.2.3 0 .8.4.8 1.5.1 2.9.8 4 1.9.4.4.1 1-.4 1-.9 0-1.8.2-2.6.6.9 1.1 2 2 3.3 2.6.5.2.3 1-.3 1-.3 0-.6-.1-.6-.6z" />
        <path d="M33.5 29.5c4.5-2.6 7.4-7.5 7.4-13 0-3.2-.9-6.2-2.6-8.7-.4-.6-1.2-.5-1.4.2-.5 1.9-1.5 3.6-2.9 4.9-.3.3-.1.8.3.9 1.5.4 2.8 1.2 3.8 2.4.2.3 0 .8-.4.8-1.6.1-3.1.8-4.3 1.9-.3.3-.1.8.3.9 1.4.4 2.7 1.2 3.6 2.3.2.3 0 .8-.4.8-1.5.1-2.9.8-4 1.9-.4.4-.1 1 .4 1 .9 0 1.8.2 2.6.6-.9 1.1-2 2 3.3 2.6-.5.2-.3 1 .3 1 .3 0 .6-.1.6-.6z" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-black tabular-nums">
        {displayRank}
      </span>
    </div>
  )
}

function TitleLaurel({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 48 64"
      className={`h-10 w-8 shrink-0 text-neutral-800 sm:h-12 sm:w-10 ${
        side === 'right' ? '-scale-x-100' : ''
      }`}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M34 57C19.5 51.8 10 38.6 10 23.2c0-6.2 1.7-12.1 4.9-17.2.6-1 2.1-.8 2.4.3.9 3.6 2.8 6.8 5.5 9.2.6.5.2 1.4-.6 1.6-2.9.7-5.4 2.3-7.3 4.6-.4.5 0 1.3.7 1.3 3 .2 5.9 1.5 8 3.7.5.5.2 1.4-.6 1.6-2.7.7-5.1 2.3-6.8 4.5-.4.5 0 1.3.7 1.3 2.9.2 5.5 1.5 7.6 3.6.7.7.1 1.8-.8 1.7-1.8-.1-3.6.4-5.1 1.3 1.7 2.2 4 3.9 6.6 5.1 1 .4.5 1.8-.5 1.8-.3 0-.6-.1-.8-.6z" />
    </svg>
  )
}

function CrownWatermark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 90"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 72L10 24l30 22 20-32 20 32 30-22-8 48H18z" />
      <path d="M16 80h88" />
    </svg>
  )
}

function EmptyChampion({ label }: { label: string }) {
  return (
    <div className="relative flex min-h-[220px] flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white p-5 text-center shadow-sm">
      <CardCornerAccents />
      <span className="grid h-11 w-11 place-items-center rounded-xl border border-neutral-300 bg-neutral-50 text-[#d91c24]">
        <Trophy size={20} />
      </span>
      <p className="mt-3 text-sm font-black text-black">No champion yet</p>
      <p className="mt-1 max-w-xs text-xs font-medium text-neutral-600">{label}</p>
    </div>
  )
}

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('LOGIN STREAK')
  const [rankings, setRankings] = useState<LeaderboardPlayer[]>([])
  const [honors, setHonors] = useState<PlayerHonor[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedUid, setCopiedUid] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      if (activeTab === 'LOGIN STREAK') {
        setRankings(await fetchRankings())
      } else if (activeTab === 'GUN GODS') {
        setHonors(await fetchPlayerHonors('gun_gods'))
      } else {
        setHonors(await fetchPlayerHonors('movement_gods'))
      }
    }
    load()
  }, [activeTab])

  const handleCopyUid = (uid: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(uid)
      setCopiedUid(uid)
      setTimeout(() => setCopiedUid(null), 1500)
    }
  }

  const query = searchQuery.trim().toLowerCase()

  const filteredRankings = rankings.filter((player) => {
    if (!query) return true
    return (
      player.name.toLowerCase().includes(query) ||
      player.uid.toLowerCase().includes(query) ||
      player.guild.toLowerCase().includes(query)
    )
  })

  const filteredHonors = honors.filter((honor) => {
    if (!query) return true
    return (
      honor.player_name.toLowerCase().includes(query) ||
      honor.player_uid.toLowerCase().includes(query) ||
      honor.title_name.toLowerCase().includes(query) ||
      (honor.description || '').toLowerCase().includes(query)
    )
  })

  const streakChampion = filteredRankings[0] || null
  const honorChampion = filteredHonors[0] || null
  const totalPlayers =
    activeTab === 'LOGIN STREAK' ? rankings.length : honors.length

  const description =
    activeTab === 'LOGIN STREAK'
      ? 'Maintain active login streaks and continuous visits to climb the community rankings.'
      : activeTab === 'GUN GODS'
        ? 'Official Gun Gods rankings for players with lethal weapon mastery and elite gunplay.'
        : 'Official Movement Gods rankings for players with elite speed, reflexes, and gloo-wall control.'

  return (
    <SitePage className="bg-[#f4f5f7]">
      {/* Hero Banner */}
      <section className="border-b-2 border-neutral-300 bg-white">
        <div className="relative mx-auto flex w-full max-w-[1400px] flex-col items-center overflow-hidden px-3 py-4 text-center sm:px-5 sm:py-5 lg:px-6">
          {/* Diagonal red paint-slash streaks at bottom corners inside main container */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 180"
            className="pointer-events-none absolute -bottom-2 -left-2 h-28 w-56 text-[#d91c24] opacity-95 sm:h-36 sm:w-72"
            fill="currentColor"
          >
            <path d="M-20 180L195 62l12 10L18 180H-20z" />
            <path d="M-10 155L135 80l6 6L-4 164l-6-9z" opacity="0.65" />
            <path d="M40 180l180-95 7 6L68 180H40z" opacity="0.4" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 400 180"
            className="pointer-events-none absolute -bottom-2 -right-2 h-28 w-56 -scale-x-100 text-[#d91c24] opacity-95 sm:h-36 sm:w-72"
            fill="currentColor"
          >
            <path d="M-20 180L195 62l12 10L18 180H-20z" />
            <path d="M-10 155L135 80l6 6L-4 164l-6-9z" opacity="0.65" />
            <path d="M40 180l180-95 7 6L68 180H40z" opacity="0.4" />
          </svg>

          {/* Faint gray sketch crown watermarks inside main container */}
          <CrownWatermark className="pointer-events-none absolute left-6 top-4 hidden h-20 w-24 -rotate-12 text-neutral-300/70 md:block lg:left-10" />
          <CrownWatermark className="pointer-events-none absolute right-[200px] top-3 hidden h-20 w-24 rotate-12 text-neutral-300/70 md:block lg:right-[235px]" />

          {/* Right side character inside main container (torso/upper-body crop) */}
          <img
            src="/images/leaderboard-hero-character.jpg"
            alt="Elite Kannadiga Mascot"
            className="pointer-events-none absolute bottom-0 right-2 hidden h-[210px] w-[175px] select-none object-cover object-top mix-blend-multiply md:block lg:right-6 lg:h-[235px] lg:w-[200px]"
          />

          {/* Top Red Crown */}
          <Crown size={26} className="relative z-10 mb-1 fill-[#d91c24] text-[#d91c24]" />

          {/* Main Title */}
          <h1 className="relative z-10 flex flex-col items-center leading-[0.88]">
            <span className="font-sans text-3xl font-black italic uppercase tracking-tight text-black sm:text-[42px]">
              COMMUNITY
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 sm:gap-2.5">
              <TitleLaurel side="left" />
              <span className="font-sans text-4xl font-black italic uppercase tracking-tight text-[#d91c24] sm:text-[52px]">
                LEADERBOARD
              </span>
              <TitleLaurel side="right" />
            </span>
          </h1>

          {/* Description */}
          <p className="relative z-10 mt-2 max-w-xl text-xs font-semibold text-neutral-700 sm:text-[13px]">
            {description}
          </p>

          {/* Meta Pills */}
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#8b0000] bg-gradient-to-r from-[#9e0c13] to-[#dc1c24] px-4 py-1 text-xs font-black uppercase tracking-wider text-white shadow-sm">
              <Users size={14} />
              {totalPlayers} RANKED PLAYERS
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#c8232c] bg-white px-4 py-1 text-xs font-black uppercase tracking-wider text-black shadow-sm">
              <Radio size={14} className="text-[#d91c24]" />
              UPDATED LIVE
              <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e] shadow-[0_0_6px_rgba(34,197,94,0.8)]" />
            </span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto w-full max-w-[1400px] px-3 pb-10 pt-3.5 sm:px-5 lg:px-6">
        {/* Tabs + Search Bar */}
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5" role="tablist">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.name
              return (
                <button
                  key={tab.name}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tab.name)
                    setSearchQuery('')
                  }}
                  className={`-skew-x-12 cursor-pointer rounded-[6px] px-4 py-2 text-xs font-black uppercase tracking-wider transition-all sm:px-5 ${
                    isActive
                      ? 'border-[1.5px] border-[#8b0000] bg-gradient-to-r from-[#b40e15] to-[#e01e26] text-white shadow-[0_3px_8px_rgba(185,14,22,0.3)]'
                      : 'border-[1.5px] border-neutral-400 bg-white text-neutral-900 shadow-[0_2px_4px_rgba(0,0,0,0.06)] hover:border-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  <span className="flex skew-x-12 items-center gap-2">
                    <Icon size={14} className={isActive ? 'text-white' : 'text-neutral-800'} />
                    <span className="sm:hidden">{tab.short}</span>
                    <span className="hidden sm:inline">{tab.name}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full shrink-0 md:w-[340px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-600"
              size={16}
            />
            <input
              type="text"
              placeholder="Search player or UID..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-lg border-[1.5px] border-[#c8232c] bg-white py-2 pl-9 pr-9 text-sm font-medium text-black shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-colors placeholder:text-neutral-500 focus:border-[#9e0c13] focus:outline-none"
              aria-label="Search players"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-black"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* 2-Column Layout */}
        <div className="grid items-start gap-4 lg:grid-cols-[440px_1fr]">
          {activeTab === 'LOGIN STREAK' ? (
            <>
              {/* Left Column: Rank #1 + How Streaks Work */}
              <div className="space-y-4 self-start lg:sticky lg:top-20">
                {streakChampion ? (
                  <div className="relative overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white p-4 shadow-sm sm:p-5">
                    <CardCornerAccents />

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#8b0000] bg-gradient-to-r from-[#990b12] to-[#d91c24] px-3 py-1 text-xs font-black uppercase tracking-wider text-white shadow-xs">
                        <Trophy size={13} className="text-amber-300" />
                        RANK #1
                      </span>
                      <TierPill
                        tier={streakChampion.tier}
                        rank={streakChampion.rank}
                        variant="champion"
                      />
                    </div>

                    <div className="relative z-10 mt-4 flex items-center gap-3.5">
                      <CrownWatermark className="pointer-events-none absolute -top-2 right-2 h-20 w-24 text-neutral-200/80" />
                      <UserAvatar
                        src={streakChampion.avatar_url}
                        name={streakChampion.name}
                        size="lg"
                        className="h-[74px] w-[74px] shrink-0 !rounded-xl border-2 border-neutral-200 shadow-md"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-sans text-2xl font-black italic uppercase tracking-tight text-black">
                          {streakChampion.name}
                        </h2>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p className="truncate font-mono text-sm font-black text-[#d91c24]">
                            UID: {streakChampion.uid}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopyUid(streakChampion.uid)}
                            className="inline-flex h-5 w-5 items-center justify-center rounded border border-neutral-300 bg-neutral-50 text-neutral-600 transition-colors hover:border-neutral-500 hover:text-black"
                            title="Copy UID"
                            aria-label="Copy UID"
                          >
                            {copiedUid === streakChampion.uid ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-bold text-neutral-600">
                          {streakChampion.guild} · Level {streakChampion.level}
                        </p>
                      </div>
                    </div>

                    <div className="relative z-10 mt-4 grid grid-cols-2 gap-3">
                      <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-neutral-300 bg-[#f8f9fb] px-3.5 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-red-200 bg-red-50 text-[#d91c24]">
                          <Flame size={20} className="fill-[#d91c24]/25" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                            TOTAL LOGINS
                          </p>
                          <p className="text-2xl font-black leading-tight text-black tabular-nums">
                            {streakChampion.logins}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-neutral-300 bg-[#f8f9fb] px-3.5 py-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-red-200 bg-red-50 text-[#d91c24]">
                          <span className="text-xs font-black tracking-tighter">XP</span>
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                            TOTAL XP
                          </p>
                          <p className="text-2xl font-black leading-tight text-black tabular-nums">
                            {streakChampion.xp.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <EmptyChampion label="Login streak data will appear when players start visiting." />
                )}

                {/* How Streaks Work Card */}
                <div className="relative overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white p-4 shadow-sm sm:p-5">
                  <CardCornerAccents />
                  <h3 className="flex items-center gap-2 font-sans text-lg font-black italic uppercase tracking-tight text-black">
                    HOW STREAKS WORK
                    <HelpCircle size={17} className="text-neutral-700" />
                  </h3>

                  <ul className="mt-3 space-y-2 text-xs leading-snug text-neutral-800">
                    <li className="flex items-center gap-3 rounded-lg border border-neutral-300/80 bg-[#f8f9fb] px-3 py-2">
                      <span className="flex h-6 w-7 shrink-0 -skew-x-12 items-center justify-center rounded-[4px] border border-[#8b0000] bg-[#d91c24] text-xs font-black text-white">
                        <span className="skew-x-12">1</span>
                      </span>
                      <Calendar size={16} className="shrink-0 text-neutral-800" />
                      <span className="font-semibold">
                        Visit the arena each day to keep your login streak active.
                      </span>
                    </li>
                    <li className="flex items-center gap-3 rounded-lg border border-neutral-300/80 bg-[#f8f9fb] px-3 py-2">
                      <span className="flex h-6 w-7 shrink-0 -skew-x-12 items-center justify-center rounded-[4px] border border-neutral-400 bg-neutral-200 text-xs font-black text-neutral-800">
                        <span className="skew-x-12">2</span>
                      </span>
                      <Trophy size={16} className="shrink-0 text-neutral-800" />
                      <span className="font-semibold">
                        Compete in verified tournaments and earn XP along the way.
                      </span>
                    </li>
                    <li className="flex items-center gap-3 rounded-lg border border-neutral-300/80 bg-[#f8f9fb] px-3 py-2">
                      <span className="flex h-6 w-7 shrink-0 -skew-x-12 items-center justify-center rounded-[4px] border border-neutral-400 bg-neutral-200 text-xs font-black text-neutral-800">
                        <span className="skew-x-12">3</span>
                      </span>
                      <BarChart2 size={16} className="shrink-0 text-neutral-800" />
                      <span className="font-semibold">
                        The longest active streak holds the top community ranking.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Right Column: Login Streak Rankings */}
              <div className="overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white shadow-sm">
                <div className="flex items-stretch justify-between border-b-2 border-neutral-200 bg-white">
                  <div className="flex items-center gap-2.5 px-4 py-3">
                    <BarChart2 size={18} className="text-[#d91c24]" />
                    <p className="font-sans text-lg font-black italic uppercase tracking-tight text-black">
                      LOGIN STREAK RANKINGS
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-2 bg-gradient-to-r from-[#a60c13] to-[#d91c24] py-3 pl-7 pr-5 text-sm font-black text-white tabular-nums"
                    style={{ clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)' }}
                  >
                    <Users size={15} />
                    <span>{filteredRankings.length}</span>
                  </div>
                </div>

                {filteredRankings.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <p className="text-sm font-black text-black">No players found</p>
                    <p className="mt-1 text-xs font-medium text-neutral-500">
                      Try a different name, UID, or guild.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[580px] divide-y divide-neutral-300/80 overflow-y-auto">
                    {filteredRankings.map((player, index) => {
                      const isFirst = player.rank === '01' || index === 0
                      const displayRank = Number.parseInt(player.rank, 10) || index + 1
                      return (
                        <div
                          key={`${player.rank}-${player.id}-${player.uid}`}
                          className={`flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-neutral-50 ${
                            isFirst ? 'bg-red-50/35' : ''
                          }`}
                        >
                          <div className="flex w-9 shrink-0 items-center justify-center">
                            {isFirst ? (
                              <LaurelRank rank={player.rank} />
                            ) : (
                              <span className="text-[15px] font-black text-neutral-900 tabular-nums">
                                {displayRank}
                              </span>
                            )}
                          </div>

                          <UserAvatar
                            src={player.avatar_url}
                            name={player.name}
                            size="sm"
                            className="h-9 w-9 shrink-0 !rounded-lg border-[1.5px] border-neutral-300"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-black leading-tight text-black">
                                {player.name}
                              </p>
                              <span className="hidden shrink-0 xs:inline-flex">
                                <TierPill tier={player.tier} rank={player.rank} variant="row" />
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-medium leading-tight text-neutral-600">
                              <span className="shrink-0 font-mono">UID {player.uid}</span>
                              <span>·</span>
                              <span className="truncate font-bold">{player.guild}</span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="flex items-center justify-end gap-1 text-sm font-black text-black tabular-nums">
                              <Flame size={14} className="fill-[#d91c24]/25 text-[#d91c24]" />
                              {player.logins}
                            </p>
                            <p className="mt-0.5 text-xs font-bold text-neutral-600 tabular-nums">
                              {player.xp.toLocaleString()} XP
                            </p>
                          </div>

                          <ChevronRight size={16} className="hidden shrink-0 text-neutral-500 sm:block" />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Left Column for GUN GODS / MOVEMENT GODS */}
              <div className="space-y-4 self-start lg:sticky lg:top-20">
                {honorChampion ? (
                  <div className="relative overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white p-4 shadow-sm sm:p-5">
                    <CardCornerAccents />

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#8b0000] bg-gradient-to-r from-[#990b12] to-[#d91c24] px-3 py-1 text-xs font-black uppercase tracking-wider text-white shadow-xs">
                        <Trophy size={13} className="text-amber-300" />
                        RANK #1
                      </span>
                      <TierPill
                        tier={honorChampion.tier}
                        rank={honorChampion.rank || '01'}
                        variant="champion"
                      />
                    </div>

                    <div className="relative z-10 mt-4 flex items-center gap-3.5">
                      <CrownWatermark className="pointer-events-none absolute -top-2 right-2 h-20 w-24 text-neutral-200/80" />
                      <UserAvatar
                        src={honorChampion.avatar_url}
                        name={honorChampion.player_name}
                        size="lg"
                        className="h-[74px] w-[74px] shrink-0 !rounded-xl border-2 border-neutral-200 shadow-md"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-sans text-2xl font-black italic uppercase tracking-tight text-black">
                          {honorChampion.player_name}
                        </h2>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p className="truncate font-mono text-sm font-black text-[#d91c24]">
                            UID: {honorChampion.player_uid}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopyUid(honorChampion.player_uid)}
                            className="inline-flex h-5 w-5 items-center justify-center rounded border border-neutral-300 bg-neutral-50 text-neutral-600 transition-colors hover:border-neutral-500 hover:text-black"
                            title="Copy UID"
                            aria-label="Copy UID"
                          >
                            {copiedUid === honorChampion.player_uid ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="relative z-10 mt-4 rounded-xl border-[1.5px] border-neutral-300 bg-[#f8f9fb] p-3.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                        {activeTab === 'GUN GODS' ? 'GUN SPECIALTY' : 'MOVEMENT STYLE'}
                      </p>
                      <h3 className="mt-1 flex items-center gap-2 text-base font-black text-black">
                        {activeTab === 'GUN GODS' ? (
                          <Crosshair size={17} className="shrink-0 text-[#d91c24]" />
                        ) : (
                          <Zap size={17} className="shrink-0 text-[#2b59ff]" />
                        )}
                        <span className="truncate">{honorChampion.title_name}</span>
                      </h3>
                      {honorChampion.description && (
                        <p className="mt-1.5 text-xs font-medium leading-relaxed text-neutral-600">
                          {honorChampion.description}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <EmptyChampion label="Titles will appear here once the admin awards them." />
                )}

                <div className="relative overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white p-4 shadow-sm sm:p-5">
                  <CardCornerAccents />
                  <h3 className="flex items-center gap-2 font-sans text-lg font-black italic uppercase tracking-tight text-black">
                    {activeTab === 'GUN GODS'
                      ? 'HOW GUN GODS ARE RANKED'
                      : 'HOW MOVEMENT GODS ARE RANKED'}
                    <HelpCircle size={17} className="text-neutral-700" />
                  </h3>

                  <ul className="mt-3 space-y-2 text-xs leading-snug text-neutral-800">
                    <li className="flex items-center gap-3 rounded-lg border border-neutral-300/80 bg-[#f8f9fb] px-3 py-2">
                      <span className="flex h-6 w-7 shrink-0 -skew-x-12 items-center justify-center rounded-[4px] border border-[#8b0000] bg-[#d91c24] text-xs font-black text-white">
                        <span className="skew-x-12">1</span>
                      </span>
                      <span className="font-semibold">
                        Titles are awarded by admins for verified in-game skill.
                      </span>
                    </li>
                    <li className="flex items-center gap-3 rounded-lg border border-neutral-300/80 bg-[#f8f9fb] px-3 py-2">
                      <span className="flex h-6 w-7 shrink-0 -skew-x-12 items-center justify-center rounded-[4px] border border-neutral-400 bg-neutral-200 text-xs font-black text-neutral-800">
                        <span className="skew-x-12">2</span>
                      </span>
                      <span className="font-semibold">
                        Every title includes a specialty and a short performance note.
                      </span>
                    </li>
                    <li className="flex items-center gap-3 rounded-lg border border-neutral-300/80 bg-[#f8f9fb] px-3 py-2">
                      <span className="flex h-6 w-7 shrink-0 -skew-x-12 items-center justify-center rounded-[4px] border border-neutral-400 bg-neutral-200 text-xs font-black text-neutral-800">
                        <span className="skew-x-12">3</span>
                      </span>
                      <span className="font-semibold">
                        Rank #1 is the latest top-ranked title holder in this category.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Right Column for GUN GODS / MOVEMENT GODS */}
              <div className="overflow-hidden rounded-xl border-2 border-[#d91c24] bg-white shadow-sm">
                <div className="flex items-stretch justify-between border-b-2 border-neutral-200 bg-white">
                  <div className="flex items-center gap-2.5 px-4 py-3">
                    <BarChart2 size={18} className="text-[#d91c24]" />
                    <p className="font-sans text-lg font-black italic uppercase tracking-tight text-black">
                      {activeTab === 'GUN GODS' ? 'GUN GODS RANKINGS' : 'MOVEMENT GODS RANKINGS'}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-2 bg-gradient-to-r from-[#a60c13] to-[#d91c24] py-3 pl-7 pr-5 text-sm font-black text-white tabular-nums"
                    style={{ clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)' }}
                  >
                    <Users size={15} />
                    <span>{filteredHonors.length}</span>
                  </div>
                </div>

                {filteredHonors.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <p className="text-sm font-black text-black">No titles awarded yet</p>
                    <p className="mt-1 text-xs font-medium text-neutral-500">
                      The admin can assign titles from the control center.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[580px] divide-y divide-neutral-300/80 overflow-y-auto">
                    {filteredHonors.map((honor, index) => {
                      const rank = honor.rank || String(index + 1).padStart(2, '0')
                      const isFirst = rank === '01' || index === 0
                      const displayRank = Number.parseInt(rank, 10) || index + 1
                      return (
                        <div
                          key={honor.id || `${honor.player_uid}-${index}`}
                          className={`flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-neutral-50 ${
                            isFirst ? 'bg-red-50/35' : ''
                          }`}
                        >
                          <div className="flex w-9 shrink-0 items-center justify-center pt-1">
                            {isFirst ? (
                              <LaurelRank rank={rank} />
                            ) : (
                              <span className="text-[15px] font-black text-neutral-900 tabular-nums">
                                {displayRank}
                              </span>
                            )}
                          </div>

                          <UserAvatar
                            src={honor.avatar_url}
                            name={honor.player_name}
                            size="sm"
                            className="h-9 w-9 shrink-0 !rounded-lg border-[1.5px] border-neutral-300"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-black leading-tight text-black">
                                {honor.player_name}
                              </p>
                              <span className="hidden shrink-0 xs:inline-flex">
                                <TierPill tier={honor.tier} rank={rank} variant="row" />
                              </span>
                            </div>
                            <p className="mt-0.5 font-mono text-xs font-medium leading-tight text-neutral-600">
                              UID {honor.player_uid}
                            </p>
                            <div className="mt-1.5 rounded-lg border border-neutral-300 bg-[#f8f9fb] px-3 py-1.5">
                              <p className="flex items-center gap-1.5 text-xs font-black text-[#d91c24]">
                                {activeTab === 'GUN GODS' ? (
                                  <Crosshair size={12} className="shrink-0" />
                                ) : (
                                  <Zap size={12} className="shrink-0 text-[#2b59ff]" />
                                )}
                                <span className="truncate">{honor.title_name}</span>
                              </p>
                              {honor.description && (
                                <p className="mt-0.5 line-clamp-2 text-xs font-medium leading-snug text-neutral-600">
                                  {honor.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer CTA bar */}
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-xl border-[1.5px] border-neutral-300 bg-white px-5 py-3.5 shadow-2xs sm:flex-row sm:items-center">
          <p className="text-xs font-semibold text-neutral-700">
            Rankings update as players visit, compete, and earn verified titles.
          </p>
          <a
            href="/achievements"
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border-[1.5px] border-neutral-400 bg-white px-4 py-2 text-xs font-black uppercase tracking-wider text-black transition-colors hover:border-[#d91c24] hover:text-[#d91c24]"
          >
            View achievements
            <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </SitePage>
  )
}
