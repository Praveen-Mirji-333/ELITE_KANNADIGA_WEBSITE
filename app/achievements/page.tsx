'use client'

import { useCallback, useEffect, useState } from 'react'
import { Shield, Sparkles, Trophy } from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import {
  fetchAchievements,
  fetchAllGuilds,
  fetchGuildHallOfFame,
  fetchGuildWithMembers,
  getUserProfile,
} from '../../lib/supabase'
import type {
  Achievement,
  Guild,
  GuildHallOfFameEntry,
  GuildMember,
  Profile,
} from '../../lib/types'
import { UserAvatar } from '../../components/ui/UserAvatar'
import { EliteHallOfFameSection } from '../../components/guilds/EliteHallOfFameSection'

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [loading, setLoading] = useState(true)
  const [allGuilds, setAllGuilds] = useState<Guild[]>([])
  const [selectedGuildId, setSelectedGuildId] = useState('')
  const [selectedGuildName, setSelectedGuildName] = useState('ELITE ARMY')
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([])
  const [hallOfFameEntries, setHallOfFameEntries] = useState<GuildHallOfFameEntry[]>([])
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)

  const loadHallOfFame = useCallback(async (guildId: string) => {
    if (!guildId) return
    const [guildData, hofList] = await Promise.all([
      fetchGuildWithMembers(guildId),
      fetchGuildHallOfFame(guildId),
    ])
    setSelectedGuildName(guildData?.guild?.name || 'ELITE ARMY')
    setGuildMembers(guildData?.members || [])
    setHallOfFameEntries(hofList || [])
  }, [])

  useEffect(() => {
    async function load() {
      try {
        const [achList, prof, guildsList] = await Promise.all([
          fetchAchievements(),
          getUserProfile(),
          fetchAllGuilds(),
        ])
        setAchievements(achList)
        setCurrentUserProfile(prof)
        setIsAdmin(prof?.role === 'admin')
        setAllGuilds(guildsList || [])

        const initialGuildId = guildsList?.[0]?.id || ''
        if (initialGuildId) {
          setSelectedGuildId(initialGuildId)
          await loadHallOfFame(initialGuildId)
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [loadHallOfFame])

  useEffect(() => {
    if (!selectedGuildId || typeof window === 'undefined') return
    const handleRefresh = () => {
      void loadHallOfFame(selectedGuildId)
    }
    window.addEventListener('guild_hall_of_fame_updated', handleRefresh)
    return () => {
      window.removeEventListener('guild_hall_of_fame_updated', handleRefresh)
    }
  }, [selectedGuildId, loadHallOfFame])

  const handleSelectGuild = async (nextGuildId: string) => {
    setSelectedGuildId(nextGuildId)
    await loadHallOfFame(nextGuildId)
  }

  return (
    <SitePage>
      <div className="site-container pb-16 sm:pb-24">
        <PageHeader
          align="center"
          kicker="Hall of fame"
          accent="cobalt"
          title={
            <>
              Legacy <span className="text-brand-red">achievements</span>
            </>
          }
          description="Unlock achievement cards by competing in tournaments, maintaining login streaks, and taking part in live community activities."
          meta={
            <>
              <span className="badge badge-ink">
                {achievements.length} {achievements.length === 1 ? 'badge' : 'badges'}
              </span>
              <span className="badge">Verified unlocks</span>
            </>
          }
        />

        {/* Guild Switcher (if multiple guilds exist) + ELITE Hall of Fame Showcase */}
        {allGuilds.length > 1 && (
          <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted">
              Hall of Fame Guild:
            </label>
            <select
              value={selectedGuildId}
              onChange={(e) => handleSelectGuild(e.target.value)}
              className="field w-auto min-w-[200px] text-xs font-bold"
              aria-label="Select guild for Hall of Fame"
            >
              {allGuilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <EliteHallOfFameSection
          guildId={selectedGuildId}
          guildName={selectedGuildName}
          entries={hallOfFameEntries}
          guildMembers={guildMembers}
          currentUserProfile={currentUserProfile}
          isAdmin={isAdmin}
          onUpdated={() => loadHallOfFame(selectedGuildId)}
        />

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-64 animate-pulse border border-rule bg-surface" />
            ))}
          </div>
        ) : achievements.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-rule bg-surface px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center border border-ink bg-paper text-ink">
              <Trophy size={22} />
            </span>
            <h2 className="mt-4 text-base font-bold text-ink">No achievements published</h2>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Badges will appear here as the community unlocks them.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5">
            {achievements.map((achievement) => {
              const isLegendary = achievement.rarity === 'LEGENDARY'
              const isEpic = achievement.rarity === 'EPIC'

              return (
                <article
                  key={achievement.id}
                  className={`flex flex-col border p-5 transition-colors sm:p-6 ${
                    isLegendary
                      ? 'border-ink bg-cobalt text-paper'
                      : isEpic
                        ? 'border-ink border-t-4 border-t-brand-red bg-paper text-ink'
                        : 'border-rule bg-paper text-ink hover:border-ink'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden border ${
                        isLegendary
                          ? 'border-paper/40 bg-ink text-paper'
                          : 'border-ink bg-surface text-ink'
                      }`}
                    >
                      {achievement.icon_url ? (
                        <img
                          src={achievement.icon_url}
                          alt=""
                          className="h-7 w-7 object-contain"
                        />
                      ) : (
                        <Shield size={20} />
                      )}
                    </span>
                    <span
                      className={`badge ${
                        isLegendary
                          ? 'border-paper/50 bg-ink text-paper'
                          : isEpic
                            ? 'badge-brand'
                            : 'badge-ink'
                      }`}
                    >
                      {achievement.rarity}
                    </span>
                  </div>

                  <h2
                    className={`mt-5 text-lg font-bold tracking-tight ${
                      isLegendary ? 'text-paper' : 'text-ink'
                    }`}
                  >
                    {achievement.name}
                  </h2>

                  {(achievement.player_name || achievement.player_uid) && (
                    <div
                      className={`mt-3 flex items-center gap-2.5 border p-2.5 ${
                        isLegendary
                          ? 'border-paper/30 bg-ink/25'
                          : 'border-rule bg-surface'
                      }`}
                    >
                      <UserAvatar
                        src={achievement.avatar_url}
                        name={achievement.player_name}
                        size="sm"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        {achievement.player_name && (
                          <p
                            className={`truncate text-xs font-bold ${
                              isLegendary ? 'text-paper' : 'text-ink'
                            }`}
                          >
                            {achievement.player_name}
                          </p>
                        )}
                        {achievement.player_uid && (
                          <p
                            className={`truncate font-mono text-[11px] ${
                              isLegendary ? 'text-paper/80' : 'text-cobalt'
                            }`}
                          >
                            UID {achievement.player_uid}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <p
                    className={`mt-3 text-xs leading-relaxed ${
                      isLegendary ? 'text-paper/85' : 'text-muted'
                    }`}
                  >
                    {achievement.description}
                  </p>

                  <div
                    className={`mt-auto flex items-center justify-between border-t pt-4 ${
                      isLegendary ? 'border-paper/25' : 'border-rule'
                    }`}
                  >
                    <span
                      className={`flex items-center gap-1.5 text-xs font-bold ${
                        isLegendary ? 'text-paper' : 'text-brand-red'
                      }`}
                    >
                      <Sparkles size={14} />
                      +{achievement.xp_reward} XP
                    </span>
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${
                        isLegendary ? 'text-paper/75' : 'text-muted'
                      }`}
                    >
                      Active badge
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </SitePage>
  )
}
