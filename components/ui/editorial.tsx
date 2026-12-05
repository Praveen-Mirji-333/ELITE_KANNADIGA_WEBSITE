import type { ReactNode } from 'react'
import { AlertCircle, Check } from 'lucide-react'

interface CategoryMarkerProps {
  children: ReactNode
  accent?: 'red' | 'cobalt' | 'black'
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Square 8px/10px category marker + 12px gap before label, per design.md.
 */
export function CategoryMarker({
  children,
  accent = 'red',
  size = 'sm',
  className = '',
}: CategoryMarkerProps) {
  const sqColor =
    accent === 'cobalt'
      ? 'bg-cobalt'
      : accent === 'black'
        ? 'bg-ink'
        : 'bg-brand-red'
  const sqSize = size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2'

  return (
    <span
      className={`group/marker inline-flex items-start gap-3 text-[12px] font-bold uppercase tracking-[0.08em] leading-[1.35] text-ink ${className}`}
    >
      <span
        className={`mt-[0.3em] shrink-0 ${sqSize} ${sqColor} transition-colors duration-180 group-hover/marker:bg-brand-red`}
        aria-hidden="true"
      />
      <span>{children}</span>
    </span>
  )
}

export function ChapterRule({ className = '' }: { className?: string }) {
  return <hr className={`chapter-rule ${className}`} />
}

interface AntonBadgeProps {
  children: ReactNode
  variant?: 'black' | 'red' | 'cobalt' | 'surface'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

/**
 * Square Anton display monogram / rank / milestone badge.
 * Used strictly for short monograms, ranks, and milestone numbers.
 */
export function AntonBadge({
  children,
  variant = 'black',
  size = 'md',
  className = '',
}: AntonBadgeProps) {
  const colorClasses =
    variant === 'red'
      ? 'bg-brand-red text-paper border-brand-red'
      : variant === 'cobalt'
        ? 'bg-cobalt text-paper border-cobalt'
        : variant === 'surface'
          ? 'bg-surface text-ink border-rule'
          : 'bg-ink text-paper border-ink'

  const sizeClasses =
    size === 'lg'
      ? 'h-[88px] w-[88px] text-[28px]'
      : size === 'sm'
        ? 'h-9 w-9 text-sm'
        : 'h-[72px] w-[72px] text-[22px]'

  return (
    <span
      className={`inline-grid shrink-0 place-items-center border font-display leading-none tracking-[0.02em] uppercase ${colorClasses} ${sizeClasses} ${className}`}
    >
      {children}
    </span>
  )
}

interface StatusBannerProps {
  tone: 'error' | 'success' | 'info'
  children: ReactNode
  className?: string
}

/**
 * Quiet editorial feedback block:
 * - Error: 4px red left rule + concrete text
 * - Success: cobalt accent + check icon
 * - Info: black border + surface fill
 */
export function StatusBanner({ tone, children, className = '' }: StatusBannerProps) {
  if (tone === 'error') {
    return (
      <div
        role="alert"
        className={`flex items-start gap-2.5 border border-rule border-l-4 border-l-brand-red bg-surface p-3.5 text-sm font-medium text-ink ${className}`}
      >
        <AlertCircle size={16} className="mt-0.5 shrink-0 text-brand-red" aria-hidden="true" />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    )
  }

  if (tone === 'success') {
    return (
      <div
        role="status"
        className={`flex items-start gap-2.5 border border-cobalt border-l-4 border-l-cobalt bg-paper p-3.5 text-sm font-medium text-ink ${className}`}
      >
        <Check size={16} className="mt-0.5 shrink-0 text-cobalt" aria-hidden="true" />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    )
  }

  return (
    <div
      className={`flex items-start gap-2.5 border border-ink bg-surface p-3.5 text-sm font-medium text-ink ${className}`}
    >
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
