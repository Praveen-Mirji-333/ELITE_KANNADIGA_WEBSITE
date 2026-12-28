'use client'

import {
  ArrowRight,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Crosshair,
  FileText,
  Lock,
  MapPin,
  MoreHorizontal,
  PlusCircle,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import type { Tournament, TournamentRegistration } from '../../lib/types'

interface TournamentCardProps {
  tournament: Tournament
  isRegistered: boolean
  userRegistration?: TournamentRegistration
  isAdmin: boolean
  onOpenRules: (tournament: Tournament) => void
  onOpenResults: (tournament: Tournament) => void
  onOpenMyTeam: (tournament: Tournament, registration: TournamentRegistration | null) => void
  onRegister: (tournament: Tournament) => void
  compact?: boolean
}

type CardTheme = 'clash' | 'br' | 'guild' | 'trophy'

function getCardTheme(tournament: Tournament): CardTheme {
  const mode = (tournament.game_mode || '').toUpperCase()
  const entry = (tournament.entry_type || '').toUpperCase()
  if (entry === 'GUILD' || mode.includes('GUILD')) return 'guild'
  if (mode.includes('CS') || mode.includes('CLASH')) return 'clash'
  if (mode.includes('BR') || mode.includes('BATTLE')) return 'br'
  return 'trophy'
}

function DefaultCardArtwork({
  theme,
  status,
  gameMode,
}: {
  theme: CardTheme
  status: Tournament['status']
  gameMode: string
}) {
  const bgGradient =
    status === 'live'
      ? 'from-[#EEF2FF] via-[#FDF5F5] to-[#E0E7FF]'
      : status === 'completed'
        ? 'from-[#F5F2F2] via-[#FAF6F2] to-[#ECE6E6]'
        : 'from-[#FDF0F0] via-[#FDF5F5] to-[#F9DFDF]'

  const accentColor =
    status === 'live'
      ? 'text-cobalt'
      : status === 'completed'
        ? 'text-ink/75'
        : 'text-brand-red'

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${bgGradient} p-4`}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07] text-ink"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="card-art-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#card-art-grid)" />
      </svg>

      <div className={`relative z-10 flex flex-col items-center gap-2 ${accentColor}`}>
        {theme === 'guild' ? (
          <svg viewBox="0 0 64 56" fill="none" className="h-14 w-16">
            <path
              d="M8 42L4 14L20 26L32 8L44 26L60 14L56 42H8ZM8 48H56"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          </svg>
        ) : theme === 'clash' ? (
          <svg viewBox="0 0 64 64" fill="none" className="h-14 w-14">
            <path
              d="M32 8L52 17V33C52 45 43 54 32 58C21 54 12 45 12 33V17L32 8Z"
              stroke="currentColor"
              strokeWidth="3.2"
            />
            <path
              d="M21 22L43 44M43 22L21 44"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="square"
            />
          </svg>
        ) : theme === 'br' ? (
          <svg viewBox="0 0 64 64" fill="none" className="h-14 w-14">
            <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="3" />
            <circle cx="32" cy="32" r="9" stroke="currentColor" strokeWidth="3" />
            <circle cx="32" cy="32" r="3" fill="currentColor" />
            <path
              d="M32 4V15M32 49V60M4 32H15M49 32H60"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="square"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 64 64" fill="currentColor" className="h-14 w-14">
            <path d="M16 10H48V24C48 33 41 40 32 40C23 40 16 33 16 24V10ZM10 14H16V24H12C9 24 8 22 8 19V16C8 14.9 8.9 14 10 14ZM48 14H54C55.1 14 56 14.9 56 16V19C56 22 55 24 52 24H48V14ZM29 40H35V49H43V54H21V49H29V40Z" />
          </svg>
        )}
        <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink/70">
          {gameMode}
        </span>
      </div>
    </div>
  )
}

function formatDateTime(dateValue?: string | null) {
  if (!dateValue) return 'Open until full'
  return new Date(dateValue).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function TournamentCard({
  tournament: t,
  isRegistered,
  userRegistration,
  isAdmin,
  onOpenRules,
  onOpenResults,
  onOpenMyTeam,
  onRegister,
  compact = false,
}: TournamentCardProps) {
  const isCompleted = t.status === 'completed'
  const isLive = t.status === 'live'
  const isFullStatus = t.status === 'full'
  const slotsFilled = t.slots_filled || 0
  const isSlotsFull = t.max_slots > 0 && slotsFilled >= t.max_slots
  const isRegTimeClosed = Boolean(
    t.registration_end && new Date(t.registration_end).getTime() < Date.now()
  )
  const isRegistrationClosed = isFullStatus || isSlotsFull || isRegTimeClosed || isLive
  const isOpenForUser = !isCompleted && !isRegistrationClosed && t.status === 'registration_open'

  const slotsPercent =
    t.max_slots > 0 ? Math.min(100, Math.round((slotsFilled / t.max_slots) * 100)) : 0

  const theme = getCardTheme(t)

  const frameBorderClass = isLive
    ? 'border-cobalt shadow-[0_8px_24px_rgba(43,89,255,0.14)] hover:shadow-[0_14px_32px_rgba(43,89,255,0.22)]'
    : 'border-brand-red/85 shadow-[0_8px_24px_rgba(237,28,36,0.12)] hover:border-brand-red hover:shadow-[0_14px_32px_rgba(237,28,36,0.20)]'

  const statusLabel = isCompleted
    ? 'COMPLETED'
    : isLive
      ? 'LIVE NOW'
      : isRegistrationClosed
        ? 'REG CLOSED'
        : t.status.replace(/_/g, ' ')

  return (
    <article
      className={`group relative flex h-full flex-col justify-between overflow-hidden border-2 bg-paper transition-all duration-200 hover:-translate-y-0.5 ${
        compact ? 'rounded-2xl sm:rounded-3xl' : 'rounded-2xl'
      } ${frameBorderClass}`}
    >
      <div>
        {/* Top Meta Bar */}
        <div
          className={`flex items-center justify-between gap-1 ${
            compact ? 'px-2 py-1.5 sm:px-3.5 sm:py-2' : 'gap-2 px-4 py-3 sm:px-5'
          }`}
        >
          <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
            {isCompleted ? (
              <span
                className="grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full bg-brand-red text-paper sm:h-4 sm:w-4"
                aria-hidden="true"
              >
                <Check size={9} strokeWidth={3} />
              </span>
            ) : isLive ? (
              <span className="relative flex h-2 w-2 shrink-0 sm:h-2.5 sm:w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cobalt opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-cobalt sm:h-2.5 sm:w-2.5" />
              </span>
            ) : isRegistrationClosed ? (
              <Lock size={compact ? 10 : 13} className="shrink-0 text-muted" aria-hidden="true" />
            ) : (
              <span className="h-2 w-2 shrink-0 rounded-full bg-brand-red sm:h-2.5 sm:w-2.5" aria-hidden="true" />
            )}

            <span
              className={`truncate font-extrabold uppercase tracking-[0.06em] text-ink ${
                compact ? 'text-[7px] xs:text-[8px] sm:text-[10px]' : 'text-[11px]'
              }`}
            >
              {statusLabel}
            </span>
            {!compact && (
              <>
                <span className="text-[11px] font-bold text-muted/60" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-ink">
                  {t.entry_type}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenRules(t)}
            className={`inline-flex shrink-0 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-[#FDF5F5] hover:text-brand-red ${
              compact ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-7 w-7'
            }`}
            title="View tournament rules"
            aria-label="View tournament rules"
          >
            <MoreHorizontal size={compact ? 13 : 18} />
          </button>
        </div>

        {/* Full-bleed Edge-to-Edge Card Image Area (strict 16:9) */}
        <div className="relative aspect-video w-full overflow-hidden border-y border-[#E5DADF] bg-[#FDF5F5]">
          {t.banner_url ? (
            <img
              src={t.banner_url}
              alt={t.title}
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
          ) : (
            <DefaultCardArtwork theme={theme} status={t.status} gameMode={t.game_mode} />
          )}

          {/* Bottom-left map tag */}
          <span
            className={`absolute inline-flex items-center gap-1 rounded-full bg-ink/85 font-bold uppercase tracking-[0.08em] text-paper backdrop-blur-sm ${
              compact
                ? 'bottom-1 left-1 px-1.5 py-0.5 text-[6px] sm:bottom-2 sm:left-2 sm:px-2.5 sm:py-0.5 sm:text-[9px]'
                : 'bottom-2.5 left-2.5 rounded-md px-2.5 py-1 text-[10px]'
            }`}
          >
            {theme === 'clash' ? (
              <Swords size={compact ? 8 : 11} className="text-brand-red" aria-hidden="true" />
            ) : theme === 'br' ? (
              <Crosshair size={compact ? 8 : 11} className="text-brand-red" aria-hidden="true" />
            ) : theme === 'guild' ? (
              <Shield size={compact ? 8 : 11} className="text-brand-red" aria-hidden="true" />
            ) : (
              <Trophy size={compact ? 8 : 11} className="text-brand-red" aria-hidden="true" />
            )}
            <span>{t.map || 'BERMUDA'}</span>
          </span>
        </div>

        {/* 3-Column Telemetry Strip (CLOSES | STARTS | SLOTS) */}
        <div
          className={`divide-x divide-[#E5DADF] border-b border-[#E5DADF] bg-paper ${
            compact ? 'hidden sm:grid sm:grid-cols-3' : 'grid grid-cols-3'
          }`}
        >
          <div className={compact ? 'px-2 py-2' : 'px-3 py-3 sm:px-3.5'}>
            <p className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-muted">
              <CalendarCheck2 size={compact ? 10 : 12} className="shrink-0 text-brand-red" aria-hidden="true" />
              <span>Closes</span>
            </p>
            <p className={`mt-0.5 truncate font-extrabold text-ink ${compact ? 'text-[10px]' : 'mt-1 text-[11px] sm:text-xs'}`}>
              {formatDateTime(t.registration_end)}
            </p>
          </div>

          <div className={compact ? 'px-2 py-2' : 'px-3 py-3 sm:px-3.5'}>
            <p className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-muted">
              <Calendar size={compact ? 10 : 12} className="shrink-0 text-brand-red" aria-hidden="true" />
              <span>Starts</span>
            </p>
            <p className={`mt-0.5 truncate font-extrabold text-ink ${compact ? 'text-[10px]' : 'mt-1 text-[11px] sm:text-xs'}`}>
              {formatDateTime(t.tournament_start)}
            </p>
          </div>

          <div className={compact ? 'px-2 py-2' : 'px-3 py-3 sm:px-3.5'}>
            <p className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-muted">
              <Users size={compact ? 10 : 12} className="shrink-0 text-brand-red" aria-hidden="true" />
              <span>Slots</span>
            </p>
            <p className={`mt-0.5 truncate font-extrabold text-ink tabular-nums ${compact ? 'text-[10px]' : 'mt-1 text-[11px] sm:text-xs'}`}>
              {slotsFilled} / {t.max_slots}{' '}
              {!compact && <span className="font-semibold text-muted">({slotsPercent}%)</span>}
            </p>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#EFE6E8]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${isLive ? 'bg-cobalt' : 'bg-brand-red'
                  }`}
                style={{ width: `${slotsPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Lower Prize Showcase + CTA + Bottom Utility Row */}
      <div
        className={`relative overflow-hidden bg-gradient-to-b from-paper via-[#FDF8F8] to-[#FAF2F2] ${
          compact ? 'px-2 pb-2 pt-2 sm:px-3.5 sm:pb-3 sm:pt-3' : 'px-4 pb-3.5 pt-4 sm:px-5 sm:pb-4'
        }`}
      >
        {/* Creative esports geometric facets, thin diagonal edge accents & faint crown watermark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Subtle diagonal silver/blush facets */}
          <polygon points="0,0 135,0 65,220 0,220" fill="#000000" fillOpacity="0.022" />
          <polygon points="275,220 400,115 400,220" fill="#000000" fillOpacity="0.028" />
          {/* Sleek left-edge diagonal accent slash */}
          <polygon
            points="0,92 12,80 12,102 0,114"
            fill={isLive ? '#2b59ff' : '#ed1c24'}
            fillOpacity="0.88"
          />
          {/* Sleek bottom-right chamfered accent ribbon */}
          <polygon
            points="356,220 400,182 400,196 372,220"
            fill={isLive ? '#2b59ff' : '#ed1c24'}
            fillOpacity="0.85"
          />
          <polygon
            points="382,220 400,204 400,220"
            fill="#000000"
            fillOpacity="0.85"
          />
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 64 56"
          fill="none"
          className="pointer-events-none absolute right-4 top-4 h-14 w-16 -rotate-12 text-ink/[0.055]"
        >
          <path
            d="M8 42L4 14L20 26L32 8L44 26L60 14L56 42H8ZM8 48H56"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="square"
          />
        </svg>

        {/* Centered Title & Map */}
        <div className="relative z-10 text-center">
          <p
            className={`truncate font-extrabold uppercase tracking-[0.08em] text-ink ${
              compact ? 'text-[8px] xs:text-[9px] sm:text-[11px]' : 'text-[11px]'
            }`}
          >
            {t.title}
            {t.map && !compact && (
              <span className="ml-1.5 inline-flex items-center gap-0.5 text-cobalt">
                · <MapPin size={10} aria-hidden="true" /> {t.map}
              </span>
            )}
          </p>
        </div>

        {/* Centered Prize Pool with Diagonal Red Slashes */}
        <div className={`relative z-10 text-center ${compact ? 'mt-1 sm:mt-2' : 'mt-2.5'}`}>
          <p
            className={`inline-flex items-center justify-center gap-1 font-extrabold uppercase tracking-[0.12em] text-muted ${
              compact ? 'text-[6.5px] sm:text-[9px]' : 'text-[10px]'
            }`}
          >
            <Trophy size={compact ? 9 : 12} className="text-brand-red" aria-hidden="true" />
            <span>Prize pool</span>
          </p>

          <div className="mt-0.5 flex items-center justify-center gap-1.5 sm:mt-1 sm:gap-2.5">
            <span className="hidden gap-1 sm:flex" aria-hidden="true">
              <span className="h-3.5 w-1 -skew-x-[22deg] bg-brand-red" />
              <span className="h-3.5 w-1 -skew-x-[22deg] bg-brand-red" />
            </span>
            <p
              className={`max-w-[210px] truncate font-extrabold uppercase leading-none tracking-[-0.02em] text-ink ${
                compact ? 'text-[11px] xs:text-xs sm:text-lg' : 'text-[22px] sm:text-[24px]'
              }`}
              title={t.prize_pool}
            >
              {t.prize_pool}
            </p>
            <span className="hidden gap-1 sm:flex" aria-hidden="true">
              <span className="h-3.5 w-1 -skew-x-[22deg] bg-brand-red" />
              <span className="h-3.5 w-1 -skew-x-[22deg] bg-brand-red" />
            </span>
          </div>
        </div>

        {/* Primary Action CTA Button (role & registration-state aware) */}
        <div className={`relative z-10 space-y-1.5 ${compact ? 'mt-2 sm:mt-3' : 'mt-4 space-y-2'}`}>
          {isCompleted ? (
            <button
              type="button"
              onClick={() => onOpenResults(t)}
              className={`inline-flex w-full items-center justify-center gap-1.5 border border-brand-red/80 bg-ink font-extrabold uppercase tracking-[0.08em] text-paper shadow-[0_4px_16px_rgba(237,28,36,0.28)] transition-all duration-[180ms] hover:bg-brand-red ${
                compact
                  ? 'min-h-[26px] rounded-lg px-2 py-1 text-[7px] xs:text-[8px] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-[11px]'
                  : 'min-h-[44px] rounded-xl px-4 py-2.5 text-xs'
              }`}
            >
              <Trophy size={compact ? 10 : 15} />
              <span>Results</span>
              {!compact && <ArrowRight size={14} />}
            </button>
          ) : isRegistered ? (
            <button
              type="button"
              onClick={() => onOpenMyTeam(t, userRegistration || null)}
              className={`inline-flex w-full items-center justify-center gap-1.5 border border-cobalt bg-cobalt font-extrabold uppercase tracking-[0.08em] text-paper shadow-[0_4px_16px_rgba(43,89,255,0.28)] transition-all duration-[180ms] hover:bg-ink ${
                compact
                  ? 'min-h-[26px] rounded-lg px-2 py-1 text-[7px] xs:text-[8px] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-[11px]'
                  : 'min-h-[44px] rounded-xl px-4 py-2.5 text-xs'
              }`}
            >
              <CheckCircle2 size={compact ? 10 : 15} />
              <span>My team</span>
              {!compact && <ArrowRight size={14} />}
            </button>
          ) : isOpenForUser ? (
            <button
              type="button"
              onClick={() => onRegister(t)}
              className={`inline-flex w-full items-center justify-center gap-1.5 border border-brand-red bg-brand-red font-extrabold uppercase tracking-[0.08em] text-paper shadow-[0_4px_16px_rgba(237,28,36,0.34)] transition-all duration-[180ms] hover:bg-ink ${
                compact
                  ? 'min-h-[26px] rounded-lg px-2 py-1 text-[7px] xs:text-[8px] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-[11px]'
                  : 'min-h-[44px] rounded-xl px-4 py-2.5 text-xs'
              }`}
            >
              <span>{compact ? 'Register' : 'Register now'}</span>
              <ArrowRight size={compact ? 10 : 14} />
            </button>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={() => onRegister(t)}
              className={`inline-flex w-full items-center justify-center gap-1.5 border border-brand-red/80 bg-ink font-extrabold uppercase tracking-[0.08em] text-paper shadow-[0_4px_16px_rgba(237,28,36,0.24)] transition-all duration-[180ms] hover:bg-brand-red ${
                compact
                  ? 'min-h-[26px] rounded-lg px-2 py-1 text-[7px] xs:text-[8px] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-[11px]'
                  : 'min-h-[44px] rounded-xl px-4 py-2.5 text-xs'
              }`}
            >
              <span>{compact ? 'Register' : 'Admin register'}</span>
              <ArrowRight size={compact ? 10 : 14} />
            </button>
          ) : (
            <button
              type="button"
              disabled
              className={`inline-flex w-full cursor-not-allowed items-center justify-center gap-1 border border-[#D8CFD1] bg-[#EFE9EA] font-extrabold uppercase tracking-[0.08em] text-muted ${
                compact
                  ? 'min-h-[26px] rounded-lg px-1.5 py-1 text-[7px] xs:text-[8px] sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-[11px]'
                  : 'min-h-[44px] rounded-xl px-4 py-2.5 text-xs'
              }`}
            >
              <Lock size={compact ? 9 : 14} />
              <span>{isLive ? 'Live' : compact ? 'Closed' : 'Registration closed'}</span>
            </button>
          )}

          {!isCompleted && t.top_3_teams && t.top_3_teams.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenResults(t)}
              className={`inline-flex w-full items-center justify-center gap-1 border border-ink/20 bg-paper font-extrabold uppercase tracking-[0.08em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper ${
                compact
                  ? 'min-h-[22px] rounded-lg px-2 py-0.5 text-[7px] sm:min-h-[30px] sm:rounded-xl sm:px-3 sm:text-[10px]'
                  : 'min-h-[36px] rounded-lg px-3 py-1.5 text-[11px]'
              }`}
            >
              <Trophy size={compact ? 9 : 13} className="text-brand-red" />
              <span>{compact ? 'Results' : 'View results'}</span>
            </button>
          )}
        </div>

        {/* Bottom 2-Column Utility Row (RULES | + ADD TEAM / MY TEAM) */}
        <div
          className={`relative z-10 grid grid-cols-2 divide-x divide-[#E5DADF] border-t border-[#E5DADF] ${
            compact ? 'mt-1.5 pt-1.5 sm:mt-2.5 sm:pt-2' : 'mt-3.5 pt-3'
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenRules(t)}
            className={`inline-flex items-center justify-center gap-1 font-extrabold uppercase tracking-[0.08em] text-ink transition-colors hover:text-brand-red ${
              compact ? 'text-[7px] sm:gap-1.5 sm:text-[10px]' : 'gap-1.5 text-[11px]'
            } ${!isAdmin && !(isCompleted && isRegistered) ? 'col-span-2' : ''}`}
          >
            <FileText size={compact ? 9 : 13} className="text-brand-red" />
            <span>Rules</span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => onRegister(t)}
              className={`inline-flex items-center justify-center gap-1 font-extrabold uppercase tracking-[0.08em] text-ink transition-colors hover:text-brand-red ${
                compact ? 'text-[7px] sm:gap-1.5 sm:text-[10px]' : 'gap-1.5 text-[11px]'
              }`}
              title="Admin can add or register teams anytime"
            >
              <PlusCircle size={compact ? 9 : 13} className="text-brand-red" />
              <span>Add team</span>
            </button>
          ) : isCompleted && isRegistered ? (
            <button
              type="button"
              onClick={() => onOpenMyTeam(t, userRegistration || null)}
              className={`inline-flex items-center justify-center gap-1 font-extrabold uppercase tracking-[0.08em] text-cobalt transition-colors hover:text-ink ${
                compact ? 'text-[7px] sm:gap-1.5 sm:text-[10px]' : 'gap-1.5 text-[11px]'
              }`}
            >
              <CheckCircle2 size={compact ? 9 : 13} />
              <span>My team</span>
            </button>
          ) : null}
        </div>
      </div>
    </article>
  )
}
