import type { ReactNode } from 'react'
import { CategoryMarker } from '../ui/editorial'

interface SectionHeaderProps {
  kicker?: string
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  accent?: 'red' | 'cobalt' | 'black'
  className?: string
}

export function SectionHeader({
  kicker,
  title,
  description,
  action,
  accent = 'red',
  className = '',
}: SectionHeaderProps) {
  return (
    <div
      className={`mb-8 flex flex-col gap-4 sm:mb-12 lg:flex-row lg:items-end lg:justify-between lg:gap-12 ${className}`}
    >
      <div className="min-w-0 max-w-[760px]">
        {kicker && (
          <div className="mb-3">
            <CategoryMarker accent={accent}>{kicker}</CategoryMarker>
          </div>
        )}
        <h2 className="display-section text-ink">{title}</h2>
        {description && (
          <p className="text-lead mt-4 max-w-[640px]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
