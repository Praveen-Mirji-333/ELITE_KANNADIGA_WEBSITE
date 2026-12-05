'use client'

import { useEffect, useState } from 'react'
import { ChevronRight, Play, Radio, Sparkles, Trophy, Users, Video } from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { SectionHeader } from '../../components/layout/SectionHeader'
import { LiveTournamentSection } from '../../components/dashboard/LiveTournamentSection'
import { fetchCommunityClips, getUserProfile, supabase } from '../../lib/supabase'
import type { CommunityClip, Profile } from '../../lib/types'

export default function LivePage() {
  const [userProfile, setUserProfile] = useState<Profile | null>(null)
  const [clips, setClips] = useState<CommunityClip[]>([])

  const loadUser = async () => {
    try {
      setUserProfile(await getUserProfile())
    } catch {
      setUserProfile(null)
    }
  }

  useEffect(() => {
    loadUser()
    fetchCommunityClips().then(setClips).catch(() => setClips([]))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => loadUser())
    return () => subscription.unsubscribe()
  }, [])

  return (
    <SitePage>
      <div className="site-container pb-16 sm:pb-24">
        <PageHeader
          kicker="Live arena"
          accent="red"
          title={
            <>
              Live intel &amp; <span className="text-brand-red">standings</span>
            </>
          }
          description="Live broadcast, current points table, and registered squad list — updated each match."
          meta={
            <>
              <span className="badge badge-brand">
                <span className="h-2 w-2 bg-paper" aria-hidden="true" />
                Live now
              </span>
              <span className="badge">Official broadcast</span>
            </>
          }
        />

        {/* Live points table */}
        <section id="live-points" className="section-sm">
          <SectionHeader
            kicker="Tournament league"
            accent="red"
            title={
              <>
                Live <span className="text-brand-red">points table</span>
              </>
            }
            description="Live points, rounds-lost tie-breakers, and squad rosters for the featured tournament selected by the admin."
            action={
              <span className="badge">
                <Trophy size={12} />
                Verified standings
              </span>
            }
          />

          <LiveTournamentSection
            currentUserProfile={userProfile}
            onProfileUpdated={loadUser}
          />
        </section>

        {/* Broadcast */}
        <section className="section-sm border-t border-rule">
          <SectionHeader
            kicker="Community broadcast"
            accent="cobalt"
            title={
              <>
                Livestream <span className="text-cobalt">arena</span>
              </>
            }
            description="The official ELITE ಕನ್ನಡಿಗ stream, live giveaways, and viewer rewards."
            action={
              <span className="badge">
                <Radio size={12} />
                1,248 watching
              </span>
            }
          />

          <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
            <div className="hero-frame flex flex-col bg-paper">
              <div className="relative min-h-[200px] w-full overflow-hidden bg-ink sm:min-h-[260px]">
                <img
                  src="/images/stream-preview.jpg"
                  alt="ELITE Kannada live broadcast preview"
                  className="h-full w-full object-cover opacity-80"
                  loading="lazy"
                />
                <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5">
                  <span className="badge badge-brand">
                    <span className="h-2 w-2 bg-paper" aria-hidden="true" />
                    Live broadcast
                  </span>
                  <span className="badge border-ink bg-paper text-ink">
                    <Users size={12} />
                    1,248 watching
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between border-t border-ink bg-ink p-5 text-paper sm:p-7">
                <div>
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-red">
                    <Video size={14} />
                    Free Fire custom room #104
                  </p>
                  <h2 className="mt-2 max-w-xl font-sans text-2xl font-bold tracking-tight text-paper sm:text-3xl">
                    ELITE Guild War Finals
                  </h2>
                  <p className="mt-2 text-sm text-paper/75">
                    Bermuda · Squad · Best of 3 · Official casters
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="https://www.youtube.com/@elite-kannadiga"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-brand"
                  >
                    <Play size={14} fill="currentColor" />
                    Watch livestream
                  </a>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-paper bg-ink px-5 py-2.5 text-[14px] font-medium text-paper transition-colors hover:bg-paper hover:text-ink"
                  >
                    Chat room
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-ink bg-paper p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between border-b border-ink pb-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    Stream intel
                  </p>
                  <span className="badge badge-brand">
                    <span className="h-2 w-2 bg-paper" aria-hidden="true" />
                    Active
                  </span>
                </div>

                <dl className="mt-2 divide-y divide-rule text-sm">
                  {[
                    ['Channel', 'ELITE ಕನ್ನಡಿಗ'],
                    ['Status', 'Standby'],
                    ['Stream XP pool', 'Active'],
                    ['Server', 'India / Karnataka'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-muted">{label}</dt>
                      <dd className="text-right font-semibold text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-6 flex items-start gap-3 border border-ink bg-cobalt p-4 text-paper">
                <Sparkles size={16} className="mt-0.5 shrink-0 text-paper" />
                <p className="text-xs leading-relaxed text-paper">
                  Watch 15 minutes of the stream to unlock the Stream XP badge.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Clips */}
        <section className="section-sm border-t border-rule">
          <SectionHeader
            kicker="Community clips"
            accent="black"
            title="Recent highlights"
            description="The best plays, clutches, and finishes from the community."
          />

          {clips.length === 0 ? (
            <div className="border border-rule bg-surface px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">No community clips published yet</p>
              <p className="mt-1 text-xs text-muted">
                Approved highlights and clutches will appear here once submitted.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">
              {clips.map((clip: CommunityClip, idx: number) => {
                const variant = idx % 3
                const cardClass =
                  variant === 0
                    ? 'border border-ink bg-ink text-paper'
                    : variant === 1
                      ? 'border border-ink bg-cobalt text-paper'
                      : 'border border-ink border-t-4 border-t-brand-red bg-paper text-ink'
                const badgeClass =
                  variant === 2
                    ? 'badge border-ink bg-surface text-ink'
                    : 'badge border-paper/40 bg-ink text-paper'
                const subClass = variant === 2 ? 'text-muted' : 'text-paper/75'
                const playClass =
                  variant === 2
                    ? 'border border-ink bg-brand-red text-paper group-hover:bg-ink'
                    : 'border border-paper/40 bg-ink text-paper group-hover:bg-paper group-hover:text-ink'

                return (
                  <article
                    key={clip.id || clip.title}
                    className={`group flex min-h-[168px] flex-col justify-between p-5 transition-colors sm:min-h-[196px] sm:p-6 ${cardClass}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className={badgeClass}>{clip.title}</span>
                      <span className={`grid h-10 w-10 shrink-0 place-items-center transition-colors ${playClass}`}>
                        <Play size={14} fill="currentColor" className="ml-0.5" />
                      </span>
                    </div>
                    <div className="pt-6">
                      <p className="text-lg font-bold tracking-tight">{clip.player_name || 'Player'}</p>
                      <p className={`mt-1 text-xs font-semibold uppercase tracking-[0.1em] ${subClass}`}>
                        Community highlight
                      </p>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </SitePage>
  )
}
