'use client'

import { Award, Crown, Shield, Settings } from 'lucide-react'
import type { GuildHallOfFameEntry } from '../../lib/types'

interface EliteHallOfFameSectionProps {
  guildName: string
  entries: GuildHallOfFameEntry[]
  isAdmin?: boolean
  onManage?: () => void
}

export function EliteHallOfFameSection({
  guildName,
  entries,
  isAdmin = false,
  onManage,
}: EliteHallOfFameSectionProps) {
  return (
    <section
      aria-label="ELITE Hall of Fame"
      className="relative mb-6 overflow-hidden border-2 border-ink bg-[#09090D] text-white shadow-[6px_6px_0_0_#ED1C24] sm:mb-8"
    >
      {/* Top bold crimson & white esports accent bar */}
      <div className="flex h-1.5 w-full">
        <span className="w-2/3 bg-[#ED1C24]" />
        <span className="w-1/6 bg-white" />
        <span className="w-1/6 bg-[#ED1C24]" />
      </div>

      {/* Subtle atmospheric red glow */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
      />

      <div className="relative p-5 sm:p-7 lg:p-8">
        {/* Header */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-white/15 pb-5 sm:flex-row sm:items-end">
          <div className="flex items-start gap-3.5 sm:items-center">
            <div className="grid h-12 w-12 shrink-0 place-items-center border-2 border-white/20 bg-[#ED1C24] text-white shadow-[0_0_24px_rgba(237,28,36,0.45)] sm:h-14 sm:w-14">
              <Crown size={26} strokeWidth={2.4} />
            </div>
            <div>
              <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ED1C24] sm:text-[11px]">
                <span className="inline-block h-1.5 w-1.5 bg-[#ED1C24]" aria-hidden="true" />
                {guildName || 'ELITE ARMY'} · Permanent Honor Roll
              </p>
              <h2 className="mt-1 font-sans text-2xl font-extrabold uppercase leading-none tracking-tight text-white sm:text-4xl">
                ELITE <span className="text-[#ED1C24]">Hall of Fame</span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 border border-white/20 bg-white/5 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white">
              <Award size={13} className="text-[#ED1C24]" />
              {entries.length} {entries.length === 1 ? 'Legend' : 'Legends'}
            </span>

            {isAdmin && onManage && (
              <button
                type="button"
                onClick={onManage}
                className="inline-flex items-center gap-1.5 bg-[#ED1C24] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white transition-colors hover:bg-white hover:text-black"
              >
                <Settings size={13} />
                Manage Hall of Fame
              </button>
            )}
          </div>
        </div>

        {/* Permanently Visible Hall of Fame Cards */}
        {entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-white/20 bg-white/[0.03] px-6 py-12 text-center">
            <div className="grid h-14 w-14 place-items-center border border-[#ED1C24]/60 bg-[#ED1C24]/15 text-[#ED1C24]">
              <Shield size={26} />
            </div>
            <p className="mt-4 font-sans text-base font-extrabold uppercase tracking-wider text-white">
              Hall of Fame Awaits Its Legends
            </p>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
              Only admin-selected iconic members of {guildName || 'ELITE ARMY'} are immortalized in this
              permanent showcase.
            </p>
            {isAdmin && onManage && (
              <button
                type="button"
                onClick={onManage}
                className="mt-5 inline-flex items-center gap-2 bg-[#ED1C24] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-black"
              >
                <Crown size={14} /> Add Featured Player
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-5">
            {entries.map((entry, idx) => (
              <article
                key={entry.id}
                className="group relative flex flex-col overflow-hidden border-2 border-white/15 bg-black transition-all duration-200 hover:-translate-y-1 hover:border-[#ED1C24] hover:shadow-[0_12px_28px_rgba(237,28,36,0.28)]"
              >
                {/* Top-left rank corner tag */}
                <span className="absolute left-3 top-3 z-20 inline-flex items-center gap-1 border border-white/25 bg-black/80 px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-widest text-white backdrop-blur-xs">
                  <Crown size={10} className="text-[#ED1C24]" />
                  #{String(idx + 1).padStart(2, '0')}
                </span>

                {/* Sharp red corner bevel accent */}
                <span
                  className="pointer-events-none absolute right-0 top-0 z-20 h-0 w-0 border-l-[24px] border-t-[24px] border-l-transparent border-t-[#ED1C24]"
                  aria-hidden="true"
                />

                {/* Portrait Image Frame */}
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-gradient-to-b from-zinc-900 to-black">
                  {entry.image_url ? (
                    <img
                      src={entry.image_url}
                      alt={entry.ign}
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1A0507] via-[#0B0B10] to-black">
                      <span className="grid h-20 w-20 place-items-center border-2 border-[#ED1C24] bg-[#ED1C24]/15 font-display text-3xl tracking-wider text-white">
                        {entry.ign.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                  )}

                  {/* Deep scrim for razor-sharp white IGN contrast */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black via-black/85 to-transparent" />

                  {/* Bottom Player Identity Overlay */}
                  <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                    <span className="inline-flex items-center gap-1 bg-[#ED1C24] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white shadow-sm">
                      <Award size={10} />
                      {entry.tag}
                    </span>
                    <h3 className="mt-2 truncate font-sans text-xl font-extrabold uppercase leading-tight tracking-tight text-white">
                      {entry.ign}
                    </h3>
                    {entry.free_fire_uid && (
                      <p className="mt-0.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-400">
                        UID {entry.free_fire_uid}
                      </p>
                    )}
                  </div>
                </div>

                {/* Crisp bottom red/white signature bar */}
                <div className="flex h-1 w-full bg-white/15">
                  <span className="h-full w-0 bg-[#ED1C24] transition-all duration-300 group-hover:w-full" />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
