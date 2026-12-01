import type { ReactNode } from 'react'

interface PageHeaderProps {
  kicker?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  className?: string
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  meta,
  className = '',
}: PageHeaderProps) {
  return (
    <header
      className={`border-b border-line-subtle pb-4 pt-4 sm:pb-8 sm:pt-8 lg:pb-10 lg:pt-10 ${className}`}
    >
      <div className="flex flex-col gap-3.5 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 max-w-3xl">
          {kicker && (
            <p className="kicker">
              <span className="kicker-line" aria-hidden="true" />
              {kicker}
            </p>
          )}
          <h1 className="display-page mt-2 sm:mt-3.5 text-ink">{title}</h1>
          {description && <p className="text-lead mt-2 sm:mt-3.5 max-w-2xl !text-xs sm:!text-base">{description}</p>}
          {meta && <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:mt-5 sm:gap-3">{meta}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">{actions}</div>}
      </div>
    </header>
  )
}
