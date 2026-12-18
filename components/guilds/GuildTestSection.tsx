'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  Dices,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react'
import type { Guild, GuildTest, GuildTestRegistration, Profile } from '../../lib/types'
import {
  fetchGuildTestRegistrations,
  fetchGuildTests,
  registerForGuildTest,
  supabase,
} from '../../lib/supabase'

interface GuildTestSectionProps {
  currentUserProfile: Profile | null
  guilds: Guild[]
  onNotify: (text: string, type?: 'success' | 'error') => void
  onTestAvailabilityChange?: (hasOpenTest: boolean) => void
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function GuildTestSection({
  currentUserProfile,
  guilds,
  onNotify,
  onTestAvailabilityChange,
}: GuildTestSectionProps) {
  const [tests, setTests] = useState<GuildTest[]>([])
  const [selectedTestId, setSelectedTestId] = useState<string>('')
  const [registrations, setRegistrations] = useState<GuildTestRegistration[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingRegs, setLoadingRegs] = useState(false)

  // Registration Form State
  const [playerName, setPlayerName] = useState('')
  const [freeFireUid, setFreeFireUid] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Search & Pagination for large candidate lists (1,000+ supported)
  const [searchQuery, setSearchQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(50)

  // Pre-fill from logged-in user's profile once available
  useEffect(() => {
    if (!currentUserProfile) return
    setPlayerName((prev) => prev || currentUserProfile.ign || currentUserProfile.username || '')
    setFreeFireUid((prev) => prev || currentUserProfile.free_fire_uid || '')
  }, [currentUserProfile])

  const loadTests = useCallback(async () => {
    try {
      const list = await fetchGuildTests(false)
      setTests(list)
      onTestAvailabilityChange?.(list.some((t) => t.is_registration_open))
      setSelectedTestId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev
        const openFirst = list.find((t) => t.is_registration_open)
        return openFirst?.id || list[0]?.id || ''
      })
    } finally {
      setLoading(false)
    }
  }, [onTestAvailabilityChange])

  const loadRegistrations = useCallback(async (testId: string, silent = false) => {
    if (!testId) {
      setRegistrations([])
      return
    }
    if (!silent) setLoadingRegs(true)
    try {
      const rows = await fetchGuildTestRegistrations(testId)
      setRegistrations(rows)
    } finally {
      if (!silent) setLoadingRegs(false)
    }
  }, [])

  useEffect(() => {
    loadTests()
  }, [loadTests])

  useEffect(() => {
    if (!selectedTestId) {
      setRegistrations([])
      return
    }
    loadRegistrations(selectedTestId)

    const channel = supabase
      .channel(`user_guild_test_${selectedTestId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'guild_test_registrations',
          filter: `guild_test_id=eq.${selectedTestId}`,
        },
        () => loadRegistrations(selectedTestId, true)
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'guild_tests',
        },
        () => loadTests()
      )
      .subscribe()

    const handleSync = () => {
      loadTests()
      loadRegistrations(selectedTestId, true)
    }
    window.addEventListener('guild_tests_updated', handleSync)

    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('guild_tests_updated', handleSync)
    }
  }, [selectedTestId, loadRegistrations, loadTests])

  const selectedTest = useMemo(
    () => tests.find((t) => t.id === selectedTestId) || null,
    [tests, selectedTestId]
  )

  const targetGuildName = useMemo(() => {
    if (!selectedTest?.guild_id) return null
    return guilds.find((g) => g.id === selectedTest.guild_id)?.name || null
  }, [selectedTest, guilds])

  const myRegistration = useMemo(() => {
    if (registrations.length === 0) return null
    const profileUid = currentUserProfile?.free_fire_uid?.trim()
    const inputUid = freeFireUid.trim()
    return (
      registrations.find(
        (r) =>
          (currentUserProfile?.id && r.user_id === currentUserProfile.id) ||
          (profileUid && r.free_fire_uid === profileUid) ||
          (inputUid && r.free_fire_uid === inputUid)
      ) || null
    )
  }, [registrations, currentUserProfile, freeFireUid])

  const myEntryNumber = useMemo(() => {
    if (!myRegistration) return null
    const idx = registrations.findIndex((r) => r.id === myRegistration.id)
    return idx >= 0 ? idx + 1 : null
  }, [myRegistration, registrations])

  const selectedPlayers = useMemo(
    () =>
      registrations
        .filter((r) => r.status === 'selected' || r.status === 'tested')
        .sort((a, b) => (a.selection_order ?? 999999) - (b.selection_order ?? 999999)),
    [registrations]
  )

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return registrations
    return registrations.filter(
      (r) =>
        r.player_name.toLowerCase().includes(q) ||
        r.free_fire_uid.toLowerCase().includes(q)
    )
  }, [registrations, searchQuery])

  const visibleRegistrations = useMemo(
    () => filteredRegistrations.slice(0, visibleCount),
    [filteredRegistrations, visibleCount]
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTest) return
    setSubmitting(true)
    try {
      const res = await registerForGuildTest({
        guildTestId: selectedTest.id,
        playerName,
        freeFireUid,
        userId: currentUserProfile?.id ?? null,
      })

      if (res.success) {
        onNotify(
          'Registered for Guild Test! Your name is now in the Admin Spin Wheel pool.'
        )
        await loadRegistrations(selectedTest.id, true)
      } else {
        onNotify(res.error || 'Could not complete registration.', 'error')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="border border-ink bg-[#FAF6F2] p-10 text-center text-xs font-bold uppercase tracking-[0.12em] text-muted">
        Loading guild test schedule...
      </div>
    )
  }

  if (tests.length === 0) {
    return (
      <div className="border border-ink border-l-4 border-l-brand-red bg-[#FDF5F5] p-8 text-center sm:p-12">
        <span className="mx-auto grid h-12 w-12 place-items-center border border-ink bg-ink text-paper">
          <Calendar size={22} />
        </span>
        <h3 className="mt-4 text-xl font-extrabold text-ink">
          No Guild Test Scheduled Right Now
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          The Admin has not announced an upcoming Guild Test yet. Check back soon for the next trial date, day, and timings.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Test Selector if more than 1 test is active */}
      {tests.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border border-ink bg-[#FAF6F2] p-3">
          <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
            Select Guild Test:
          </span>
          {tests.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTestId(t.id)}
              className={`border px-3 py-1.5 text-xs font-bold transition-colors ${
                t.id === selectedTestId
                  ? 'border-brand-red bg-brand-red text-paper'
                  : 'border-ink bg-paper text-ink hover:bg-surface'
              }`}
            >
              {t.title} ({t.test_date})
            </button>
          ))}
        </div>
      )}

      {selectedTest && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          {/* Left: Announced Schedule Details + Registration Form */}
          <div className="overflow-hidden border border-ink bg-[#FDF5F5]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-brand-red bg-ink px-5 py-4 text-paper sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 bg-brand-red" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-[0.1em]">
                  Guild Test Registration
                </span>
              </div>
              <span
                className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${
                  selectedTest.is_registration_open
                    ? 'bg-brand-red text-paper'
                    : 'bg-paper text-ink'
                }`}
              >
                {selectedTest.is_registration_open ? 'Registration Open' : 'Registration Closed'}
              </span>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">
                  {selectedTest.title}
                </h2>
                <span className="mt-2 block h-[3px] w-14 bg-brand-red" aria-hidden="true" />
                {targetGuildName && (
                  <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                    <Shield size={13} /> Target Guild: {targetGuildName}
                  </p>
                )}
              </div>

              {/* Date, Week Day, Timings Tiles */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="border border-ink/25 bg-paper p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                    <Calendar size={12} className="text-brand-red" /> Date
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-ink">
                    {formatReadableDate(selectedTest.test_date)}
                  </p>
                </div>

                <div className="border border-ink/25 bg-paper p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                    <Calendar size={12} className="text-brand-red" /> Week Day
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-brand-red">
                    {selectedTest.weekday}
                  </p>
                </div>

                <div className="border border-ink/25 bg-paper p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                    <Clock size={12} className="text-brand-red" /> Timings
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-ink">
                    {selectedTest.time_slot}
                  </p>
                </div>
              </div>

              {selectedTest.notes && (
                <div className="border border-ink/20 border-l-4 border-l-brand-red bg-paper p-3.5 text-xs font-medium text-ink">
                  <strong className="uppercase tracking-[0.06em] text-brand-red">Note: </strong>
                  {selectedTest.notes}
                </div>
              )}

              {/* Registration Status or Form */}
              {myRegistration ? (
                <div className="border-2 border-ink bg-paper p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em] text-brand-red">
                      <CheckCircle2 size={16} />
                      {myRegistration.status === 'selected'
                        ? 'You Were Selected on the Spin Wheel!'
                        : myRegistration.status === 'tested'
                          ? 'Guild Test Completed'
                          : 'Registered for Guild Test'}
                    </span>
                    {myEntryNumber && (
                      <span className="bg-ink px-2.5 py-1 font-mono text-xs font-bold text-paper">
                        Wheel Entry #{myEntryNumber}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="border border-rule bg-[#FAF6F2] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                        Registered Name
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-ink">
                        {myRegistration.player_name}
                      </p>
                    </div>
                    <div className="border border-rule bg-[#FAF6F2] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                        Free Fire UID
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-extrabold text-ink">
                        {myRegistration.free_fire_uid}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 flex items-center gap-2 text-xs text-muted">
                    <Dices size={14} className="shrink-0 text-brand-red" />
                    <span>
                      Your name is automatically loaded into the Admin&apos;s Guild Test Spin Wheel. Stay online during the test timings!
                    </span>
                  </p>
                </div>
              ) : selectedTest.is_registration_open ? (
                !currentUserProfile ? (
                  <div className="space-y-3 border border-ink bg-paper p-5">
                    <h3 className="text-sm font-extrabold uppercase tracking-[0.08em] text-ink">
                      Sign In Required to Register
                    </h3>
                    <p className="text-xs text-muted">
                      Please sign in or create your player account first so your Name &amp; UID are verified and added to the Admin Spin Wheel.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          window.dispatchEvent(new CustomEvent('open_auth_modal'))
                        }
                      }}
                      className="btn-brand w-full"
                    >
                      <Dices size={16} />
                      <span>Sign in / Register to Join Guild Test</span>
                    </button>
                  </div>
                ) : (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-4 border border-ink bg-paper p-5"
                >
                  <div className="border-b border-rule pb-2.5">
                    <h3 className="text-sm font-extrabold uppercase tracking-[0.08em] text-ink">
                      Enter Your Details to Join Wheel
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      Your name and UID will automatically appear in the Admin Spin Wheel for guild test selection.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                        Player Name (IGN) *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Enter your In-Game Name"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        className="field font-semibold"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                        Free Fire UID *
                      </label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        placeholder="e.g. 1928374650"
                        value={freeFireUid}
                        onChange={(e) => setFreeFireUid(e.target.value.replace(/\D/g, ''))}
                        className="field font-mono font-bold"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-brand w-full"
                  >
                    <Dices size={16} />
                    <span>
                      {submitting ? 'Registering...' : 'Register for Guild Test'}
                    </span>
                  </button>
                </form>
                )
              ) : (
                <div className="border border-ink bg-paper p-5 text-center">
                  <p className="text-sm font-bold text-ink">
                    Registration for this Guild Test is currently closed.
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Watch for the Admin&apos;s Spin Wheel draw or check back for the next scheduled date.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Selected Picks + Registered Pool */}
          <div className="space-y-5">
            {selectedPlayers.length > 0 && (
              <div className="overflow-hidden border border-ink bg-[#FDF5F5]">
                <div className="flex items-center justify-between border-b-[3px] border-brand-red bg-ink px-5 py-3.5 text-paper">
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em]">
                    <Sparkles size={14} className="text-brand-red" />
                    Selected via Spin Wheel ({selectedPlayers.length})
                  </span>
                </div>
                <div className="max-h-56 space-y-2 overflow-y-auto p-4">
                  {selectedPlayers.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 border border-ink/20 bg-paper px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="bg-brand-red px-2 py-0.5 font-mono text-[11px] font-bold text-paper">
                          #{p.selection_order || idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-ink">
                            {p.player_name}
                          </p>
                          <p className="font-mono text-[11px] text-muted">
                            UID: {p.free_fire_uid}
                          </p>
                        </div>
                      </div>
                      <span className="badge badge-ink shrink-0 uppercase">
                        <UserCheck size={11} /> {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-hidden border border-ink bg-[#FAF6F2]">
              <div className="flex items-center justify-between border-b-[3px] border-brand-red bg-ink px-5 py-3.5 text-paper">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em]">
                  <Users size={14} className="text-brand-red" />
                  Registered Players in Wheel ({registrations.length.toLocaleString()})
                </span>
                <button
                  type="button"
                  onClick={() => loadRegistrations(selectedTest.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-paper/80 hover:text-paper"
                >
                  <RefreshCw size={12} className={loadingRegs ? 'animate-spin' : ''} /> Refresh
                </button>
              </div>

              <div className="p-4">
                <div className="relative mb-3">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="text"
                    placeholder="Search registered player by Name or UID..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      setVisibleCount(50)
                    }}
                    className="field !py-2 pl-9 text-xs"
                  />
                </div>

                {visibleRegistrations.length === 0 ? (
                  <div className="border border-ink/15 bg-paper py-8 text-center text-xs text-muted">
                    {registrations.length === 0
                      ? 'Be the first player to register for this Guild Test!'
                      : 'No players match your search.'}
                  </div>
                ) : (
                  <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                    {visibleRegistrations.map((reg, idx) => (
                      <div
                        key={reg.id}
                        className="flex items-center justify-between gap-2 border border-ink/15 bg-paper px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="bg-ink px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                            #{idx + 1}
                          </span>
                          <span className="truncate font-bold text-ink">{reg.player_name}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-[11px] text-muted">
                            UID {reg.free_fire_uid}
                          </span>
                          {reg.status !== 'registered' && (
                            <span className="badge badge-brand !px-1.5 !py-0 text-[10px] uppercase">
                              {reg.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}

                    {filteredRegistrations.length > visibleCount && (
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 50)}
                        className="btn-secondary btn-sm mt-2 w-full"
                      >
                        Show 50 more ({(filteredRegistrations.length - visibleCount).toLocaleString()} remaining)
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
