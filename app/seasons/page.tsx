'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Crown, Shield, Trophy } from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { CategoryMarker } from '../../components/ui/editorial'
import type { HomeBanner, Tournament } from '../../lib/types'
import { fetchCompletedSeasons, fetchHomeBanners } from '../../lib/supabase'
import { toSeasonSlug } from '../../lib/utils'

export default function SeasonsArchivePage() {
  const [seasons, setSeasons] = useState<Tournament[]>([])
  const [banners, setBanners] = useState<HomeBanner[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [seasonList, bannerList] = await Promise.all([
          fetchCompletedSeasons(),
          fetchHomeBanners(false),
        ])
        if (!active) return
        setSeasons(seasonList)
        setBanners(bannerList)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  return (
    <SitePage>
      <section className="pb-16 pt-4 sm:pt-8">
        <div className="site-container">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink pb-6">
            <div>
              <CategoryMarker accent="red">Championship Hall</CategoryMarker>
              <h1 className="mt-2 text-[36px] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink sm:text-[54px]">
                All <span className="text-brand-red">Seasons</span>
              </h1>
              <p className="mt-2 max-w-xl text-base text-muted">
                Complete archive of ELITE ಕನ್ನಡಿಗ championship winners, banners, and top 2 squads.
              </p>
            </div>
            <Link href="/" className="btn-secondary btn-sm">
              <ArrowLeft size={15} />
              <span>Back to Home</span>
            </Link>
          </div>

          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-72 animate-pulse border border-rule bg-surface" />
              ))}
            </div>
          ) : seasons.length === 0 ? (
            <div className="border border-rule bg-surface p-10 text-center">
              <p className="text-lg font-bold text-ink">No completed seasons yet</p>
              <p className="mt-2 text-sm text-muted">
                Completed tournament seasons will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {seasons.map((season) => {
                const slug = toSeasonSlug(season.title || season.slug || season.id)
                const linkedBanner = banners.find((b) => {
                  const link = (b.link_url || '').trim().toLowerCase().replace(/\/+$/, '')
                  return (
                    link === `/seasons/${slug}` ||
                    link === `/seasons/${(season.slug || '').toLowerCase()}` ||
                    link === `/seasons/${season.id.toLowerCase()}`
                  )
                })
                const thumb = linkedBanner?.image_url || season.champions_image_url
                const sorted = [...(season.top_3_teams || [])].sort(
                  (a, b) => (a.rank || 99) - (b.rank || 99)
                )
                const first = sorted[0]
                const second = sorted[1]

                return (
                  <Link
                    key={season.id}
                    href={`/seasons/${slug}`}
                    className="group flex flex-col justify-between border border-ink bg-paper transition-colors hover:bg-surface"
                  >
                    <div>
                      <div className="aspect-[2/1] w-full overflow-hidden border-b border-ink bg-surface">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={season.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-ink text-paper">
                            <Trophy size={32} className="text-brand-red" />
                          </div>
                        )}
                      </div>

                      <div className="p-5">
                        <p className="text-xs font-bold uppercase tracking-[0.08em] text-cobalt">
                          {season.game_mode || 'CS SQUAD BATTLE'} · {season.map || 'BERMUDA'}
                        </p>
                        <h2 className="mt-1 text-2xl font-extrabold text-ink">
                          {season.title}
                        </h2>

                        <div className="mt-4 space-y-2 border-t border-rule pt-3 text-sm">
                          {first && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-bold text-brand-red">
                                <Crown size={14} /> 1st
                              </span>
                              <span className="truncate font-extrabold text-ink">
                                {first.team_name}
                              </span>
                            </div>
                          )}
                          {second && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-bold text-cobalt">
                                <Shield size={14} /> 2nd
                              </span>
                              <span className="truncate font-bold text-ink">
                                {second.team_name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-rule px-5 py-3.5 text-sm font-bold text-ink">
                      <span>Open season winners</span>
                      <ArrowRight
                        size={15}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </SitePage>
  )
}
