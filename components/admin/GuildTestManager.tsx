'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  Dices,
  Edit2,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import type {
  Guild,
  GuildTest,
  GuildTestRegistration,
  GuildTestRegistrationStatus,
} from '../../lib/types'
import {
  deleteGuildTest,
  deleteGuildTestRegistration,
  fetchGuildTestRegistrations,
  fetchGuildTests,
  registerForGuildTest,
  supabase,
  updateGuildTestRegistrationStatus,
  upsertGuildTest,
} from '../../lib/supabase'
import { GuildTestWheel, type GuildWheelEntry } from './GuildTestWheel'

interface GuildTestManagerProps {
  guilds: Guild[]
  onNotify: (text: string, type?: 'success' | 'error') => void
}

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

const TIMING_PRESETS = [
  '6:00 PM – 8:00 PM IST',
  '7:00 PM – 9:00 PM IST',
  '8:00 PM – 10:00 PM IST',
  '9:00 PM – 11:00 PM IST',
]

function getWeekdayFromDateString(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return WEEKDAYS[dt.getDay()] || ''
}

function getTodayDateString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function cryptoRandomIndex(max: number): number {
  if (max <= 1) return 0
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1)
    const limit = Math.floor(0xffffffff / max) * max
    let rand = 0
    do {
      window.crypto.getRandomValues(arr)
      rand = arr[0]
    } while (rand >= limit)
    return rand % max
  }
  return Math.floor(Math.random() * max)
}

export function GuildTestManager({ guilds, onNotify }: GuildTestManagerProps) {
  const [tests, setTests] = useState<GuildTest[]>([])
  const [selectedTestId, setSelectedTestId] = useState<string>('')
  const [registrations, setRegistrations] = useState<GuildTestRegistration[]>([])
  const [loadingTests, setLoadingTests] = useState(true)
  const [loadingRegs, setLoadingRegs] = useState(false)

  // Announce / Edit Test Form
  const [editingTestId, setEditingTestId] = useState<string | null>(null)
  const [title, setTitle] = useState('Official Guild Trial Test')
  const [testDate, setTestDate] = useState(getTodayDateString())
  const [weekday, setWeekday] = useState(getWeekdayFromDateString(getTodayDateString()))
  const [timeSlot, setTimeSlot] = useState('7:00 PM – 9:00 PM IST')
  const [guildId, setGuildId] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(true)
  const [savingTest, setSavingTest] = useState(false)

  // Spin Wheel State
  const [poolMode, setPoolMode] = useState<'waiting' | 'all'>('waiting')
  const [spinning, setSpinning] = useState(false)
  const [targetIndex, setTargetIndex] = useState<number | null>(null)
  const [revealedRegId, setRevealedRegId] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)

  const pendingSpinRegIdRef = useRef<string | null>(null)
  const spinningRef = useRef(false)

  // Search & Pagination for 1,000+ Registrations Table
  const [searchQuery, setSearchQuery] = useState('')
  const [visibleLimit, setVisibleLimit] = useState(100)

  // Optional Admin Quick-Add Player to Wheel
  const [quickName, setQuickName] = useState('')
  const [quickUid, setQuickUid] = useState('')
  const [addingQuick, setAddingQuick] = useState(false)

  useEffect(() => {
    spinningRef.current = spinning
  }, [spinning])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !spinning) {
        setIsFullscreen(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isFullscreen, spinning])

  const loadTests = useCallback(async () => {
    setLoadingTests(true)
    try {
      const list = await fetchGuildTests(true)
      setTests(list)
      setSelectedTestId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev
        return list[0]?.id || ''
      })
    } finally {
      setLoadingTests(false)
    }
  }, [])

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

    // Realtime subscription: whenever a player registers on /guilds, wheel updates automatically
    const channel = supabase
      .channel(`guild_test_regs_${selectedTestId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'guild_test_registrations',
          filter: `guild_test_id=eq.${selectedTestId}`,
        },
        () => {
          if (!spinningRef.current) {
            loadRegistrations(selectedTestId, true)
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'guild_tests',
        },
        () => {
          loadTests()
        }
      )
      .subscribe()

    const handleLocalSync = () => {
      if (!spinningRef.current) {
        loadRegistrations(selectedTestId, true)
      }
      loadTests()
    }
    window.addEventListener('guild_tests_updated', handleLocalSync)

    // Fallback lightweight sync every 8s in case Realtime socket is idle/blocked
    const pollTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      if (!spinningRef.current) {
        loadRegistrations(selectedTestId, true)
      }
    }, 8000)

    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('guild_tests_updated', handleLocalSync)
      window.clearInterval(pollTimer)
    }
  }, [selectedTestId, loadRegistrations, loadTests])

  const selectedTest = useMemo(
    () => tests.find((t) => t.id === selectedTestId) || null,
    [tests, selectedTestId]
  )

  const handleDateChange = (nextDate: string) => {
    setTestDate(nextDate)
    const derived = getWeekdayFromDateString(nextDate)
    if (derived) setWeekday(derived)
  }

  const resetTestForm = () => {
    const today = getTodayDateString()
    setEditingTestId(null)
    setTitle('Official Guild Trial Test')
    setTestDate(today)
    setWeekday(getWeekdayFromDateString(today))
    setTimeSlot('7:00 PM – 9:00 PM IST')
    setGuildId('')
    setNotes('')
    setIsRegistrationOpen(true)
  }

  const startEditTest = (test: GuildTest) => {
    setEditingTestId(test.id)
    setTitle(test.title || 'Official Guild Trial Test')
    setTestDate(test.test_date || getTodayDateString())
    setWeekday(test.weekday || getWeekdayFromDateString(test.test_date))
    setTimeSlot(test.time_slot || '')
    setGuildId(test.guild_id || '')
    setNotes(test.notes || '')
    setIsRegistrationOpen(test.is_registration_open !== false)
  }

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testDate || !weekday.trim() || !timeSlot.trim()) {
      onNotify('Date, week day, and timings are required.', 'error')
      return
    }
    setSavingTest(true)
    try {
      const res = await upsertGuildTest({
        id: editingTestId || undefined,
        title: title.trim() || 'Official Guild Trial Test',
        test_date: testDate,
        weekday: weekday.trim(),
        time_slot: timeSlot.trim(),
        guild_id: guildId || null,
        notes: notes.trim(),
        is_registration_open: isRegistrationOpen,
        is_active: true,
      })

      if (res.success && res.data) {
        onNotify(
          editingTestId
            ? 'Guild test announcement updated!'
            : 'Guild test announced! Players can now register from the Guild tab.'
        )
        setSelectedTestId(res.data.id)
        resetTestForm()
        await loadTests()
      } else {
        onNotify(res.error || 'Failed to save guild test.', 'error')
      }
    } finally {
      setSavingTest(false)
    }
  }

  const handleToggleRegistrationOpen = async (test: GuildTest) => {
    const nextOpen = !test.is_registration_open
    const res = await upsertGuildTest({
      ...test,
      is_registration_open: nextOpen,
    })
    if (res.success) {
      onNotify(nextOpen ? 'Guild test registration opened.' : 'Guild test registration closed.')
      await loadTests()
    } else {
      onNotify(res.error || 'Failed to update registration status.', 'error')
    }
  }

  const handleDeleteTest = async (test: GuildTest) => {
    if (!window.confirm(`Delete "${test.title}" and all its registrations?`)) return
    const res = await deleteGuildTest(test.id)
    if (res.success) {
      if (editingTestId === test.id) resetTestForm()
      setRevealedRegId(null)
      setTargetIndex(null)
      onNotify('Guild test deleted.')
      await loadTests()
    } else {
      onNotify(res.error || 'Failed to delete guild test.', 'error')
    }
  }

  // Wheel Pool & Entries
  const waitingPool = useMemo(
    () => registrations.filter((r) => r.status === 'registered'),
    [registrations]
  )

  const selectedCandidates = useMemo(
    () =>
      registrations
        .filter((r) => r.status === 'selected' || r.status === 'tested')
        .sort((a, b) => (a.selection_order ?? 999999) - (b.selection_order ?? 999999)),
    [registrations]
  )

  const wheelPool = useMemo(
    () => (poolMode === 'waiting' ? waitingPool : registrations),
    [poolMode, waitingPool, registrations]
  )

  const wheelEntries: GuildWheelEntry[] = useMemo(
    () =>
      wheelPool.map((r) => ({
        id: r.id,
        label: r.player_name,
        uid: r.free_fire_uid,
      })),
    [wheelPool]
  )

  const revealedCandidate = useMemo(
    () => (revealedRegId ? registrations.find((r) => r.id === revealedRegId) || null : null),
    [revealedRegId, registrations]
  )

  const handleSpin = (excludeId?: string) => {
    if (spinning || wheelEntries.length === 0) return
    const candidates =
      excludeId && wheelEntries.length > 1
        ? wheelEntries.filter((e) => e.id !== excludeId)
        : wheelEntries
    if (candidates.length === 0) return

    const chosen = candidates[cryptoRandomIndex(candidates.length)]
    const idx = wheelEntries.findIndex((e) => e.id === chosen.id)
    if (idx < 0) return

    pendingSpinRegIdRef.current = chosen.id
    setRevealedRegId(null)
    setTargetIndex(idx)
    setSpinning(true)
  }

  const handleSpinEnd = useCallback(() => {
    setSpinning(false)
    setRevealedRegId(pendingSpinRegIdRef.current)
    // Refresh in case new players registered while the wheel was spinning
    if (selectedTestId) {
      loadRegistrations(selectedTestId, true)
    }
  }, [selectedTestId, loadRegistrations])

  const handleUpdateRegStatus = async (
    reg: GuildTestRegistration,
    nextStatus: GuildTestRegistrationStatus
  ) => {
    setUpdatingStatusId(reg.id)
    try {
      const nextOrder =
        nextStatus === 'selected'
          ? registrations.reduce((max, r) => Math.max(max, r.selection_order || 0), 0) + 1
          : undefined
      const res = await updateGuildTestRegistrationStatus(reg.id, nextStatus, nextOrder)
      if (res.success) {
        onNotify(
          nextStatus === 'selected'
            ? `${reg.player_name} (UID ${reg.free_fire_uid}) selected for Guild Test!`
            : nextStatus === 'tested'
              ? `${reg.player_name} marked as tested.`
              : `${reg.player_name} returned to wheel pool.`
        )
        if (revealedRegId === reg.id && nextStatus !== 'registered') {
          setRevealedRegId(null)
          setTargetIndex(null)
          pendingSpinRegIdRef.current = null
        }
        if (selectedTestId) {
          await loadRegistrations(selectedTestId, true)
        }
      } else {
        onNotify(res.error || 'Failed to update player status.', 'error')
      }
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const handleDeleteRegistration = async (reg: GuildTestRegistration) => {
    if (!window.confirm(`Remove ${reg.player_name} (UID ${reg.free_fire_uid}) from this Guild Test?`)) {
      return
    }
    const res = await deleteGuildTestRegistration(reg.id)
    if (res.success) {
      if (revealedRegId === reg.id) {
        setRevealedRegId(null)
        setTargetIndex(null)
      }
      onNotify(`${reg.player_name} removed.`)
      if (selectedTestId) await loadRegistrations(selectedTestId, true)
    } else {
      onNotify(res.error || 'Failed to remove registration.', 'error')
    }
  }

  const handleQuickAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTestId) return
    setAddingQuick(true)
    try {
      const res = await registerForGuildTest({
        guildTestId: selectedTestId,
        playerName: quickName,
        freeFireUid: quickUid,
      })
      if (res.success) {
        onNotify(`${quickName.trim()} added to the Guild Test Spin Wheel!`)
        setQuickName('')
        setQuickUid('')
        await loadRegistrations(selectedTestId, true)
      } else {
        onNotify(res.error || 'Failed to add player.', 'error')
      }
    } finally {
      setAddingQuick(false)
    }
  }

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
    () => filteredRegistrations.slice(0, visibleLimit),
    [filteredRegistrations, visibleLimit]
  )

  return (
    <div className="space-y-6">
      {/* 1. ANNOUNCE / EDIT GUILD TEST SCHEDULE */}
      <div className="border border-ink bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
              <Calendar size={17} />
            </span>
            <div>
              <h4 className="text-sm font-bold uppercase tracking-[0.1em] text-ink sm:text-base">
                {editingTestId ? 'Edit Guild Test Announcement' : 'Announce Guild Test'}
              </h4>
              <p className="text-xs text-muted">
                Set the test date, week day, and timings. Users register from the Guild tab and enter the Spin Wheel automatically.
              </p>
            </div>
          </div>

          {editingTestId && (
            <button type="button" onClick={resetTestForm} className="btn-secondary btn-sm">
              <X size={13} /> Cancel edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveTest} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                Test Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Official Guild Trial Test"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="field font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                Test Date *
              </label>
              <input
                type="date"
                required
                value={testDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="field font-bold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                Week Day *
              </label>
              <select
                required
                value={weekday}
                onChange={(e) => setWeekday(e.target.value)}
                className="field font-bold"
              >
                {WEEKDAYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                Timings *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 7:00 PM – 9:00 PM IST"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="field font-semibold"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
              Timing presets:
            </span>
            {TIMING_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTimeSlot(preset)}
                className={`border px-2 py-1 text-[11px] font-bold transition-colors ${
                  timeSlot === preset
                    ? 'border-ink bg-ink text-paper'
                    : 'border-rule bg-paper text-ink hover:border-ink'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                Target Guild (Optional)
              </label>
              <select
                value={guildId}
                onChange={(e) => setGuildId(e.target.value)}
                className="field"
              >
                <option value="">All Guilds / General Recruitment Test</option>
                {guilds.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                Test Instructions / Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. 1v1 Custom Room · Be online 15 mins before timings"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="field"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink">
              <input
                type="checkbox"
                checked={isRegistrationOpen}
                onChange={(e) => setIsRegistrationOpen(e.target.checked)}
                className="h-4 w-4 accent-brand-red"
              />
              <span>Open user registration immediately</span>
            </label>

            <button type="submit" disabled={savingTest} className="btn-primary">
              <Plus size={15} />
              <span>
                {savingTest
                  ? 'Saving...'
                  : editingTestId
                    ? 'Save Test Changes'
                    : 'Announce Guild Test'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* 2. ANNOUNCED TESTS LIST & ACTIVE SELECTOR */}
      <div className="border border-ink bg-paper p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-ink">
            Announced Guild Tests ({tests.length})
          </h4>
          <button
            type="button"
            onClick={loadTests}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {loadingTests ? (
          <div className="border border-rule bg-surface p-6 text-center text-xs font-bold uppercase text-muted">
            Loading guild tests...
          </div>
        ) : tests.length === 0 ? (
          <div className="border border-rule bg-surface p-6 text-center text-xs text-muted">
            No guild tests announced yet. Use the form above to announce your first guild test schedule.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {tests.map((test) => {
              const isSelected = test.id === selectedTestId
              return (
                <div
                  key={test.id}
                  className={`flex flex-col justify-between gap-3 border p-4 transition-colors ${
                    isSelected
                      ? 'border-ink border-l-4 border-l-brand-red bg-[#FDF5F5]'
                      : 'border-rule bg-surface hover:border-ink'
                  }`}
                >
                  <div
                    onClick={() => {
                      if (!spinning) {
                        setSelectedTestId(test.id)
                        setRevealedRegId(null)
                        setTargetIndex(null)
                      }
                    }}
                    className="cursor-pointer space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`badge ${
                          test.is_registration_open ? 'badge-brand' : 'badge-ink'
                        }`}
                      >
                        {test.is_registration_open ? 'Registration Open' : 'Closed'}
                      </span>
                      {isSelected && <span className="badge badge-ink">Active in Wheel</span>}
                    </div>
                    <p className="text-sm font-extrabold text-ink">{test.title}</p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted">
                      <span className="inline-flex items-center gap-1 text-ink">
                        <Calendar size={12} className="text-brand-red" />
                        {test.test_date} ({test.weekday})
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink">
                        <Clock size={12} className="text-brand-red" />
                        {test.time_slot}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-2.5">
                    <button
                      type="button"
                      disabled={spinning}
                      onClick={() => {
                        setSelectedTestId(test.id)
                        setRevealedRegId(null)
                        setTargetIndex(null)
                      }}
                      className={`btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      <Dices size={13} />
                      <span>{isSelected ? 'Loaded in Wheel' : 'Load Spin Wheel'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleRegistrationOpen(test)}
                        className="grid h-8 w-8 place-items-center border border-rule bg-paper text-ink hover:border-ink"
                        title={
                          test.is_registration_open ? 'Close registration' : 'Open registration'
                        }
                      >
                        {test.is_registration_open ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditTest(test)}
                        className="grid h-8 w-8 place-items-center border border-rule bg-paper text-ink hover:border-ink"
                        title="Edit guild test"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTest(test)}
                        className="grid h-8 w-8 place-items-center border border-rule bg-paper text-muted hover:border-brand-red hover:bg-brand-red hover:text-paper"
                        title="Delete guild test"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 3. LIVE SPIN WHEEL & REGISTRANT POOL (SUPPORTS 1,000+ NAMES) */}
      {selectedTest && (
        <div className="space-y-6 border border-ink bg-paper p-5">
          {/* Wheel Toolbar */}
          <div className="flex flex-col gap-3 border-b border-ink pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Dices size={18} className="text-brand-red" />
                <h4 className="text-base font-extrabold uppercase tracking-tight text-ink">
                  Guild Test Spin Wheel — {selectedTest.title}
                </h4>
                <span className="badge badge-brand tabular-nums">
                  {registrations.length.toLocaleString()} Registered
                </span>
                <span className="badge tabular-nums">
                  {waitingPool.length.toLocaleString()} In Wheel Pool
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {selectedTest.test_date} ({selectedTest.weekday}) · {selectedTest.time_slot} · New user registrations appear automatically on the wheel.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex border border-ink">
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => {
                    setPoolMode('waiting')
                    setRevealedRegId(null)
                    setTargetIndex(null)
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                    poolMode === 'waiting'
                      ? 'bg-ink text-paper'
                      : 'bg-paper text-ink hover:bg-surface'
                  }`}
                >
                  Waiting Pool ({waitingPool.length})
                </button>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => {
                    setPoolMode('all')
                    setRevealedRegId(null)
                    setTargetIndex(null)
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                    poolMode === 'all'
                      ? 'bg-ink text-paper'
                      : 'bg-paper text-ink hover:bg-surface'
                  }`}
                >
                  All ({registrations.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                className="btn-secondary btn-sm"
              >
                <Maximize2 size={14} /> Fullscreen
              </button>

              <button
                type="button"
                onClick={() => loadRegistrations(selectedTest.id)}
                disabled={loadingRegs || spinning}
                className="btn-secondary btn-sm"
              >
                <RefreshCw size={14} className={loadingRegs ? 'animate-spin' : ''} /> Sync
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start">
            {/* Left: Spin Wheel Canvas + Spin Action + Result Reveal */}
            <div className="space-y-4 border border-ink bg-[#FAF6F2] p-4 sm:p-6">
              <GuildTestWheel
                entries={wheelEntries}
                targetIndex={targetIndex}
                spinning={spinning}
                onSpinEnd={handleSpinEnd}
              />

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={spinning || wheelEntries.length === 0}
                  onClick={() => handleSpin()}
                  className="btn-brand btn-lg w-full sm:w-auto"
                >
                  <Dices size={18} />
                  <span>
                    {spinning
                      ? 'Spinning Wheel...'
                      : wheelEntries.length === 0
                        ? 'No Candidates in Pool'
                        : `Spin Wheel (${wheelEntries.length.toLocaleString()} Players)`}
                  </span>
                </button>
              </div>

              {revealedCandidate && !spinning && (
                <div className="border-2 border-ink border-l-[6px] border-l-brand-red bg-paper p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.1em] text-brand-red">
                      <Sparkles size={14} /> Wheel Selected Candidate
                    </span>
                    <span className="badge badge-ink font-mono">
                      UID {revealedCandidate.free_fire_uid}
                    </span>
                  </div>

                  <p className="mt-2 text-2xl font-extrabold text-ink">
                    {revealedCandidate.player_name}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Status: <strong className="uppercase text-ink">{revealedCandidate.status}</strong>
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {revealedCandidate.status !== 'selected' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === revealedCandidate.id}
                        onClick={() => handleUpdateRegStatus(revealedCandidate, 'selected')}
                        className="btn-primary btn-sm"
                      >
                        <UserCheck size={14} />
                        <span>Select for Guild Test</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={updatingStatusId === revealedCandidate.id}
                      onClick={() => handleUpdateRegStatus(revealedCandidate, 'tested')}
                      className="btn-secondary btn-sm"
                    >
                      <CheckCircle2 size={14} />
                      <span>Mark Tested</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSpin(revealedCandidate.id)}
                      disabled={wheelEntries.length <= 1}
                      className="btn-secondary btn-sm"
                    >
                      <RotateCcw size={14} />
                      <span>Spin Again</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Selected Players Queue + Searchable 1,000+ Registrants Pool */}
            <div className="space-y-5">
              {/* Selected for Guild Test */}
              <div className="border border-ink bg-[#FDF5F5] p-4">
                <div className="mb-3 flex items-center justify-between border-b border-[#E5DADF] pb-2.5">
                  <h5 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-ink">
                    <UserCheck size={14} className="text-brand-red" />
                    Selected for Guild Test ({selectedCandidates.length})
                  </h5>
                </div>

                {selectedCandidates.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">
                    Spin the wheel and click &ldquo;Select for Guild Test&rdquo; to build the trial queue.
                  </p>
                ) : (
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                    {selectedCandidates.map((cand, idx) => (
                      <div
                        key={cand.id}
                        className="flex items-center justify-between gap-2 border border-ink/20 bg-paper px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="bg-brand-red px-1.5 py-0.5 font-mono text-[10px] font-bold text-paper">
                              #{cand.selection_order || idx + 1}
                            </span>
                            <p className="truncate text-xs font-extrabold text-ink">
                              {cand.player_name}
                            </p>
                            <span className="badge !py-0 text-[10px] uppercase">
                              {cand.status}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            UID: {cand.free_fire_uid}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {cand.status === 'selected' && (
                            <button
                              type="button"
                              disabled={updatingStatusId === cand.id}
                              onClick={() => handleUpdateRegStatus(cand, 'tested')}
                              className="border border-ink bg-ink px-2 py-1 text-[10px] font-bold text-paper hover:bg-brand-red hover:border-brand-red"
                              title="Mark as tested"
                            >
                              Tested
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={updatingStatusId === cand.id}
                            onClick={() => handleUpdateRegStatus(cand, 'registered')}
                            className="border border-rule bg-surface px-2 py-1 text-[10px] font-bold text-ink hover:border-ink"
                            title="Return to wheel pool"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Manual Quick-Add Candidate */}
              <form
                onSubmit={handleQuickAddPlayer}
                className="space-y-2.5 border border-rule bg-surface p-4"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                  Manual Add Candidate to Wheel
                </p>
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    type="text"
                    required
                    placeholder="Player Name"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    className="field !py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Free Fire UID"
                    value={quickUid}
                    onChange={(e) => setQuickUid(e.target.value)}
                    className="field !py-2 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    disabled={addingQuick}
                    className="btn-primary btn-sm shrink-0"
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>
              </form>

              {/* Full Searchable Registrations List (scales smoothly to 1,000+ entries) */}
              <div className="border border-ink bg-paper p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h5 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-ink">
                    <Users size={14} className="text-brand-red" />
                    Registered Pool ({filteredRegistrations.length.toLocaleString()})
                  </h5>
                </div>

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
                      setVisibleLimit(100)
                    }}
                    className="field !py-2 pl-9 text-xs"
                  />
                </div>

                {visibleRegistrations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted">
                    {registrations.length === 0
                      ? 'No players registered yet. As soon as a player registers on the Guild page, they appear here automatically.'
                      : 'No matching players found.'}
                  </p>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {visibleRegistrations.map((reg, idx) => (
                      <div
                        key={reg.id}
                        className="flex items-center justify-between gap-2 border border-rule bg-surface px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-muted">
                            #{idx + 1}
                          </span>
                          <span className="truncate font-bold text-ink">{reg.player_name}</span>
                          <span className="font-mono text-[11px] text-muted">
                            {reg.free_fire_uid}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`badge !px-1.5 !py-0 text-[10px] uppercase ${
                              reg.status === 'selected'
                                ? 'badge-brand'
                                : reg.status === 'tested'
                                  ? 'badge-ink'
                                  : ''
                            }`}
                          >
                            {reg.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteRegistration(reg)}
                            className="grid h-6 w-6 place-items-center border border-rule bg-paper text-muted hover:border-brand-red hover:bg-brand-red hover:text-paper"
                            title="Remove registration"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}

                    {filteredRegistrations.length > visibleLimit && (
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((prev) => prev + 100)}
                        className="btn-secondary btn-sm mt-2 w-full"
                      >
                        Show 100 more ({(filteredRegistrations.length - visibleLimit).toLocaleString()} remaining)
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Wheel Modal */}
      {isFullscreen && selectedTest && (
        <div
          className="fixed inset-0 z-[120] flex flex-col justify-between overflow-y-auto bg-paper p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen guild test spin wheel"
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 border-b-2 border-ink pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-brand-red">
                Live Guild Test Draw · {wheelEntries.length.toLocaleString()} Players
              </p>
              <h3 className="text-xl font-extrabold text-ink sm:text-2xl">
                {selectedTest.title}
              </h3>
            </div>
            <button
              type="button"
              disabled={spinning}
              onClick={() => setIsFullscreen(false)}
              className="btn-secondary btn-sm"
            >
              <Minimize2 size={15} /> Exit Fullscreen
            </button>
          </div>

          <div className="mx-auto my-auto w-full max-w-3xl py-6">
            <GuildTestWheel
              entries={wheelEntries}
              targetIndex={targetIndex}
              spinning={spinning}
              onSpinEnd={handleSpinEnd}
              isFullscreen
            />

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={spinning || wheelEntries.length === 0}
                onClick={() => handleSpin()}
                className="btn-brand btn-lg"
              >
                <Dices size={18} />
                <span>
                  {spinning
                    ? 'Spinning...'
                    : `Spin Wheel (${wheelEntries.length.toLocaleString()} Players)`}
                </span>
              </button>

              {revealedCandidate && !spinning && revealedCandidate.status !== 'selected' && (
                <button
                  type="button"
                  disabled={updatingStatusId === revealedCandidate.id}
                  onClick={() => handleUpdateRegStatus(revealedCandidate, 'selected')}
                  className="btn-primary btn-lg"
                >
                  <UserCheck size={18} />
                  <span>
                    Select {revealedCandidate.player_name} (UID {revealedCandidate.free_fire_uid})
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
