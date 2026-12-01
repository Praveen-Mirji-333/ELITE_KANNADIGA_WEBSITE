import Link from 'next/link'

const logoUrl = '/logo.png'

const platformLinks = [
  { label: 'Tournaments', href: '/tournaments' },
  { label: 'Live standings', href: '/live' },
  { label: 'Leaderboard', href: '/leaderboard' },
  { label: 'Elite Army Guild', href: '/guilds' },
  { label: 'Achievements', href: '/achievements' },
]

const infoLinks = [
  { label: 'Privacy policy', href: '/privacy' },
  { label: 'Terms of service', href: '/terms' },
  { label: 'Community guidelines', href: '/guidelines' },
]

export function Footer() {
  return (
    <footer className="border-t border-line bg-canvas-soft">
      <div className="site-container py-8 sm:py-14">
        <div className="grid grid-cols-2 gap-6 sm:gap-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 max-w-sm lg:col-span-1">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="neu-circle grid h-8 w-8 sm:h-10 sm:w-10 place-items-center overflow-hidden rounded-full p-0.5">
                <img src={logoUrl} alt="" className="h-full w-full object-cover" />
              </span>
              <span className="flex items-baseline gap-1.5 leading-none">
                <span className="text-sm sm:text-base font-bold tracking-[0.12em] text-ink">
                  ELITE
                </span>
                <span className="font-kannada text-xs sm:text-sm font-semibold text-brand-bright">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </Link>
            <p className="mt-2.5 sm:mt-4 text-xs sm:text-sm leading-5 sm:leading-6 text-ink-muted">
              The official Kannada esports community. Compete in verified
              tournaments, climb the leaderboards, and build your legacy.
            </p>
            <div className="mt-3 sm:mt-5 flex items-center gap-2">
              <span className="live-dot" aria-hidden="true" />
              <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
                Community online
              </span>
            </div>
          </div>

          <div>
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-ink">
              Platform
            </p>
            <ul className="mt-2.5 sm:mt-4 space-y-1.5 sm:space-y-2.5">
              {platformLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-xs sm:text-sm text-ink-muted transition-colors hover:text-brand-bright"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-ink">
              Information
            </p>
            <ul className="mt-2.5 sm:mt-4 space-y-1.5 sm:space-y-2.5">
              {infoLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-xs sm:text-sm text-ink-muted transition-colors hover:text-brand-bright"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-ink">
              Support
            </p>
            <ul className="mt-2.5 sm:mt-4 flex flex-wrap gap-x-5 gap-y-1.5 sm:block sm:space-y-2.5">
              <li>
                <Link
                  href="/contact"
                  className="text-xs sm:text-sm text-ink-muted transition-colors hover:text-brand-bright"
                >
                  Contact support
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="text-xs sm:text-sm text-ink-muted transition-colors hover:text-brand-bright"
                >
                  Player dashboard
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="text-xs sm:text-sm text-ink-muted transition-colors hover:text-brand-bright"
                >
                  Admin console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 sm:mt-12 flex flex-col items-start justify-between gap-2 border-t border-line pt-4 sm:pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-ink-subtle">
            © 2026 ELITE ಕನ್ನಡಿಗ. All rights reserved.
          </p>
          <p className="text-xs text-ink-subtle">
            Built for the Karnataka Free Fire community.
          </p>
        </div>
      </div>
    </footer>
  )
}
