'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BarChart3,
  LogIn,
  Shield,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { PlayerDashboard } from '../../components/dashboard/PlayerDashboard'
import { getUserProfile } from '../../lib/supabase'
import type { Profile } from '../../lib/types'

const quickLinks = [
  {
    label: 'Browse tournaments',
    description: 'Register your squad for the next event.',
    href: '/tournaments',
    icon: Trophy,
  },
  {
    label: 'Community leaderboard',
    description: 'See where you rank across the state.',
    href: '/leaderboard',
    icon: BarChart3,
  },
  {
    label: 'Achievements',
    description: 'Review unlocked badges and XP rewards.',
    href: '/achievements',
    icon: Shield,
  },
]

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [dashboardOpen, setDashboardOpen] = useState(true)

  async function loadUser() {
    try {
      setProfile(await getUserProfile())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUser()
  }, [])

  if (loading) {
    return (
      <SitePage>
        <div className="site-container flex min-h-[60vh] items-center justify-center py-24">
          <div className="w-full max-w-sm space-y-3 border border-rule bg-paper p-6">
            <div className="h-4 w-28 animate-pulse bg-surface" />
            <div className="h-10 w-3/4 animate-pulse bg-surface" />
            <div className="h-4 w-1/2 animate-pulse bg-surface" />
          </div>
        </div>
      </SitePage>
    )
  }

  if (!profile) {
    return (
      <SitePage>
        <div className="site-container flex min-h-[65vh] flex-col items-center justify-center py-24 text-center">
          <div className="hero-frame max-w-md bg-paper p-8">
            <span className="mx-auto grid h-12 w-12 place-items-center border border-ink bg-surface text-ink">
              <User size={22} />
            </span>
            <h1 className="mt-5 font-sans text-2xl font-bold tracking-tight text-ink">
              Player login required
            </h1>
            <p className="mt-2 text-sm text-muted">
              Sign in with your Free Fire IGN or UID to open your player dashboard,
              manage registrations, and follow live standings.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <Link href="/login" className="btn-primary w-full">
                <LogIn size={15} />
                Sign in / Register
              </Link>
              <Link href="/" className="btn-secondary w-full">
                Return home
              </Link>
            </div>
          </div>
        </div>
      </SitePage>
    )
  }

  return (
    <SitePage>
      <div className="site-container pb-16 sm:pb-24">
        <PageHeader
          kicker="Player HQ"
          accent="cobalt"
          title={
            <>
              {profile.ign || profile.username}
              <span className="text-brand-red">’s dashboard</span>
            </>
          }
          description="Manage your tournament registrations, review your profile, and keep track of everything happening in the arena."
          meta={
            <>
              <span className="badge badge-brand">
                <Sparkles size={12} />
                {profile.role === 'admin' ? 'Administrator' : 'Elite player'}
              </span>
              {profile.level && <span className="badge badge-ink">Level {profile.level}</span>}
            </>
          }
          actions={
            <button
              type="button"
              onClick={() => setDashboardOpen(true)}
              className="btn-primary"
            >
              Open dashboard
              <ArrowRight size={15} />
            </button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-3">
          {quickLinks.map((link) => {
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className="group flex flex-col border border-ink bg-paper p-5 transition-colors hover:bg-surface sm:p-6"
              >
                <span className="grid h-10 w-10 place-items-center border border-ink bg-ink text-paper transition-colors group-hover:bg-brand-red group-hover:border-brand-red">
                  <Icon size={18} />
                </span>
                <h2 className="mt-5 text-base font-bold text-ink">
                  {link.label}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {link.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.08em] text-ink transition-colors group-hover:text-brand-red">
                  Open
                  <ArrowRight size={13} />
                </span>
              </Link>
            )
          })}
        </div>

        <div className="mt-8 border border-ink bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-ink">
                Your full player dashboard is open
              </p>
              <p className="mt-1 text-xs text-muted">
                Edit your profile, review registrations, and manage your teams in
                the dashboard window.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDashboardOpen(true)}
              className="btn-secondary btn-sm shrink-0"
            >
              <User size={14} />
              Open profile
            </button>
          </div>
        </div>

        <PlayerDashboard
          isOpen={dashboardOpen}
          onClose={() => setDashboardOpen(false)}
          profile={profile}
          onProfileUpdated={loadUser}
        />
      </div>
    </SitePage>
  )
}
