import type { ReactNode } from 'react'
import { Navbar } from '../Navbar'
import { Footer } from '../Footer'

interface SitePageProps {
  children: ReactNode
  className?: string
}

/**
 * Single public-page shell using the design.md white canvas,
 * fixed editorial header clearance (88px mobile, 104px desktop), and footer.
 */
export function SitePage({ children, className = '' }: SitePageProps) {
  return (
    <div className={`min-h-screen bg-paper text-ink ${className}`}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="pt-[88px] lg:pt-[104px]">
        {children}
      </main>
      <Footer />
    </div>
  )
}
