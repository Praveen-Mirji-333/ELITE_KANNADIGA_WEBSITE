'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Crown,
  Lock,
  RefreshCw,
  Settings,
  Shield,
  Upload,
  UserPlus,
  Vote,
  X,
} from 'lucide-react'
import type {
  GuildHallOfFameApplication,
  GuildHallOfFameEntry,
  GuildMember,
  Profile,
} from '../../lib/types'
import {
  castHallOfFameVote,
  fetchHallOfFameApplications,
  fetchHallOfFameVoteState,
  getCurrentHofCycle,
  submitHallOfFameApplication,
  uploadHallOfFameImage,
} from '../../lib/supabase'

const PRESET_TAGS = [
  'OG MEMBER',
  'LEGEND',
  'VETERAN',
  'LOYAL',
  'MVP',
  'ELITE ICON',
]

interface EliteHallOfFameSectionProps {
  guildId?: string
  guildName: string
  entries: GuildHallOfFameEntry[]
  guildMembers?: GuildMember[]
  currentUserProfile?: Profile | null
  isAdmin?: boolean
  onManage?: () => void
  onUpdated?: () => Promise<void> | void
}

export function EliteHallOfFameSection({
  guildId = '',
  guildName,
  entries,
  guildMembers = [],
  currentUserProfile = null,
  isAdmin = false,
  onManage,
  onUpdated,
}: EliteHallOfFameSectionProps) {
  const cycle = getCurrentHofCycle()

  const [applications, setApplications] = useState<GuildHallOfFameApplication[]>([])
  const [hasVoted, setHasVoted] = useState(false)
  const [windowOverride, setWindowOverride] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Application Modal State (for non-HoF guild members on 1st of month)
  const [applyModalOpen, setApplyModalOpen] = useState(false)
  const [applyTag, setApplyTag] = useState('OG MEMBER')
  const [applyImageUrl, setApplyImageUrl] = useState('')
  const [applyNote, setApplyNote] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [submittingApp, setSubmittingApp] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Confidential Voting State (for HoF members & Admin on 1st of month)
  const [selectedAppId, setSelectedAppId] = useState('')
  const [confirmVoteApp, setConfirmVoteApp] = useState<GuildHallOfFameApplication | null>(null)
  const [submittingVote, setSubmittingVote] = useState(false)

  const matchedMember = useMemo(() => {
    if (!currentUserProfile) return null
    const uid = currentUserProfile.free_fire_uid?.trim().toLowerCase()
    const ign = currentUserProfile.ign?.trim().toLowerCase()
    return (
      guildMembers.find((m) => {
        if (m.user_id && m.user_id === currentUserProfile.id) return true
        const mUid = (m.free_fire_uid || m.profiles?.free_fire_uid || '').trim().toLowerCase()
        if (uid && mUid && mUid === uid) return true
        const mIgn = (m.player_name || m.profiles?.ign || '').trim().toLowerCase()
        if (ign && mIgn && mIgn === ign) return true
        return false
      }) || null
    )
  }, [currentUserProfile, guildMembers])

  const isGuildMember = Boolean(matchedMember)

  const isInHallOfFame = useMemo(() => {
    if (!currentUserProfile) return false
    const uid = currentUserProfile.free_fire_uid?.trim().toLowerCase()
    const ign = currentUserProfile.ign?.trim().toLowerCase()
    return entries.some((e) => {
      if (e.user_id && e.user_id === currentUserProfile.id) return true
      if (matchedMember && e.member_id && e.member_id === matchedMember.id) return true
      if (uid && e.free_fire_uid && e.free_fire_uid.trim().toLowerCase() === uid) return true
      if (ign && e.ign && e.ign.trim().toLowerCase() === ign) return true
      return false
    })
  }, [currentUserProfile, entries, matchedMember])

  const voterKey = useMemo(() => {
    if (isAdmin) return 'admin:elite_kannadiga'
    if (currentUserProfile?.id) return `user:${currentUserProfile.id}`
    if (currentUserProfile?.free_fire_uid) return `uid:${currentUserProfile.free_fire_uid}`
    return ''
  }, [isAdmin, currentUserProfile])

  const loadCycleData = useCallback(async () => {
    if (!guildId) return
    const [apps, vState] = await Promise.all([
      fetchHallOfFameApplications(guildId, cycle.cycleKey),
      fetchHallOfFameVoteState(guildId, cycle.cycleKey, voterKey || undefined),
    ])
    setApplications(apps)
    setHasVoted(vState.hasVoted)
    setWindowOverride(vState.windowOverride)
  }, [guildId, cycle.cycleKey, voterKey])

  useEffect(() => {
    loadCycleData()
    const handleRefresh = () => {
      loadCycleData()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('guild_hall_of_fame_updated', handleRefresh)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('guild_hall_of_fame_updated', handleRefresh)
      }
    }
  }, [loadCycleData])

  const isWindowOpen = cycle.isFirstOfMonth || windowOverride
  const canApply = isWindowOpen && isGuildMember && !isInHallOfFame
  const canVote = isWindowOpen && (isInHallOfFame || isAdmin)

  const myApplication = useMemo(() => {
    if (!currentUserProfile) return null
    const uid = currentUserProfile.free_fire_uid?.trim().toLowerCase()
    const ign = currentUserProfile.ign?.trim().toLowerCase()
    return (
      applications.find((a) => {
        if (a.user_id && a.user_id === currentUserProfile.id) return true
        if (uid && a.free_fire_uid && a.free_fire_uid.trim().toLowerCase() === uid) return true
        if (ign && a.ign.trim().toLowerCase() === ign) return true
        return false
      }) || null
    )
  }, [applications, currentUserProfile])

  const pendingParticipants = useMemo(
    () => applications.filter((a) => a.status === 'pending'),
    [applications]
  )

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMsg({ text, type })
    setTimeout(() => setStatusMsg(null), 5000)
  }

  const handleOpenApplyModal = () => {
    setApplyImageUrl(currentUserProfile?.avatar_url || matchedMember?.profiles?.avatar_url || '')
    setApplyTag('OG MEMBER')
    setApplyNote('')
    setApplyModalOpen(true)
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingPhoto(true)
    const res = await uploadHallOfFameImage(file)
    setUploadingPhoto(false)
    if (!res.success || !res.url) {
      showToast(res.error || 'Failed to upload photo.', 'error')
      return
    }
    setApplyImageUrl(res.url)
  }

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!guildId || !matchedMember || !currentUserProfile) return
    if (!applyImageUrl.trim()) {
      showToast('Please attach a photo for your Hall of Fame application.', 'error')
      return
    }
    if (!applyTag.trim()) {
      showToast('Please enter a tag/title.', 'error')
      return
    }

    setSubmittingApp(true)
    const res = await submitHallOfFameApplication({
      guild_id: guildId,
      cycle_key: cycle.cycleKey,
      member_id: matchedMember.id,
      user_id: currentUserProfile.id,
      ign: matchedMember.player_name || matchedMember.profiles?.ign || currentUserProfile.ign,
      tag: applyTag.trim().toUpperCase(),
      image_url: applyImageUrl.trim(),
      free_fire_uid:
        matchedMember.free_fire_uid ||
        matchedMember.profiles?.free_fire_uid ||
        currentUserProfile.free_fire_uid ||
        null,
      note: applyNote.trim() || null,
    })
    setSubmittingApp(false)

    if (!res.success) {
      showToast(res.error || 'Failed to submit application.', 'error')
      return
    }

    setApplyModalOpen(false)
    showToast(`Application submitted for ${cycle.monthLabel} Hall of Fame!`)
    await loadCycleData()
    if (onUpdated) await onUpdated()
  }

  const handleConfirmVote = async () => {
    if (!confirmVoteApp || !guildId || !voterKey) return
    setSubmittingVote(true)
    const res = await castHallOfFameVote({
      guildId,
      cycleKey: cycle.cycleKey,
      voterKey,
      applicationId: confirmVoteApp.id,
    })
    setSubmittingVote(false)
    setConfirmVoteApp(null)

    if (!res.success) {
      showToast(res.error || 'Failed to cast vote.', 'error')
      return
    }

    setSelectedAppId('')
    showToast('Your confidential vote has been locked.')
    await loadCycleData()
  }

  return (
    <section
      aria-label="ELITE Hall of Fame"
      className="relative mb-6 overflow-hidden border-2 border-ink bg-[#09090D] text-white shadow-[6px_6px_0_0_#ED1C24] sm:mb-8"
    >
      {/* Top bold crimson & white esports accent bar */}
      <div className="flex h-1.5 w-full">
        <span className="w-2/3 bg-[#ED1C24]" />
        <span className="w-1/6 bg-white" />
        <span className="w-1/6 bg-[#ED1C24]" />
      </div>

      {/* Subtle atmospheric red glow */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #ED1C24 0%, transparent 70%)' }}
      />

      <div className="relative p-3 sm:p-7 lg:p-8">
        {/* Header */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-white/15 pb-5 sm:flex-row sm:items-end">
          <div className="flex items-start gap-3.5 sm:items-center">
            <div className="grid h-12 w-12 shrink-0 place-items-center border-2 border-white/20 bg-[#ED1C24] text-white shadow-[0_0_24px_rgba(237,28,36,0.45)] sm:h-14 sm:w-14">
              <Crown size={26} strokeWidth={2.4} />
            </div>
            <div>
              <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ED1C24] sm:text-[11px]">
                <span className="inline-block h-1.5 w-1.5 bg-[#ED1C24]" aria-hidden="true" />
                {guildName || 'ELITE ARMY'} · Permanent Honor Roll
              </p>
              <h2 className="mt-1 font-sans text-2xl font-extrabold uppercase leading-none tracking-tight text-white sm:text-4xl">
                ELITE <span className="text-[#ED1C24]">Hall of Fame</span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 border border-white/20 bg-white/5 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white">
              <Award size={13} className="text-[#ED1C24]" />
              {entries.length} {entries.length === 1 ? 'Legend' : 'Legends'}
            </span>

            {canApply && !myApplication && (
              <button
                type="button"
                onClick={handleOpenApplyModal}
                className="inline-flex items-center gap-1.5 bg-emerald-600 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white transition-colors hover:bg-emerald-500"
              >
                <UserPlus size={13} />
                Apply for Hall of Fame
              </button>
            )}

            {isAdmin && onManage && (
              <button
                type="button"
                onClick={onManage}
                className="inline-flex items-center gap-1.5 bg-[#ED1C24] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white transition-colors hover:bg-white hover:text-black"
              >
                <Settings size={13} />
                Manage Hall of Fame
              </button>
            )}
          </div>
        </div>

        {/* Status Feedback Banner */}
        {statusMsg && (
          <div
            className={`mb-5 border px-4 py-2.5 text-xs font-bold ${
              statusMsg.type === 'success'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-red-400/40 bg-red-500/15 text-red-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* 1st-of-Month Guild Member Application Banner (only for non-HoF guild members on 1st of month) */}
        {canApply && myApplication && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-emerald-400/30 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  Application Submitted for {cycle.monthLabel}
                </p>
                <p className="text-[11px] text-zinc-300">
                  Status: <strong className="uppercase text-white">{myApplication.status}</strong> · Existing Hall of Fame members &amp; ELITE ಕನ್ನಡಿಗ Admin will vote confidentially.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 1st-of-Month Confidential Voting Panel (ONLY for existing HoF members & Admin) */}
        {canVote && (
          <div className="mb-6 border border-white/15 bg-white/[0.04] p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ED1C24]">
                  <Calendar size={12} /> 1st of Month Confidential Ballot · {cycle.monthLabel}
                </p>
                <h3 className="mt-0.5 text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
                  Hall of Fame Membership Voting
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 border border-white/15 bg-black/50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <Lock size={11} className="text-[#ED1C24]" />
                1 Confidential Vote Per Person
              </span>
            </div>

            {hasVoted ? (
              <div className="flex items-center gap-3 border border-emerald-400/35 bg-emerald-500/15 px-4 py-3.5">
                <Lock size={18} className="shrink-0 text-emerald-400" />
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    You Already Voted
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-300">
                    Your vote for {cycle.monthLabel} has been recorded. Votes remain strictly confidential and cannot be viewed, reverted, or cast again.
                  </p>
                </div>
              </div>
            ) : pendingParticipants.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No guild members have applied for {cycle.monthLabel} yet.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-zinc-300">
                  Review all applicants below and select <strong className="text-white">Eligible</strong> for one participant, then confirm your confidential vote.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {pendingParticipants.map((app) => {
                    const isSelected = selectedAppId === app.id
                    return (
                      <div
                        key={app.id}
                        className={`flex items-center justify-between gap-3 border p-3 transition-colors ${
                          isSelected
                            ? 'border-[#ED1C24] bg-[#ED1C24]/15'
                            : 'border-white/15 bg-black/60 hover:border-white/30'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={app.image_url}
                            alt={app.ign}
                            className="h-12 w-12 shrink-0 border border-white/20 object-cover object-top"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold uppercase text-white">
                              {app.ign}
                            </p>
                            <span className="mt-0.5 inline-block bg-[#ED1C24] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                              {app.tag}
                            </span>
                            {app.free_fire_uid && (
                              <p className="mt-0.5 font-mono text-[10px] text-zinc-400">
                                UID {app.free_fire_uid}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedAppId(app.id)}
                          className={`inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                            isSelected
                              ? 'bg-[#ED1C24] text-white'
                              : 'border border-white/25 bg-white/5 text-white hover:bg-white hover:text-black'
                          }`}
                        >
                          <Check size={12} />
                          {isSelected ? 'Selected' : 'Eligible'}
                        </button>
                      </div>
                    )
                  })}
                </div>

                {selectedAppId && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const found = pendingParticipants.find((a) => a.id === selectedAppId) || null
                        setConfirmVoteApp(found)
                      }}
                      className="inline-flex items-center gap-2 bg-[#ED1C24] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-black"
                    >
                      <Vote size={14} /> Submit Confidential Vote
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Permanently Visible Hall of Fame Cards */}
        {entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-white/20 bg-white/[0.03] px-6 py-12 text-center">
            <div className="grid h-14 w-14 place-items-center border border-[#ED1C24]/60 bg-[#ED1C24]/15 text-[#ED1C24]">
              <Shield size={26} />
            </div>
            <p className="mt-4 font-sans text-base font-extrabold uppercase tracking-wider text-white">
              Hall of Fame Awaits Its Legends
            </p>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
              Only admin-selected iconic members of {guildName || 'ELITE ARMY'} are immortalized in this
              permanent showcase.
            </p>
            {isAdmin && onManage && (
              <button
                type="button"
                onClick={onManage}
                className="mt-5 inline-flex items-center gap-2 bg-[#ED1C24] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-black"
              >
                <Crown size={14} /> Add Featured Player
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {entries.map((entry, idx) => (
              <article
                key={entry.id}
                className="group relative flex flex-col overflow-hidden border border-white/15 bg-black transition-all duration-200 hover:-translate-y-1 hover:border-[#ED1C24] hover:shadow-[0_12px_28px_rgba(237,28,36,0.28)] sm:border-2"
              >
                {/* Top-left rank corner tag */}
                <span className="absolute left-1 top-1 z-20 inline-flex items-center gap-0.5 border border-white/25 bg-black/80 px-1 py-[1px] font-mono text-[7px] font-extrabold leading-none tracking-wider !text-white backdrop-blur-xs sm:left-3 sm:top-3 sm:gap-1 sm:px-2 sm:py-0.5 sm:text-[10px] sm:tracking-widest">
                  <Crown size={7} className="text-[#ED1C24] sm:h-[10px] sm:w-[10px]" />
                  #{String(idx + 1).padStart(2, '0')}
                </span>

                {/* Sharp red corner bevel accent */}
                <span
                  className="pointer-events-none absolute right-0 top-0 z-20 h-0 w-0 border-l-[10px] border-t-[10px] border-l-transparent border-t-[#ED1C24] sm:border-l-[24px] sm:border-t-[24px]"
                  aria-hidden="true"
                />

                {/* 1:1 Square Image Frame */}
                <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-b from-zinc-900 to-black">
                  {entry.image_url ? (
                    <img
                      src={entry.image_url}
                      alt={entry.ign}
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1A0507] via-[#0B0B10] to-black">
                      <span className="grid h-9 w-9 place-items-center border border-[#ED1C24] bg-[#ED1C24]/15 font-display text-sm tracking-wider !text-white sm:h-20 sm:w-20 sm:border-2 sm:text-3xl">
                        {entry.ign.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                  )}

                  {/* Deep scrim for razor-sharp white IGN contrast */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black via-black/85 to-transparent sm:h-36" />

                  {/* Bottom Player Identity Overlay on Image (Tag, Name & UID) */}
                  <div className="absolute inset-x-0 bottom-0 z-10 p-1.5 sm:p-4">
                    <span className="inline-flex items-center gap-0.5 bg-[#ED1C24] px-1 py-[1px] text-[6px] font-extrabold uppercase leading-none tracking-[0.06em] !text-white shadow-sm sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[10px] sm:tracking-[0.14em]">
                      <Award size={10} className="hidden sm:inline" />
                      {entry.tag}
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1 gap-y-0 sm:mt-2 sm:gap-x-2">
                      <h3 className="truncate font-sans text-[8px] font-extrabold uppercase leading-tight tracking-tight !text-white sm:text-xl">
                        {entry.ign}
                      </h3>
                      {entry.free_fire_uid && (
                        <span className="truncate font-mono text-[6px] font-semibold leading-none tracking-wider text-zinc-300 sm:text-[10px] sm:text-zinc-400">
                          UID {entry.free_fire_uid}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Crisp bottom red/white signature bar */}
                <div className="flex h-1 w-full bg-white/15">
                  <span className="h-full w-0 bg-[#ED1C24] transition-all duration-300 group-hover:w-full" />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Guild Member Application Modal (1st of Month) */}
      {applyModalOpen && matchedMember && currentUserProfile && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Apply for Hall of Fame"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) setApplyModalOpen(false)
          }}
        >
          <div className="modal-panel relative max-w-lg space-y-4 bg-white p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setApplyModalOpen(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="border-b border-rule pb-3 pr-10">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#ED1C24]">
                {cycle.monthLabel} · Guild Member Application
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold uppercase tracking-tight text-ink">
                Apply for ELITE Hall of Fame
              </h3>
            </div>

            <form onSubmit={handleSubmitApplication} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 border border-rule bg-surface p-3 text-xs">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-muted">Guild IGN</span>
                  <strong className="text-ink">
                    {matchedMember.player_name || matchedMember.profiles?.ign || currentUserProfile.ign}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-muted">Free Fire UID</span>
                  <strong className="font-mono text-ink">
                    {matchedMember.free_fire_uid || matchedMember.profiles?.free_fire_uid || currentUserProfile.free_fire_uid || 'N/A'}
                  </strong>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-ink">
                  Requested Title / Tag *
                </label>
                <input
                  type="text"
                  required
                  maxLength={28}
                  value={applyTag}
                  onChange={(e) => setApplyTag(e.target.value.toUpperCase())}
                  className="field text-xs font-extrabold uppercase text-[#ED1C24]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESET_TAGS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setApplyTag(p)}
                      className={`px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        applyTag === p ? 'bg-[#ED1C24] text-white' : 'border border-rule bg-surface text-ink'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-ink">
                  Player Photo (Required) *
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="btn-primary btn-sm"
                  >
                    {uploadingPhoto ? <RefreshCw size={13} className="animate-spin" /> : <Upload size={13} />}
                    {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                  </button>
                  {applyImageUrl && (
                    <img
                      src={applyImageUrl}
                      alt="Preview"
                      className="h-10 w-10 border border-ink object-cover object-top"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-ink">
                  Short Note (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={applyNote}
                  onChange={(e) => setApplyNote(e.target.value)}
                  placeholder="Why should you be inducted into the Hall of Fame?"
                  className="field text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApp || uploadingPhoto}
                  className="btn-brand btn-sm"
                >
                  {submittingApp ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Confidential Vote Popup */}
      {confirmVoteApp && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm confidential vote"
        >
          <div className="modal-panel max-w-md space-y-4 bg-white p-5 text-ink">
            <div className="flex items-center gap-2 text-[#ED1C24]">
              <Lock size={18} />
              <h4 className="text-sm font-extrabold uppercase tracking-wider text-ink">
                Confirm Your Confidential Vote
              </h4>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              You have selected <strong className="text-ink">{confirmVoteApp.ign}</strong> ({confirmVoteApp.tag}) as eligible for Hall of Fame membership.
              Once confirmed, <strong className="text-[#ED1C24]">you cannot revert your choice or vote again</strong> this month. Your vote remains strictly confidential.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmVoteApp(null)}
                disabled={submittingVote}
                className="btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmVote}
                disabled={submittingVote}
                className="btn-brand btn-sm"
              >
                {submittingVote ? 'Confirming...' : 'Confirm & Lock Vote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
