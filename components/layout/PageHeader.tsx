import type { ReactNode } from 'react'
import { CategoryMarker } from '../ui/editorial'

interface PageHeaderProps {
  kicker?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  align?: 'left' | 'center'
  accent?: 'red' | 'cobalt' | 'black'
  className?: string
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  meta,
  align = 'left',
  accent = 'red',
  className = '',
}: PageHeaderProps) {
  if (align === 'center') {
    return (
      <header className={`border-b-2 border-ink pb-8 pt-2 text-center sm:pb-12 ${className}`}>
        <div className="mx-auto max-w-[760px]">
          {kicker && (
            <div className="mb-4 flex justify-center">
              <CategoryMarker accent={accent}>{kicker}</CategoryMarker>
            </div>
          )}
          <h1 className="display-listing text-ink">{title}</h1>
          {description && (
            <p className="text-lead mx-auto mt-5 max-w-[680px]">{description}</p>
          )}
          {meta && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              {meta}
            </div>
          )}
          {actions && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {actions}
            </div>
          )}
        </div>
      </header>
    )
  }

  return (
    <header className={`border-b-2 border-ink pb-8 pt-2 sm:pb-10 ${className}`}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <div className="min-w-0 max-w-[760px]">
          {kicker && (
            <div className="mb-4">
              <CategoryMarker accent={accent}>{kicker}</CategoryMarker>
            </div>
          )}
          <h1 className="display-page text-ink">{title}</h1>
          {description && (
            <p className="text-lead mt-4 max-w-[640px]">{description}</p>
          )}
          {meta && (
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {meta}
            </div>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {actions}
          </div>
        )}
      </div>
    </header>
  )
}
