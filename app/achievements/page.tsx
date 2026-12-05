'use client'

import { useEffect, useState } from 'react'
import { Shield, Sparkles, Trophy } from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { fetchAchievements } from '../../lib/supabase'
import type { Achievement } from '../../lib/types'
import { UserAvatar } from '../../components/ui/UserAvatar'

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        setAchievements(await fetchAchievements())
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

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
