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
      <div className="site-container pb-12 pt-14 sm:pb-20 sm:pt-20 lg:pb-28">
        <PageHeader
          kicker="Live arena"
          title={
            <>
              Live intel &amp; <span className="text-brand-bright">standings</span>
            </>
          }
          description="Live broadcast, current points table, and registered squad list — updated each match."
          meta={
            <>
              <span className="badge badge-brand">
                <span className="live-dot" aria-hidden="true" />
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
            title={
              <>
                Live <span className="text-brand-bright">points table</span>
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
        <section className="section-sm border-t border-line-subtle">
          <SectionHeader
            kicker="Community broadcast"
            title={
              <>
                Livestream <span className="text-brand-bright">arena</span>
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

          <div className="grid gap-3.5 sm:gap-5 lg:grid-cols-[1.55fr_1fr]">
            <div className="relative min-h-[240px] overflow-hidden rounded-xl border border-line bg-surface sm:min-h-[420px]">
              <img
                src="/images/stream-preview.jpg"
                alt="ELITE Kannada live broadcast preview"
                className="absolute inset-0 h-full w-full object-cover opacity-55"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

              <div className="relative flex min-h-[240px] flex-col justify-between p-3.5 sm:min-h-[420px] sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="badge badge-brand">
                    <span className="live-dot" aria-hidden="true" />
                    Live broadcast
                  </span>
                  <span className="badge border-white/15 bg-black/40 text-white/85">
                    <Users size={12} />
                    1,248 watching
                  </span>
                </div>

                <div>
                  <p className="flex items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-brand-bright">
                    <Video size={13} />
                    Free Fire custom room #104
                  </p>
                  <h2 className="mt-1.5 sm:mt-2 max-w-xl text-lg font-bold tracking-tight text-white sm:text-4xl">
                    ELITE Guild War <span className="text-brand-bright">Finals</span>
                  </h2>
                  <p className="mt-1 sm:mt-2 text-[11px] sm:text-xs text-white/65">
                    Bermuda · Squad · Best of 3 · Official casters
                  </p>

                  <div className="mt-3.5 sm:mt-6 flex flex-wrap gap-2 sm:gap-2.5">
                    <button type="button" className="btn-primary btn-sm sm:!min-h-[2.75rem] sm:!px-[1.35rem]">
                      <Play size={14} fill="currentColor" />
                      Watch livestream
                    </button>
                    <button type="button" className="btn-secondary btn-sm sm:!min-h-[2.75rem] sm:!px-[1.25rem] border-white/15 bg-black/35 text-white hover:bg-black/50">
                      Chat room
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="card flex flex-col justify-between p-3.5 sm:p-6">
              <div>
                <div className="flex items-center justify-between border-b border-line-subtle pb-2.5 sm:pb-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
                    Stream intel
                  </p>
                  <span className="badge badge-brand">
                    <span className="live-dot" aria-hidden="true" />
                    Active
                  </span>
                </div>

                <dl className="mt-3 sm:mt-4 space-y-2 sm:space-y-3.5 text-xs sm:text-sm">
                  {[
                    ['Channel', 'ELITE ಕನ್ನಡಿಗ'],
                    ['Status', 'Standby'],
                    ['Stream XP pool', 'Active'],
                    ['Server', 'India / Karnataka'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3">
                      <dt className="text-ink-subtle">{label}</dt>
                      <dd className="text-right font-medium text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-4 sm:mt-6 flex items-start gap-2.5 rounded-lg border border-brand-border bg-brand-muted p-2.5 sm:p-3.5">
                <Sparkles size={15} className="mt-0.5 shrink-0 text-brand-bright" />
                <p className="text-[11px] sm:text-xs leading-relaxed text-ink-muted">
                  Watch 15 minutes of the stream to unlock the Stream XP badge.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Clips */}
        <section className="section-sm border-t border-line-subtle">
          <SectionHeader
            kicker="Community clips"
            title="Recent highlights"
            description="The best plays, clutches, and finishes from the community."
          />

          {clips.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">No community clips published yet</p>
              <p className="mt-1 text-xs text-ink-muted">
                Approved highlights and clutches will appear here once submitted.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">
              {clips.map((clip: any) => (
                <article
                  key={clip.id || clip.title}
                  className="clip-card group relative flex min-h-[120px] flex-col justify-between overflow-hidden border border-line bg-gradient-to-br from-brand-muted via-surface-2 to-canvas p-3.5 transition-colors hover:border-line-strong sm:min-h-[190px] sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="badge border-white/15 bg-black/30 text-white/85">
                      {clip.title}
                    </span>
                    <span className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-black/35 text-white transition-colors group-hover:border-brand group-hover:bg-brand">
                      <Play size={14} fill="currentColor" className="ml-0.5" />
                    </span>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-ink">{clip.player_name || 'Player'}</p>
                    <p className="mt-1 text-xs font-medium uppercase tracking-[0.1em] text-ink-subtle">
                      Community highlight
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </SitePage>
  )
}
