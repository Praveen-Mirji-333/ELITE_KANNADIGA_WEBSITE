'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Award,
  Calendar,
  Check,
  Crown,
  Lock,
  Settings,
  Shield,
  Users,
  Vote,
} from 'lucide-react'
import type {
  GuildHallOfFameEntry,
  GuildMember,
  Profile,
} from '../../lib/types'
import {
  castHallOfFameVote,
  fetchHallOfFameVoteState,
  getCurrentHofCycle,
} from '../../lib/supabase'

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

  const [hasVoted, setHasVoted] = useState(false)
  const [windowOverride, setWindowOverride] = useState(false)
  const [voteTallies, setVoteTallies] = useState<Record<string, number>>({})
  const [totalVotes, setTotalVotes] = useState(0)
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Confidential Voting State (for existing HoF members & Admin on 1st of month)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [confirmVoteMember, setConfirmVoteMember] = useState<GuildMember | null>(null)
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
    const vState = await fetchHallOfFameVoteState(guildId, cycle.cycleKey, voterKey || undefined)
    setHasVoted(vState.hasVoted)
    setWindowOverride(vState.windowOverride)
    setVoteTallies(vState.tallies)
    setTotalVotes(vState.totalVotes)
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
  const canVote = isWindowOpen && (isInHallOfFame || isAdmin)

  const nonHofGuildMembers = useMemo(() => {
    return guildMembers
      .filter((m) => {
        const mUid = (m.free_fire_uid || m.profiles?.free_fire_uid || '').trim().toLowerCase()
        const mIgn = (m.player_name || m.profiles?.ign || '').trim().toLowerCase()
        return !entries.some((e) => {
          if (e.member_id && e.member_id === m.id) return true
          if (m.user_id && e.user_id && e.user_id === m.user_id) return true
          if (mUid && e.free_fire_uid && e.free_fire_uid.trim().toLowerCase() === mUid) return true
          if (mIgn && e.ign && e.ign.trim().toLowerCase() === mIgn) return true
          return false
        })
      })
      .sort((a, b) => (a.ranking ?? 999) - (b.ranking ?? 999))
  }, [guildMembers, entries])

  const nonHofGuildMembersByVotes = useMemo(() => {
    return [...nonHofGuildMembers].sort((a, b) => {
      const va = voteTallies[a.id] || 0
      const vb = voteTallies[b.id] || 0
      if (vb !== va) return vb - va
      return (a.ranking ?? 999) - (b.ranking ?? 999)
    })
  }, [nonHofGuildMembers, voteTallies])

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMsg({ text, type })
    setTimeout(() => setStatusMsg(null), 5000)
  }

  const handleConfirmVote = async () => {
    if (!confirmVoteMember || !guildId || !voterKey) return
    setSubmittingVote(true)
    const res = await castHallOfFameVote({
      guildId,
      cycleKey: cycle.cycleKey,
      voterKey,
      applicationId: confirmVoteMember.id,
    })
    setSubmittingVote(false)
    setConfirmVoteMember(null)

    if (!res.success) {
      showToast(res.error || 'Failed to cast vote.', 'error')
      return
    }

    setSelectedMemberId('')
    showToast('Your confidential vote has been locked.')
    await loadCycleData()
    if (onUpdated) await onUpdated()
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
        {/* 1st-of-Month Confidential Voting Panel BELOW Hall of Fame Cards (ONLY for existing HoF members & Admin) */}
        {canVote && (
          <div className="mt-8 border-t-2 border-[#ED1C24]/60 bg-white/[0.04] p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ED1C24]">
                  <Calendar size={12} /> 1st of Month Confidential Ballot · {cycle.monthLabel}
                </p>
                <h3 className="mt-0.5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
                  <Users size={16} className="text-[#ED1C24]" />
                  Eligible Guild Players (Non-Hall of Fame)
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 border border-white/15 bg-black/50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <Lock size={11} className="text-[#ED1C24]" />
                1 Confidential Vote Per HoF Member &amp; Admin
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
            ) : nonHofGuildMembers.length === 0 ? (
              <p className="text-xs text-zinc-400">
                All guild players are already in the Hall of Fame.
              </p>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-zinc-300">
                  Select any one guild player below who is not yet in the Hall of Fame to cast your confidential vote for {cycle.monthLabel}.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {nonHofGuildMembers.map((member) => {
                    const isSelected = selectedMemberId === member.id
                    const playerName = member.player_name || member.profiles?.ign || 'Player'
                    const playerUid = member.free_fire_uid || member.profiles?.free_fire_uid
                    const avatarUrl = member.profiles?.avatar_url
                    return (
                      <div
                        key={member.id}
                        className={`flex items-center justify-between gap-3 border p-3 transition-colors ${
                          isSelected
                            ? 'border-[#ED1C24] bg-[#ED1C24]/15'
                            : 'border-white/15 bg-black/60 hover:border-white/30'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={playerName}
                              className="h-11 w-11 shrink-0 border border-white/20 object-cover object-top"
                            />
                          ) : (
                            <span className="grid h-11 w-11 shrink-0 place-items-center border border-white/20 bg-zinc-900 font-display text-sm font-bold text-[#ED1C24]">
                              {playerName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold uppercase text-white">
                              {playerName}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="bg-white/10 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-zinc-200">
                                {member.guild_role || 'MEMBER'}
                              </span>
                              {playerUid && (
                                <span className="font-mono text-[10px] text-zinc-400">
                                  UID {playerUid}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedMemberId(member.id)}
                          className={`inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                            isSelected
                              ? 'bg-[#ED1C24] text-white'
                              : 'border border-white/25 bg-white/5 text-white hover:bg-white hover:text-black'
                          }`}
                        >
                          <Check size={12} />
                          {isSelected ? 'Selected' : 'Vote'}
                        </button>
                      </div>
                    )
                  })}
                </div>

                {selectedMemberId && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const found = nonHofGuildMembers.find((m) => m.id === selectedMemberId) || null
                        setConfirmVoteMember(found)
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

        {/* Admin-Only Confidential Voting Results BELOW Hall of Fame Section */}
        {isAdmin && (canVote || totalVotes > 0) && (
          <div className="mt-6 border-t-2 border-white/15 bg-black/50 p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ED1C24]">
                  <Shield size={12} /> Admin Only · Confidential Results · {cycle.monthLabel}
                </p>
                <h3 className="mt-0.5 text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
                  Hall of Fame Voting Results
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 border border-[#ED1C24]/50 bg-[#ED1C24]/15 px-3 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-white">
                <Users size={13} className="text-[#ED1C24]" />
                Total Voted: {totalVotes}
              </span>
            </div>

            {nonHofGuildMembersByVotes.length === 0 ? (
              <p className="text-xs text-zinc-400">
                All guild players are already in the Hall of Fame.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {nonHofGuildMembersByVotes.map((member, idx) => {
                  const votes = voteTallies[member.id] || 0
                  const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0
                  const playerName = member.player_name || member.profiles?.ign || 'Player'
                  const playerUid = member.free_fire_uid || member.profiles?.free_fire_uid
                  const avatarUrl = member.profiles?.avatar_url
                  return (
                    <div
                      key={member.id}
                      className={`border p-3 ${
                        votes > 0 && idx === 0
                          ? 'border-[#ED1C24] bg-[#ED1C24]/10'
                          : 'border-white/15 bg-black/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={playerName}
                              className="h-9 w-9 shrink-0 border border-white/20 object-cover object-top"
                            />
                          ) : (
                            <span className="grid h-9 w-9 shrink-0 place-items-center border border-white/20 bg-zinc-900 font-display text-xs font-bold text-[#ED1C24]">
                              {playerName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold uppercase text-white">
                              {playerName}
                            </p>
                            <p className="truncate font-mono text-[10px] text-zinc-400">
                              {member.guild_role || 'MEMBER'}
                              {playerUid ? ` · UID ${playerUid}` : ''}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 border border-white/20 bg-black px-2.5 py-1 font-mono text-xs font-extrabold text-white">
                          {votes} {votes === 1 ? 'Vote' : 'Votes'}
                        </span>
                      </div>

                      <div className="mt-2.5 h-1.5 w-full overflow-hidden bg-white/10">
                        <div
                          className="h-full bg-[#ED1C24] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirm Confidential Vote Popup */}
      {confirmVoteMember && (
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
              You have selected{' '}
              <strong className="text-ink">
                {confirmVoteMember.player_name || confirmVoteMember.profiles?.ign || 'this player'}
              </strong>{' '}
              for Hall of Fame membership. Once confirmed,{' '}
              <strong className="text-[#ED1C24]">you cannot revert your choice or vote again</strong>{' '}
              this month. Your vote remains strictly confidential.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmVoteMember(null)}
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
