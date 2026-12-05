import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { SitePage } from './SitePage'
import { CategoryMarker } from '../ui/editorial'

interface LegalPageProps {
  title: string
  description: string
  kicker?: string
  children: ReactNode
}

export function LegalPage({
  title,
  description,
  kicker = 'Information',
  children,
}: LegalPageProps) {
  return (
    <SitePage>
      <div className="site-container pb-16 sm:pb-24">
        <div className="mx-auto max-w-[1040px]">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-ink transition-colors hover:text-cobalt"
          >
            <ArrowLeft size={16} />
            <span>Back to arena</span>
          </Link>

          <header className="mx-auto max-w-[960px] border-b-2 border-ink pb-10 pt-6 text-center">
            <div className="mb-4 flex justify-center">
              <CategoryMarker accent="cobalt">{kicker}</CategoryMarker>
            </div>
            <h1 className="display-article text-ink">{title}</h1>
            <p className="text-lead mx-auto mt-5 max-w-[760px]">{description}</p>
          </header>

          <div className="legal-copy pt-10 sm:pt-12">{children}</div>
        </div>
      </div>
    </SitePage>
  )
}
