'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import dynamic from 'next/dynamic'
import { ArrowRight, LogOut, Menu, Radio, Search, User, X } from 'lucide-react'
import type { Profile } from '../lib/types'
import { getUserProfile, supabase } from '../lib/supabase'
import { UserAvatar } from './ui/UserAvatar'

const AuthModal = dynamic(
  () => import('./auth/AuthModal').then((mod) => mod.AuthModal),
  { ssr: false }
)
const PlayerDashboard = dynamic(
  () => import('./dashboard/PlayerDashboard').then((mod) => mod.PlayerDashboard),
  { ssr: false }
)
const AdminDashboard = dynamic(
  () => import('./admin/AdminDashboard').then((mod) => mod.AdminDashboard),
  { ssr: false }
)

const logoUrl = '/logo.png'

const navItems = [
  { name: 'Home', path: '/' },
  { name: 'Tournaments', path: '/tournaments' },
  { name: 'Live', path: '/live', isLive: true },
  { name: 'Leaderboard', path: '/leaderboard' },
  { name: 'Guilds', path: '/guilds' },
  { name: 'Achievements', path: '/achievements' },
]

const searchLinks = [
  { label: 'Tournaments', description: 'Browse brackets, rules, and register your squad', href: '/tournaments' },
  { label: 'Live standings', description: 'Points table, match results, and broadcasts', href: '/live' },
  { label: 'Leaderboard', description: 'Login streaks, Gun Gods, and Movement Gods', href: '/leaderboard' },
  { label: 'Elite Army Guild', description: 'Hall of Fame, squad hierarchy, and roster', href: '/guilds' },
  { label: 'Achievements', description: 'Unlocked hall of fame badges and XP rewards', href: '/achievements' },
  { label: 'Contact support', description: 'Email support and community Discord channels', href: '/contact' },
]

export function Navbar() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [authLoading, setAuthLoading] = useState(true)
  const [userProfile, setUserProfile] = useState<Profile | null>(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [dashboardOpen, setDashboardOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function init() {
      try {
        const prof = await getUserProfile()
        if (isMounted) {
          setUserProfile(prof)
          setAuthLoading(false)
        }
      } catch {
        if (isMounted) setAuthLoading(false)
      }
    }

    init()

    const handleOpenDashboard = async (event: Event) => {
      const role = (event as CustomEvent<{ role?: string }>).detail?.role
      const prof = await loadUser()
      if (!prof) {
        setAuthModalOpen(true)
        return
      }
      const effectiveRole = role || prof.role
      if (effectiveRole === 'admin') {
        setAdminOpen(true)
        setDashboardOpen(false)
      } else {
        setDashboardOpen(true)
        setAdminOpen(false)
      }
    }

    const handleOpenAuthModal = () => {
      setAuthModalOpen(true)
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('open_player_dashboard', handleOpenDashboard)
      window.addEventListener('open_auth_modal', handleOpenAuthModal)
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async () => {
      const prof = await getUserProfile()
      if (isMounted) {
        setUserProfile(prof)
        setAuthLoading(false)
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
      if (typeof window !== 'undefined') {
        window.removeEventListener('open_player_dashboard', handleOpenDashboard)
        window.removeEventListener('open_auth_modal', handleOpenAuthModal)
      }
    }
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
  }, [pathname])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const isOverlayOpen = menuOpen || searchOpen || adminOpen || dashboardOpen
    document.body.style.overflow = isOverlayOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen, searchOpen, adminOpen, dashboardOpen])

  useEffect(() => {
    if (!menuOpen && !searchOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen, searchOpen])

  async function loadUser() {
    const prof = await getUserProfile()
    setUserProfile(prof)
    return prof
  }

  const handleAuthSuccess = async (role: 'admin' | 'user') => {
    await loadUser()
    setAuthLoading(false)
    setAuthModalOpen(false)
    if (role === 'admin') {
      setAdminOpen(true)
      setDashboardOpen(false)
    } else {
      setDashboardOpen(false)
      setAdminOpen(false)
    }
  }

  const handleProfileClick = () => {
    setMenuOpen(false)
    if (!userProfile) {
      setAuthModalOpen(true)
      return
    }
    if (userProfile.role === 'admin') {
      setAdminOpen(true)
      setDashboardOpen(false)
    } else {
      setDashboardOpen(true)
      setAdminOpen(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUserProfile(null)
    setAdminOpen(false)
    setDashboardOpen(false)
    setAuthLoading(false)
    setMenuOpen(false)
  }

  const filteredLinks = searchLinks.filter((item) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    )
  })

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-[99] border-b-2 border-brand-red bg-gradient-to-r from-[#0c080a] via-[#130b0e] to-[#0c080a] shadow-[0_6px_24px_rgba(237,28,36,0.22)]">
        {/* Mobile & Tablet Bar (< 1024px): single dark bar */}
        <div className="lg:hidden">
          <div className="site-container flex h-[72px] items-center justify-between gap-2 sm:h-20 sm:gap-3">
            <Link
              href="/"
              className="flex min-w-0 items-center gap-2 sm:gap-3"
              aria-label="ELITE ಕನ್ನಡಿಗ home"
            >
              <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-brand-red/80 bg-black min-[375px]:h-11 min-[375px]:w-11 min-[420px]:h-12 min-[420px]:w-12 sm:h-14 sm:w-14">
                <img
                  src="/navbar-logo.jpg"
                  alt="ELITE ಕನ್ನಡಿಗ"
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="flex min-w-0 items-baseline gap-1 whitespace-nowrap leading-none sm:gap-1.5">
                <span className="text-[20px] font-black italic tracking-tight !text-paper min-[375px]:text-[22px] min-[420px]:text-[24px] sm:text-[26px]">
                  ELITE
                </span>
                <span className="font-kannada text-[18px] font-extrabold text-brand-red min-[375px]:text-[20px] min-[420px]:text-[22px] sm:text-[24px]">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </Link>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-grid h-8 w-8 place-items-center rounded-md border border-paper/20 bg-paper/5 text-paper transition-colors duration-150 hover:border-brand-red hover:text-brand-red sm:h-10 sm:w-10"
                aria-label="Search"
              >
                <Search className="h-3.5 w-3.5 sm:h-[17px] sm:w-[17px]" />
              </button>

              {userProfile ? (
                <button
                  type="button"
                  onClick={handleProfileClick}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-paper/25 bg-paper/10 px-1.5 text-xs font-bold text-paper transition-colors duration-150 hover:border-brand-red sm:h-10 sm:gap-2 sm:px-2.5 sm:text-sm"
                  aria-label={`${userProfile.ign || userProfile.username} profile`}
                >
                  <UserAvatar
                    src={userProfile.avatar_url}
                    name={userProfile.ign || userProfile.username}
                    size="xs"
                    className="h-5 w-5 sm:h-6 sm:w-6"
                  />
                  <span className="hidden max-w-[90px] truncate sm:inline">
                    {userProfile.ign || userProfile.username}
                  </span>
                </button>
              ) : authLoading ? (
                <span className="h-8 w-8 rounded-md border border-paper/15 bg-paper/5 sm:h-10 sm:w-10" />
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md bg-brand-red px-2 text-[10px] font-extrabold uppercase tracking-[0.04em] !text-paper shadow-[0_2px_10px_rgba(237,28,36,0.4)] transition-colors duration-150 hover:bg-paper hover:!text-ink sm:h-10 sm:gap-1.5 sm:px-3.5 sm:text-xs sm:tracking-[0.06em]"
                >
                  <User className="h-3 w-3 sm:h-[14px] sm:w-[14px]" />
                  <span>Sign in</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-grid h-8 w-8 place-items-center rounded-md border border-paper/25 bg-paper/5 text-paper transition-colors duration-150 hover:border-brand-red hover:bg-brand-red sm:h-10 sm:w-10"
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={menuOpen}
                aria-controls="mobile-navigation"
              >
                {menuOpen ? <X className="h-4 w-4 sm:h-[19px] sm:w-[19px]" /> : <Menu className="h-4 w-4 sm:h-[19px] sm:w-[19px]" />}
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Unified Dark Esports Bar (>= 1024px) */}
        <div className="hidden lg:block">
          <div className="site-container flex h-20 items-center justify-between gap-3 xl:h-[84px] xl:gap-4">
            <Link
              href="/"
              className="group flex h-14 shrink-0 items-center gap-2.5 xl:gap-3"
              aria-label="ELITE ಕನ್ನಡಿಗ home"
            >
              <span className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-brand-red/80 bg-black transition-transform duration-150 group-hover:scale-105 xl:h-14 xl:w-14">
                <img
                  src="/navbar-logo.jpg"
                  alt="ELITE ಕನ್ನಡಿಗ"
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="flex items-baseline gap-1.5 whitespace-nowrap leading-none">
                <span className="text-[24px] font-black italic tracking-[-0.02em] !text-paper xl:text-[28px]">
                  ELITE
                </span>
                <span className="font-kannada text-[22px] font-extrabold text-brand-red xl:text-[25px]">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </Link>

            <nav
              className="flex items-center gap-1 xl:gap-2"
              aria-label="Primary"
            >
              {navItems.map((item) => {
                const isActive =
                  item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)
                return (
                  <Link
                    key={item.name}
                    href={item.path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-md px-2.5 text-[15px] font-bold whitespace-nowrap transition-all duration-150 xl:px-3.5 xl:text-[17px] ${
                      isActive
                        ? 'border border-brand-red/80 bg-brand-red/20 !text-paper shadow-[0_0_12px_rgba(237,28,36,0.3)]'
                        : 'border border-transparent !text-paper/80 hover:bg-paper/5 hover:!text-paper'
                    }`}
                  >
                    {item.isLive && (
                      <Radio size={15} className="shrink-0 text-brand-red animate-pulse" aria-hidden="true" />
                    )}
                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </nav>

            <div className="flex h-10 shrink-0 items-center gap-2 xl:gap-2.5">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-paper/20 bg-paper/5 px-3 text-xs font-medium text-paper/70 transition-colors duration-150 hover:border-brand-red/70 hover:text-paper xl:w-[165px] xl:justify-start"
                aria-label="Search site"
              >
                <Search size={14} className="shrink-0 text-paper/65" />
                <span className="hidden truncate xl:inline">Search tournaments, players...</span>
              </button>

              {userProfile ? (
                <div className="flex h-9 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleProfileClick}
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-paper/25 bg-paper/10 px-2.5 text-left transition-colors duration-150 hover:border-brand-red xl:px-3"
                    title={`${userProfile.ign || userProfile.username} profile`}
                  >
                    <UserAvatar
                      src={userProfile.avatar_url}
                      name={userProfile.ign || userProfile.username}
                      size="xs"
                      className="h-6 w-6"
                    />
                    <span className="min-w-0">
                      <span className="block max-w-[100px] truncate text-xs font-bold leading-tight text-paper xl:max-w-[120px]">
                        {userProfile.ign || userProfile.username}
                      </span>
                      <span className="block text-[9px] font-extrabold uppercase tracking-[0.08em] leading-none text-brand-red">
                        {userProfile.role === 'admin' ? 'Admin' : 'Player'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-paper/20 bg-paper/5 px-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-paper/85 transition-colors duration-150 hover:border-brand-red hover:bg-brand-red hover:text-paper"
                    aria-label="Log out"
                    title="Log out"
                  >
                    <LogOut size={14} />
                  </button>
                </div>
              ) : authLoading ? (
                <span className="h-9 w-24 rounded-md border border-paper/15 bg-paper/5" />
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-red px-4 text-xs font-extrabold uppercase tracking-[0.05em] !text-paper shadow-[0_2px_12px_rgba(237,28,36,0.45)] transition-all duration-150 hover:bg-paper hover:!text-ink"
                >
                  <User size={14} />
                  <span>Sign in</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Full-screen Mobile Menu below 64px bar */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          className="fixed inset-x-0 bottom-0 top-16 z-[98] flex flex-col justify-between overflow-y-auto border-t border-ink bg-paper p-4 lg:hidden"
        >
          <div>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                setSearchOpen(true)
              }}
              className="mb-4 flex min-h-[46px] w-full items-center gap-3 border border-input-border bg-paper px-3 text-base font-medium text-muted transition-colors hover:border-ink hover:text-ink"
            >
              <Search size={18} />
              <span>Search the arena...</span>
            </button>

            <nav aria-label="Mobile" className="border-t border-rule">
              {navItems.map((item) => {
                const isActive =
                  item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)
                return (
                  <Link
                    key={item.name}
                    href={item.path}
                    onClick={() => setMenuOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center justify-between border-b border-rule py-4 text-[28px] leading-[32px] tracking-[-0.02em] ${
                      isActive ? 'font-extrabold text-brand-red' : 'font-bold text-ink'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.isLive && (
                        <span
                          className={`h-2.5 w-2.5 shrink-0 ${
                            isActive ? 'bg-brand-red' : 'bg-ink'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      {item.name}
                    </span>
                    <ArrowRight size={20} className={isActive ? 'text-brand-red' : 'text-ink'} />
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="mt-6 border-t border-ink pt-4">
            {userProfile ? (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleProfileClick}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <UserAvatar
                    src={userProfile.avatar_url}
                    name={userProfile.ign || userProfile.username}
                    size="sm"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-base font-bold text-ink">
                      {userProfile.ign || userProfile.username}
                    </span>
                    <span className="block text-xs font-bold uppercase tracking-wider text-cobalt">
                      Open {userProfile.role === 'admin' ? 'Admin console' : 'Player HQ'}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-danger btn-sm shrink-0"
                >
                  Log out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  setAuthModalOpen(true)
                }}
                className="btn-primary w-full"
              >
                <User size={18} />
                Sign in / Register
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <div
          className="modal-overlay items-start pt-16 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="Search ELITE Kannada"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setSearchOpen(false)
          }}
        >
          <div className="dropdown-frame w-full max-w-xl bg-paper">
            <div className="flex items-center gap-3 border-b border-ink px-4 py-3">
              <Search size={18} className="shrink-0 text-ink" />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search pages, tournaments, players..."
                className="h-10 w-full border-0 bg-paper px-0 text-base font-medium text-ink placeholder:text-placeholder focus:outline-none"
                autoFocus
                aria-label="Search"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="inline-grid h-11 w-11 shrink-0 place-items-center border border-transparent text-ink transition-colors hover:border-ink hover:bg-surface"
                aria-label="Close search"
              >
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[55vh] divide-y divide-rule overflow-y-auto">
              {filteredLinks.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted">
                  No pages match &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                filteredLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-surface"
                  >
                    <span>
                      <span className="block text-base font-bold text-ink">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted">
                        {item.description}
                      </span>
                    </span>
                    <ArrowRight size={16} className="shrink-0 text-ink" />
                  </Link>
                ))
              )}
            </div>
            <div className="border-t border-rule bg-surface px-4 py-3">
              <p className="text-xs font-medium text-muted">
                Tip: use the filter chips on Tournaments to filter live events. Press Esc to close.
              </p>
            </div>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
      <PlayerDashboard
        isOpen={dashboardOpen}
        onClose={() => setDashboardOpen(false)}
        profile={userProfile}
        onProfileUpdated={() => loadUser()}
      />
      <AdminDashboard isOpen={adminOpen} onClose={() => setAdminOpen(false)} />
    </>
  )
}
