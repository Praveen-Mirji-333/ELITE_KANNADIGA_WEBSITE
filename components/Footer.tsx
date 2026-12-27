import Link from 'next/link'
import {
  ArrowRight,
  BarChart2,
  ChevronRight,
  Gamepad2,
  Mail,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react'

const footerColumns = [
  {
    heading: 'Arena',
    icon: Gamepad2,
    links: [
      { label: 'Home', href: '/' },
      { label: 'Tournaments', href: '/tournaments' },
      { label: 'Live Standings', href: '/live' },
      { label: 'Leaderboard', href: '/leaderboard' },
    ],
  },
  {
    heading: 'Community',
    icon: Users,
    links: [
      { label: 'Elite Army Guild', href: '/guilds' },
      { label: 'Achievements', href: '/achievements' },
      { label: 'Community Guidelines', href: '/guidelines' },
    ],
  },
  {
    heading: 'Account',
    icon: User,
    links: [
      { label: 'Player Dashboard', href: '/dashboard' },
      { label: 'Admin Console', href: '/admin' },
      { label: 'Contact Support', href: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    icon: ShieldCheck,
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-[#110a0c] via-[#0b0709] to-[#1a0508] text-paper">
      {/* Top Crimson Divider with Centered Triple Diagonal Slashes */}
      <div className="relative border-t-2 border-brand-red bg-ink">
        <div className="h-[3px] w-full bg-gradient-to-r from-brand-red via-[#ff3b42] to-brand-red" />
        <div className="absolute left-1/2 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-sm bg-paper px-3 py-1 shadow-sm">
          <span className="h-3 w-1 -skew-x-[22deg] bg-brand-red" />
          <span className="h-3 w-1 -skew-x-[22deg] bg-brand-red" />
          <span className="h-3 w-1 -skew-x-[22deg] bg-brand-red" />
        </div>
      </div>

      {/* Subtle Crimson Bottom Horizon Glow & Mountain Silhouette */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-brand-red/20 via-brand-red/5 to-transparent"
        aria-hidden="true"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 inset-x-0 h-20 w-full text-[#090507]/85"
      >
        <path
          d="M0,120 L0,85 L120,58 L240,90 L380,62 L520,96 L690,68 L840,94 L1020,52 L1190,88 L1330,48 L1440,78 L1440,120 Z"
          fill="currentColor"
        />
      </svg>

      <div className="site-container relative z-10 pb-8 pt-12 sm:pt-14">
        {/* Top 4-Column Navigation Grid */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:gap-10">
          {footerColumns.map(({ heading, icon: HeadingIcon, links }) => (
            <div key={heading}>
              <h3 className="inline-flex items-center gap-2 text-base font-extrabold uppercase italic tracking-[0.06em] !text-paper sm:text-lg">
                <HeadingIcon size={17} className="shrink-0 text-brand-red" aria-hidden="true" />
                <span>{heading}</span>
              </h3>
              <ul className="mt-4 space-y-2.5">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1.5 text-sm font-medium !text-paper/80 transition-colors duration-150 hover:!text-paper"
                    >
                      <ChevronRight
                        size={14}
                        className="shrink-0 text-brand-red transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                      <span>{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Middle Brand Identity & Action Strip */}
        <div className="mt-10 flex flex-col justify-between gap-6 border-y border-paper/15 py-6 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <svg viewBox="0 0 36 30" fill="none" className="h-7 w-8 text-brand-red" aria-hidden="true">
                <path
                  d="M4 22L1 8L11 15L18 4L25 15L35 8L32 22H4ZM4 26H32"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="square"
                />
              </svg>
              <span className="flex items-baseline gap-1.5 leading-none">
                <span className="text-xl font-black italic tracking-tight text-paper">ELITE</span>
                <span className="font-kannada text-lg font-extrabold text-brand-red">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </Link>

            <span className="hidden h-9 w-px bg-paper/15 sm:block" aria-hidden="true" />

            <p className="max-w-md text-xs leading-relaxed text-paper/75 sm:text-sm">
              The official Karnataka Free Fire community. Compete in verified
              tournaments, follow live standings, and build your squad legacy.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/tournaments"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-brand-red px-5 py-2 text-xs font-extrabold uppercase tracking-[0.06em] !text-paper shadow-[0_4px_16px_rgba(237,28,36,0.38)] transition-all duration-150 hover:bg-paper hover:!text-ink active:scale-[0.98] sm:text-sm"
            >
              <span>Enter Tournament</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-paper/30 bg-paper/5 px-5 py-2 text-xs font-extrabold uppercase tracking-[0.06em] !text-paper transition-colors duration-150 hover:border-paper hover:bg-paper hover:!text-ink sm:text-sm"
            >
              <Mail size={14} />
              <span>Contact</span>
            </Link>
          </div>
        </div>

        {/* Bottom Socials, Utility Links & Copyright */}
        <div className="mt-6 flex flex-col items-center justify-between gap-4 text-xs text-paper/70 md:flex-row">
          <div className="flex items-center gap-4">
            <a
              href="https://www.youtube.com/@elite-kannadiga"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="transition-colors hover:text-brand-red"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
              </svg>
            </a>
            <Link href="/live" aria-label="Live Arena" className="transition-colors hover:text-brand-red">
              <BarChart2 size={16} />
            </Link>
            <Link href="/guilds" aria-label="Guilds" className="transition-colors hover:text-brand-red">
              <Users size={16} />
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold">
            <Link href="/privacy" className="!text-paper/75 hover:!text-paper">
              Privacy
            </Link>
            <span className="text-paper/25" aria-hidden="true">|</span>
            <Link href="/terms" className="!text-paper/75 hover:!text-paper">
              Terms
            </Link>
            <span className="text-paper/25" aria-hidden="true">|</span>
            <Link href="/guidelines" className="!text-paper/75 hover:!text-paper">
              Guidelines
            </Link>
            <span className="text-paper/25" aria-hidden="true">|</span>
            <Link href="/contact" className="!text-paper/75 hover:!text-paper">
              Support
            </Link>
          </div>

          <p className="text-center text-xs text-paper/70 md:text-right">
            © 2026 ELITE ಕನ್ನಡಿಗ. Built for the Karnataka Free Fire community.
          </p>
        </div>
      </div>
    </footer>
  )
}
