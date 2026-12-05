'use client'

import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Crosshair,
  Flame,
  Search,
  Trophy,
  X,
  Zap,
} from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { AntonBadge } from '../../components/ui/editorial'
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

function TierBadge({ tier, rank }: { tier?: string; rank?: string }) {
  const label =
    rank === '01' || tier === 'ELITE MASTER'
      ? 'Elite Master'
      : rank === '02' || tier === 'ELITE HEROIC'
        ? 'Elite Heroic'
        : rank === '03' || tier === 'PLATINUM'
          ? 'Platinum'
          : rank === '04' || tier === 'GOLD'
            ? 'Gold'
            : rank === '05' || tier === 'SILVER'
              ? 'Silver'
              : 'Bronze'

  const isTop = label === 'Elite Master'
  const isSecond = label === 'Elite Heroic'

  return (
    <span
      className={`badge ${
        isTop ? 'badge-brand' : isSecond ? 'badge-cobalt' : ''
      }`}
    >
      {label}
    </span>
  )
}

function EmptyChampion({ label }: { label: string }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center border border-ink bg-surface p-6 text-center">
      <span className="grid h-12 w-12 place-items-center border border-ink bg-paper text-ink">
        <Trophy size={22} />
      </span>
      <p className="mt-4 text-sm font-bold text-ink">No champion yet</p>
      <p className="mt-1 max-w-xs text-xs text-muted">{label}</p>
    </div>
  )
}

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('LOGIN STREAK')
  const [rankings, setRankings] = useState<LeaderboardPlayer[]>([])
  const [honors, setHonors] = useState<PlayerHonor[]>([])
  const [searchQuery, setSearchQuery] = useState('')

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
    <SitePage>
      <div className="site-container pb-16 sm:pb-24">
        <PageHeader
          align="center"
          kicker="Elite standings"
          accent="red"
          title={
            <>
              Community <span className="text-brand-red">leaderboard</span>
            </>
          }
          description={description}
          meta={
            <>
              <span className="badge badge-ink">{totalPlayers} ranked players</span>
              <span className="badge">Updated live</span>
            </>
          }
        />

        {/* Tabs + search */}
        <div className="mb-6 flex flex-col gap-3 border-y border-rule py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2" role="tablist">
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
                  className={isActive ? 'chip-active' : 'chip'}
                >
                  <Icon size={14} className="hidden shrink-0 sm:block" />
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.name}</span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full shrink-0 md:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              size={16}
            />
            <input
              type="text"
              placeholder="Search player or UID..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="field pl-9 pr-9 text-sm"
              aria-label="Search players"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center border border-transparent text-muted transition-colors hover:border-ink hover:bg-surface hover:text-ink"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[0.85fr_1.15fr] 2xl:grid-cols-[0.8fr_1.2fr]">
          {activeTab === 'LOGIN STREAK' ? (
            <>
              {streakChampion ? (
                <div className="space-y-5 self-start lg:sticky lg:top-28">
                  <div className="hero-frame bg-paper p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge badge-brand">
                        <Trophy size={12} />
                        Rank #1
                      </span>
                      <TierBadge tier={streakChampion.tier} rank={streakChampion.rank} />
                    </div>

                    <div className="mt-5 flex items-center gap-4">
                      <UserAvatar
                        src={streakChampion.avatar_url}
                        name={streakChampion.name}
                        size="lg"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate font-sans text-xl font-bold tracking-tight text-ink sm:text-2xl">
                          {streakChampion.name}
                        </h2>
                        <p className="mt-0.5 truncate font-mono text-xs font-semibold text-cobalt">
                          UID: {streakChampion.uid}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {streakChampion.guild} · Level {streakChampion.level}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-4 border-t border-rule pt-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                          Total logins
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xl font-bold tracking-tight text-ink tabular-nums">
                          <Flame size={16} className="text-brand-red" />
                          {streakChampion.logins}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                          Total XP
                        </p>
                        <p className="mt-1 text-xl font-bold tracking-tight text-ink tabular-nums">
                          {streakChampion.xp.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border border-ink bg-paper p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                      How streaks work
                    </p>
                    <ul className="mt-4 space-y-3 text-xs leading-relaxed text-muted">
                      <li className="flex items-start gap-3">
                        <AntonBadge variant="red" size="sm">
                          1
                        </AntonBadge>
                        <span>Visit the arena each day to keep your login streak active.</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <AntonBadge variant="cobalt" size="sm">
                          2
                        </AntonBadge>
                        <span>Compete in verified tournaments and earn XP along the way.</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <AntonBadge variant="black" size="sm">
                          3
                        </AntonBadge>
                        <span>The longest active streak holds the top community ranking.</span>
                      </li>
                    </ul>
                  </div>
                </div>
              ) : (
                <EmptyChampion label="Login streak data will appear when players start visiting." />
              )}

              <div className="border border-ink bg-paper">
                <div className="flex items-center justify-between border-b border-ink bg-surface px-5 py-3">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink">
                    Login streak rankings
                  </p>
                  <span className="text-xs font-bold text-muted tabular-nums">
                    {filteredRankings.length}
                  </span>
                </div>

                {filteredRankings.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm font-bold text-ink">No players found</p>
                    <p className="mt-1 text-xs text-muted">
                      Try a different name, UID, or guild.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[640px] divide-y divide-rule overflow-y-auto">
                    {filteredRankings.map((player) => {
                      const isFirst = player.rank === '01'
                      const isSecond = player.rank === '02'
                      return (
                        <div
                          key={`${player.rank}-${player.id}-${player.uid}`}
                          className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface sm:px-5 ${
                            isFirst ? 'border-l-4 border-l-brand-red bg-surface' : ''
                          }`}
                        >
                          <AntonBadge
                            variant={isFirst ? 'red' : isSecond ? 'cobalt' : 'surface'}
                            size="sm"
                          >
                            {player.rank}
                          </AntonBadge>
                          <UserAvatar
                            src={player.avatar_url}
                            name={player.name}
                            size="sm"
                            className="shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-bold text-ink leading-tight">
                                {player.name}
                              </p>
                              <span className="hidden xs:inline-flex shrink-0">
                                <TierBadge tier={player.tier} rank={player.rank} />
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs leading-tight">
                              <span className="shrink-0 font-mono text-cobalt">
                                UID {player.uid}
                              </span>
                              <span className="text-muted">·</span>
                              <span className="truncate text-muted">{player.guild}</span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="flex items-center justify-end gap-1 text-sm font-bold text-ink tabular-nums">
                              <Flame size={12} className="text-brand-red" />
                              {player.logins}
                            </p>
                            <p className="mt-0.5 text-xs text-muted tabular-nums">
                              {player.xp.toLocaleString()} XP
                            </p>
                          </div>
                          <ChevronRight size={14} className="hidden shrink-0 text-muted sm:block" />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {honorChampion ? (
                <div className="space-y-5 self-start lg:sticky lg:top-28">
                  <div className="hero-frame bg-paper p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge badge-brand">
                        <Trophy size={12} />
                        Rank #1
                      </span>
                      <TierBadge tier={honorChampion.tier} rank={honorChampion.rank || '01'} />
                    </div>

                    <div className="mt-5 flex items-center gap-4">
                      <UserAvatar
                        src={honorChampion.avatar_url}
                        name={honorChampion.player_name}
                        size="lg"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate font-sans text-xl font-bold tracking-tight text-ink sm:text-2xl">
                          {honorChampion.player_name}
                        </h2>
                        <p className="mt-0.5 truncate font-mono text-xs font-semibold text-cobalt">
                          UID: {honorChampion.player_uid}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-rule pt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                        {activeTab === 'GUN GODS' ? 'Gun specialty' : 'Movement style'}
                      </p>
                      <h3 className="mt-1.5 flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
                        {activeTab === 'GUN GODS' ? (
                          <Crosshair size={18} className="shrink-0 text-brand-red" />
                        ) : (
                          <Zap size={18} className="shrink-0 text-cobalt" />
                        )}
                        <span className="truncate">{honorChampion.title_name}</span>
                      </h3>
                      {honorChampion.description && (
                        <p className="mt-3 border border-rule bg-surface p-3.5 text-xs leading-relaxed text-muted">
                          {honorChampion.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="border border-ink bg-paper p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                      {activeTab === 'GUN GODS'
                        ? 'How Gun Gods are ranked'
                        : 'How Movement Gods are ranked'}
                    </p>
                    <ul className="mt-4 space-y-3 text-xs leading-relaxed text-muted">
                      <li className="flex items-start gap-3">
                        <AntonBadge variant="red" size="sm">
                          1
                        </AntonBadge>
                        <span>Titles are awarded by admins for verified in-game skill.</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <AntonBadge variant="cobalt" size="sm">
                          2
                        </AntonBadge>
                        <span>Every title includes a specialty and a short performance note.</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <AntonBadge variant="black" size="sm">
                          3
                        </AntonBadge>
                        <span>Rank #1 is the latest top-ranked title holder in this category.</span>
                      </li>
                    </ul>
                  </div>
                </div>
              ) : (
                <EmptyChampion label="Titles will appear here once the admin awards them." />
              )}

              <div className="border border-ink bg-paper">
                <div className="flex items-center justify-between border-b border-ink bg-surface px-5 py-3">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink">
                    {activeTab === 'GUN GODS' ? 'Gun Gods' : 'Movement Gods'}
                  </p>
                  <span className="text-xs font-bold text-muted tabular-nums">
                    {filteredHonors.length}
                  </span>
                </div>

                {filteredHonors.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm font-bold text-ink">No titles awarded yet</p>
                    <p className="mt-1 text-xs text-muted">
                      The admin can assign titles from the control center.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[640px] divide-y divide-rule overflow-y-auto">
                    {filteredHonors.map((honor, index) => {
                      const rank = honor.rank || String(index + 1).padStart(2, '0')
                      const isFirst = rank === '01'
                      const isSecond = rank === '02'
                      return (
                        <div
                          key={honor.id || `${honor.player_uid}-${index}`}
                          className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface sm:px-5 ${
                            isFirst ? 'border-l-4 border-l-brand-red bg-surface' : ''
                          }`}
                        >
                          <AntonBadge
                            variant={isFirst ? 'red' : isSecond ? 'cobalt' : 'surface'}
                            size="sm"
                          >
                            {rank}
                          </AntonBadge>
                          <UserAvatar
                            src={honor.avatar_url}
                            name={honor.player_name}
                            size="sm"
                            className="shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-bold text-ink leading-tight">
                                {honor.player_name}
                              </p>
                              <span className="hidden xs:inline-flex shrink-0">
                                <TierBadge tier={honor.tier} rank={rank} />
                              </span>
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-cobalt leading-tight">
                              UID {honor.player_uid}
                            </p>
                            <div className="mt-2 border border-rule bg-surface px-3 py-2">
                              <p className="flex items-center gap-1.5 text-xs font-bold text-brand-red">
                                {activeTab === 'GUN GODS' ? (
                                  <Crosshair size={12} className="shrink-0" />
                                ) : (
                                  <Zap size={12} className="shrink-0 text-cobalt" />
                                )}
                                <span className="truncate">{honor.title_name}</span>
                              </p>
                              {honor.description && (
                                <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted">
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

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border border-ink bg-surface px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs font-medium text-muted">
            Rankings update as players visit, compete, and earn verified titles.
          </p>
          <a href="/achievements" className="btn-secondary btn-sm shrink-0">
            View achievements
            <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </SitePage>
  )
}
