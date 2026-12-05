import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

const footerColumns = [
  {
    heading: 'Arena',
    links: [
      { label: 'Home', href: '/' },
      { label: 'Tournaments', href: '/tournaments' },
      { label: 'Live standings', href: '/live' },
      { label: 'Leaderboard', href: '/leaderboard' },
    ],
  },
  {
    heading: 'Community',
    links: [
      { label: 'Elite Army Guild', href: '/guilds' },
      { label: 'Achievements', href: '/achievements' },
      { label: 'Community guidelines', href: '/guidelines' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { label: 'Player dashboard', href: '/dashboard' },
      { label: 'Admin console', href: '/admin' },
      { label: 'Contact support', href: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy policy', href: '/privacy' },
      { label: 'Terms of service', href: '/terms' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="mt-16 border-t border-rule-footer-top bg-paper">
      {/* 8px 4-segment color strip: red, cobalt, black, cobalt */}
      <div className="grid h-2 w-full grid-cols-4" aria-hidden="true">
        <span className="bg-brand-red" />
        <span className="bg-cobalt" />
        <span className="bg-ink" />
        <span className="bg-cobalt" />
      </div>

      <div className="mx-auto w-full max-w-[1248px] px-4 py-12 xl:px-0 sm:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[2fr_1fr] lg:gap-0">
          {/* Left 2/3: 4 link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:pr-10">
            {footerColumns.map((group) => (
              <div key={group.heading}>
                <h3 className="text-[20px] font-semibold leading-[30px] tracking-normal text-ink">
                  {group.heading}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[16px] font-normal leading-[22px] text-muted transition-colors duration-[180ms] hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Right 1/3: Collaboration / Arena invite block separated by 1px #707070 rule */}
          <div className="border-t border-rule-footer-col pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div className="flex items-center gap-3">
              <span className="inline-grid h-9 w-9 place-items-center bg-ink font-display text-sm tracking-wider text-paper">
                EK
              </span>
              <span className="flex items-baseline gap-1.5 leading-none">
                <span className="text-lg font-extrabold text-ink">ELITE</span>
                <span className="font-kannada text-base font-bold text-brand-red">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </div>

            <p className="mt-4 text-[16px] leading-[24px] text-muted">
              The official Karnataka Free Fire community. Compete in verified
              tournaments, follow live standings, and build your squad legacy.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/tournaments" className="btn-primary btn-sm">
                Enter tournament
                <ArrowRight size={15} />
              </Link>
              <Link href="/contact" className="btn-secondary btn-sm">
                Contact
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom centered utility & copyright beneath #727272 rule */}
        <div className="mt-12 border-t border-rule-copy pt-6 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-medium text-muted">
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link href="/guidelines" className="hover:text-ink">
              Guidelines
            </Link>
            <Link href="/contact" className="hover:text-ink">
              Support
            </Link>
          </div>
          <p className="mt-3 text-[14px] leading-[21px] text-muted">
            © 2026 ELITE ಕನ್ನಡಿಗ. Built for the Karnataka Free Fire community.
          </p>
        </div>
      </div>
    </footer>
  )
}
