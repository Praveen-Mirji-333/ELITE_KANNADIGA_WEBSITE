'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Award,
  Calendar,
  Check,
  Crown,
  Edit2,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Vote,
  X,
} from 'lucide-react'
import type { GuildHallOfFameApplication, GuildHallOfFameEntry, GuildMember } from '../../lib/types'
import {
  castHallOfFameVote,
  deleteGuildHallOfFameEntry,
  fetchHallOfFameApplications,
  fetchHallOfFameVoteState,
  getCurrentHofCycle,
  inductHallOfFameApplicant,
  rejectHallOfFameApplicant,
  reorderGuildHallOfFameEntries,
  setHallOfFameWindowOverride,
  uploadHallOfFameImage,
  upsertGuildHallOfFameEntry,
} from '../../lib/supabase'

const PRESET_TAGS = [
  'OG MEMBER',
  'LEGEND',
  'VETERAN',
  'LOYAL',
  'FOUNDER',
  'MVP',
  'ELITE ICON',
]

interface GuildHallOfFameManagerProps {
  guildId: string
  guildName: string
  members: GuildMember[]
  entries: GuildHallOfFameEntry[]
  onUpdated: () => Promise<void> | void
  notify: (text: string, type?: 'success' | 'error') => void
  onClose?: () => void
  variant?: 'inline' | 'modal'
}

export function GuildHallOfFameManager({
  guildId,
  guildName,
  members,
  entries,
  onUpdated,
  notify,
  onClose,
  variant = 'inline',
}: GuildHallOfFameManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [ign, setIgn] = useState('')
  const [tag, setTag] = useState('OG MEMBER')
  const [freeFireUid, setFreeFireUid] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const formRef = useRef<HTMLFormElement | null>(null)

  // Monthly Applications & Confidential Voting (Admin View)
  const cycle = getCurrentHofCycle()
  const [applications, setApplications] = useState<GuildHallOfFameApplication[]>([])
  const [voteTallies, setVoteTallies] = useState<Record<string, number>>({})
  const [totalVotes, setTotalVotes] = useState(0)
  const [adminHasVoted, setAdminHasVoted] = useState(false)
  const [windowOverride, setWindowOverride] = useState(false)
  const [selectedVoteAppId, setSelectedVoteAppId] = useState('')
  const [confirmVoteApp, setConfirmVoteApp] = useState<GuildHallOfFameApplication | null>(null)
  const [votingBusy, setVotingBusy] = useState(false)

  const loadMonthlyVoting = useCallback(async () => {
    if (!guildId) return
    const [apps, vState] = await Promise.all([
      fetchHallOfFameApplications(guildId, cycle.cycleKey),
      fetchHallOfFameVoteState(guildId, cycle.cycleKey, 'admin:elite_kannadiga'),
    ])
    setApplications(apps)
    setVoteTallies(vState.tallies)
    setTotalVotes(vState.totalVotes)
    setAdminHasVoted(vState.hasVoted)
    setWindowOverride(vState.windowOverride)
  }, [guildId, cycle.cycleKey])

  useEffect(() => {
    loadMonthlyVoting()
  }, [loadMonthlyVoting])

  const resetForm = () => {
    setEditingId(null)
    setSelectedMemberId('')
    setIgn('')
    setTag('OG MEMBER')
    setFreeFireUid('')
    setUserId(null)
    setImageUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId)
    if (!memberId) return
    const found = members.find((m) => m.id === memberId)
    if (!found) return
    setIgn(found.player_name || found.profiles?.ign || '')
    setFreeFireUid(found.free_fire_uid || found.profiles?.free_fire_uid || '')
    setUserId(found.user_id || null)
    if (!imageUrl && found.profiles?.avatar_url) {
      setImageUrl(found.profiles.avatar_url)
    }
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    const res = await uploadHallOfFameImage(file)
    setUploading(false)

    if (!res.success || !res.url) {
      notify(res.error || 'Failed to upload image.', 'error')
      return
    }

    setImageUrl(res.url)
    notify('Custom player image uploaded!')
  }

  const handleStartEdit = (entry: GuildHallOfFameEntry) => {
    setEditingId(entry.id)
    setSelectedMemberId(entry.member_id || '')
    setIgn(entry.ign)
    setTag(entry.tag)
    setFreeFireUid(entry.free_fire_uid || '')
    setUserId(entry.user_id || null)
    setImageUrl(entry.image_url || '')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!guildId) {
      notify('Select a guild first.', 'error')
      return
    }
    if (!editingId && !selectedMemberId && !ign.trim()) {
      notify('Please select a guild player from the dropdown.', 'error')
      return
    }
    if (!ign.trim()) {
      notify('Player name / IGN is required.', 'error')
      return
    }
    if (!tag.trim()) {
      notify('Please enter a custom tag/title (e.g. OG MEMBER, LEGEND).', 'error')
      return
    }
    if (!imageUrl.trim()) {
      notify('Player photo is required. Please upload or provide a photo URL.', 'error')
      return
    }

    setSaving(true)
    const res = await upsertGuildHallOfFameEntry({
      id: editingId || undefined,
      guild_id: guildId,
      member_id: selectedMemberId || null,
      user_id: userId,
      ign: ign.trim(),
      tag: tag.trim().toUpperCase(),
      image_url: imageUrl.trim(),
      free_fire_uid: freeFireUid.trim() || null,
    })
    setSaving(false)

    if (!res.success) {
      notify(res.error || 'Failed to save Hall of Fame player.', 'error')
      return
    }

    notify(editingId ? `"${ign.trim()}" updated in Hall of Fame!` : `"${ign.trim()}" added to ELITE Hall of Fame!`)
    resetForm()
    await onUpdated()
  }

  const handleToggleWindowOverride = async () => {
    const next = !windowOverride
    const res = await setHallOfFameWindowOverride(guildId, cycle.cycleKey, next)
    if (!res.success) {
      notify(res.error || 'Failed to update monthly window.', 'error')
      return
    }
    setWindowOverride(next)
    notify(next ? '1st-of-month Hall of Fame window opened!' : 'Monthly window override closed.')
  }

  const handleConfirmAdminVote = async () => {
    if (!confirmVoteApp) return
    setVotingBusy(true)
    const res = await castHallOfFameVote({
      guildId,
      cycleKey: cycle.cycleKey,
      voterKey: 'admin:elite_kannadiga',
      applicationId: confirmVoteApp.id,
    })
    setVotingBusy(false)
    setConfirmVoteApp(null)
    if (!res.success) {
      notify(res.error || 'Failed to submit vote.', 'error')
      return
    }
    setSelectedVoteAppId('')
    notify('Your confidential Admin vote has been locked.')
    await loadMonthlyVoting()
  }

  const handleInduct = async (app: GuildHallOfFameApplication) => {
    if (!confirm(`Induct "${app.ign}" into the permanent ELITE Hall of Fame?`)) return
    setBusyId(app.id)
    const res = await inductHallOfFameApplicant(app)
    setBusyId(null)
    if (!res.success) {
      notify(res.error || 'Failed to induct player.', 'error')
      return
    }
    notify(`"${app.ign}" has been inducted into the Hall of Fame!`)
    await Promise.all([onUpdated(), loadMonthlyVoting()])
  }

  const handleRejectApp = async (app: GuildHallOfFameApplication) => {
    if (!confirm(`Mark "${app.ign}"'s application as not selected?`)) return
    setBusyId(app.id)
    const res = await rejectHallOfFameApplicant(app.id)
    setBusyId(null)
    if (!res.success) {
      notify(res.error || 'Failed to update application.', 'error')
      return
    }
    notify(`Application for "${app.ign}" updated.`)
    await loadMonthlyVoting()
  }

  const handleRemove = async (entry: GuildHallOfFameEntry) => {
    if (!confirm(`Remove "${entry.ign}" from the ELITE Hall of Fame?`)) return
    setBusyId(entry.id)
    const res = await deleteGuildHallOfFameEntry(entry.id)
    setBusyId(null)
    if (!res.success) {
      notify(res.error || 'Failed to remove player.', 'error')
      return
    }
    if (editingId === entry.id) resetForm()
    notify(`"${entry.ign}" removed from Hall of Fame.`)
    await onUpdated()
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= entries.length) return
    const nextOrder = [...entries]
    const tmp = nextOrder[index]
    nextOrder[index] = nextOrder[target]
    nextOrder[target] = tmp

    setBusyId(entries[index].id)
    const res = await reorderGuildHallOfFameEntries(
      guildId,
      nextOrder.map((e) => e.id)
    )
    setBusyId(null)
    if (!res.success) {
      notify(res.error || 'Failed to reorder Hall of Fame.', 'error')
      return
    }
    await onUpdated()
  }

  const content = (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-ink bg-[#0B0B10] px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center bg-[#ED1C24] text-white">
            <Crown size={20} />
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ED1C24]">
              Permanent Feature · {guildName}
            </p>
            <h4 className="font-sans text-lg font-extrabold uppercase tracking-tight text-white">
              ELITE Hall of Fame Manager
            </h4>
            <p className="text-xs text-zinc-400">
              Only players selected here appear at the top of the Guild page.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-black">
            {entries.length} Featured
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center border border-white/25 bg-white/10 text-white hover:bg-[#ED1C24] hover:border-[#ED1C24]"
              aria-label="Close Hall of Fame Manager"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Form */}
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4 border-2 border-ink bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-rule pb-2.5">
          <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink">
            {editingId ? <Edit2 size={14} className="text-[#ED1C24]" /> : <Plus size={14} className="text-[#ED1C24]" />}
            {editingId ? 'Edit Featured Player' : 'Add Guild Player to Hall of Fame'}
          </span>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold uppercase tracking-wider text-muted hover:text-ink"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_180px]">
          <div className="space-y-3.5">
            {/* Step 1: Select Guild Player (Required — Guild Only) */}
            <div>
              <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink">
                1. Select Guild Player (Guild Members Only) *
              </label>
              <select
                required={!editingId}
                value={selectedMemberId}
                onChange={(e) => handleSelectMember(e.target.value)}
                className="field !border-ink text-xs font-bold"
              >
                <option value="">-- Choose from {guildName} Roster ({members.length}) --</option>
                {members.map((m) => {
                  const name = m.player_name || m.profiles?.ign || 'Player'
                  const uid = m.free_fire_uid || m.profiles?.free_fire_uid || 'N/A'
                  const alreadyInHof =
                    !editingId &&
                    entries.some(
                      (e) =>
                        e.member_id === m.id ||
                        (m.user_id && e.user_id === m.user_id) ||
                        e.ign.toLowerCase() === name.toLowerCase()
                    )
                  return (
                    <option key={m.id} value={m.id} disabled={alreadyInHof}>
                      #{m.ranking ?? '-'} {name} (UID: {uid}){alreadyInHof ? ' — Already in Hall of Fame' : ''}
                    </option>
                  )
                })}
              </select>
            </div>

            {/* Step 2: IGN, UID & Custom Tag */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink">
                  2. Player IGN *
                </label>
                <input
                  type="text"
                  required
                  value={ign}
                  onChange={(e) => setIgn(e.target.value)}
                  placeholder="Player IGN"
                  className="field !border-ink text-xs font-bold text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink">
                  3. Free Fire UID
                </label>
                <input
                  type="text"
                  value={freeFireUid}
                  onChange={(e) => setFreeFireUid(e.target.value)}
                  placeholder="e.g. 1815862221"
                  className="field !border-ink font-mono text-xs font-bold text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink">
                  4. Custom Tag / Title *
                </label>
                <input
                  type="text"
                  required
                  maxLength={28}
                  value={tag}
                  onChange={(e) => setTag(e.target.value.toUpperCase())}
                  placeholder="e.g. OG MEMBER"
                  className="field !border-ink text-xs font-extrabold uppercase text-[#ED1C24]"
                />
              </div>
            </div>

            {/* Quick Tag Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Presets:</span>
              {PRESET_TAGS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTag(preset)}
                  className={`px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                    tag === preset
                      ? 'bg-[#ED1C24] text-white'
                      : 'border border-zinc-300 bg-surface text-ink hover:border-ink'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Step 3: Upload Custom 1:1 Image (Required — Taken by Admin) */}
            <div className="space-y-2 border-t border-rule pt-3">
              <label className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink">
                5. Player Photo (1:1 Square · Taken by Admin) *
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex items-center gap-2 bg-[#0B0B10] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#ED1C24] disabled:opacity-50"
                >
                  {uploading ? <RefreshCw size={13} className="animate-spin" /> : <Upload size={13} />}
                  {uploading ? 'Uploading…' : 'Upload Custom Image'}
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl('')
                      if (fileInputRef.current) fileInputRef.current.value = ''
                    }}
                    className="border border-red-300 bg-red-50 px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                  >
                    Remove Image
                  </button>
                )}
              </div>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste direct image URL (https://... or /...)"
                className="field text-xs"
              />
            </div>
          </div>

          {/* Live Mini Card Preview (1:1) */}
          <div className="flex flex-col">
            <span className="mb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted">
              Card Preview (1:1)
            </span>
            <div className="relative flex aspect-square w-full flex-col justify-end overflow-hidden border-2 border-[#ED1C24] bg-[#0B0B10] text-white">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={ign || 'Preview'}
                  className="absolute inset-0 h-full w-full object-cover object-top"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-black text-zinc-600">
                  <ImageIcon size={28} />
                  <span className="mt-1 text-[9px] font-bold uppercase tracking-widest">No Image</span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black via-black/75 to-transparent" />
              <div className="relative z-10 p-3">
                <span className="inline-block bg-[#ED1C24] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] text-white">
                  {tag || 'TAG'}
                </span>
                <p className="mt-1 truncate font-sans text-sm font-extrabold uppercase text-white">
                  {ign || 'PLAYER IGN'}
                </p>
                {freeFireUid && (
                  <p className="mt-0.5 truncate font-mono text-[10px] font-bold text-zinc-300">
                    UID {freeFireUid}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-rule pt-3">
          {editingId && (
            <button type="button" onClick={resetForm} className="btn-secondary btn-sm">
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex items-center gap-2 bg-[#ED1C24] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-45"
          >
            <Check size={14} />
            {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add to Hall of Fame'}
          </button>
        </div>
      </form>

      {/* Featured Players Management List */}
      <div className="border-2 border-ink bg-white">
        <div className="flex items-center justify-between border-b border-ink bg-surface px-4 py-3">
          <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.1em] text-ink">
            <Award size={14} className="text-[#ED1C24]" /> Current Hall of Fame ({entries.length})
          </span>
        </div>

        {entries.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs font-semibold text-muted">
            No players added to the Hall of Fame yet. Select a guild player above to feature them.
          </p>
        ) : (
          <div className="divide-y divide-rule">
            {entries.map((entry, idx) => {
              const isBusy = busyId === entry.id
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center bg-[#0B0B10] font-mono text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <div className="h-12 w-10 shrink-0 overflow-hidden border border-ink bg-[#0B0B10]">
                      {entry.image_url ? (
                        <img
                          src={entry.image_url}
                          alt={entry.ign}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-[#ED1C24]">
                          <Crown size={16} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-extrabold uppercase text-ink">
                          {entry.ign}
                        </span>
                        <span className="bg-[#ED1C24] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-white">
                          {entry.tag}
                        </span>
                      </div>
                      {entry.free_fire_uid && (
                        <p className="mt-0.5 font-mono text-[11px] text-muted">UID {entry.free_fire_uid}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy || idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="grid h-8 w-8 place-items-center border border-zinc-300 bg-white text-ink hover:border-ink disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || idx === entries.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="grid h-8 w-8 place-items-center border border-zinc-300 bg-white text-ink hover:border-ink disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStartEdit(entry)}
                      className="inline-flex h-8 items-center gap-1 border border-ink bg-white px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-ink hover:bg-ink hover:text-white"
                    >
                      <Edit2 size={11} /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRemove(entry)}
                      className="grid h-8 w-8 place-items-center border border-red-300 bg-white text-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                      title="Remove from Hall of Fame"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Monthly Hall of Fame Applications & Confidential Voting (1st of Every Month) */}
      <div className="space-y-4 border-2 border-ink bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#ED1C24]">
              <Calendar size={12} /> Monthly Cycle · {cycle.monthLabel}
            </p>
            <h5 className="mt-0.5 text-sm font-extrabold uppercase tracking-wider text-ink">
              Monthly Applications &amp; Confidential Voting ({applications.filter((a) => a.status === 'pending').length} Pending)
            </h5>
            <p className="text-[11px] text-muted">
              On the 1st of every month, non-HoF guild members can apply. Existing Hall of Fame members &amp; Admin (ELITE ಕನ್ನಡಿಗ) cast 1 confidential vote.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-ink bg-surface px-2.5 py-1 font-mono text-[11px] font-bold text-ink">
              Total Ballots: {totalVotes}
            </span>
            <button
              type="button"
              onClick={handleToggleWindowOverride}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition-colors ${
                windowOverride || cycle.isFirstOfMonth
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-ink bg-white text-ink hover:bg-ink hover:text-white'
              }`}
            >
              <Vote size={13} />
              {cycle.isFirstOfMonth
                ? '1st of Month Active'
                : windowOverride
                  ? 'Window Open (Override) · Close'
                  : 'Open Window Now'}
            </button>
          </div>
        </div>

        {adminHasVoted && (
          <div className="flex items-center gap-2 border border-emerald-600/40 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
            <Lock size={14} className="shrink-0" />
            <span>
              You have already voted for {cycle.monthLabel}. Your vote is confidential and cannot be changed.
            </span>
          </div>
        )}

        {applications.length === 0 ? (
          <div className="border border-dashed border-rule bg-surface p-6 text-center text-xs text-muted">
            No guild member applications submitted yet for {cycle.monthLabel}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {applications.map((app) => {
              const votes = voteTallies[app.id] || 0
              const isSelected = selectedVoteAppId === app.id
              const isPending = app.status === 'pending'
              return (
                <div
                  key={app.id}
                  className={`flex flex-wrap items-center justify-between gap-3 border p-3 ${
                    isSelected
                      ? 'border-2 border-[#ED1C24] bg-red-50/40'
                      : 'border-rule bg-surface'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={app.image_url}
                      alt={app.ign}
                      className="h-12 w-12 shrink-0 border border-ink object-cover object-top"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-extrabold uppercase text-ink">
                          {app.ign}
                        </span>
                        <span className="bg-[#ED1C24] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                          {app.tag}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                            app.status === 'inducted'
                              ? 'bg-emerald-600 text-white'
                              : app.status === 'rejected'
                                ? 'bg-zinc-400 text-white'
                                : 'border border-ink bg-white text-ink'
                          }`}
                        >
                          {app.status}
                        </span>
                      </div>
                      {app.free_fire_uid && (
                        <p className="font-mono text-[11px] text-muted">UID {app.free_fire_uid}</p>
                      )}
                      {app.note && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-muted">&ldquo;{app.note}&rdquo;</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-ink bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-ink">
                      {votes} {votes === 1 ? 'Vote' : 'Votes'}
                    </span>

                    {isPending && !adminHasVoted && (
                      <button
                        type="button"
                        onClick={() => setSelectedVoteAppId(app.id)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                          isSelected
                            ? 'bg-[#ED1C24] text-white'
                            : 'border border-ink bg-white text-ink hover:bg-ink hover:text-white'
                        }`}
                      >
                        <Check size={12} />
                        {isSelected ? 'Selected (Eligible)' : 'Eligible'}
                      </button>
                    )}

                    {isPending && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === app.id}
                          onClick={() => handleInduct(app)}
                          className="inline-flex items-center gap-1 bg-emerald-600 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <ShieldCheck size={12} /> Induct
                        </button>
                        <button
                          type="button"
                          disabled={busyId === app.id}
                          onClick={() => handleRejectApp(app)}
                          className="border border-red-300 bg-white px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-50"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}

            {!adminHasVoted && selectedVoteAppId && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const found = applications.find((a) => a.id === selectedVoteAppId) || null
                    setConfirmVoteApp(found)
                  }}
                  className="inline-flex items-center gap-2 bg-[#ED1C24] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-black"
                >
                  <Vote size={14} /> Submit Confidential Admin Vote
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirm Vote Popup */}
      {confirmVoteApp && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Confirm confidential vote">
          <div className="modal-panel max-w-md space-y-4 p-5">
            <div className="flex items-center gap-2 text-[#ED1C24]">
              <Lock size={18} />
              <h5 className="text-sm font-extrabold uppercase tracking-wider text-ink">
                Confirm Confidential Vote
              </h5>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              You are voting for <strong className="text-ink">{confirmVoteApp.ign}</strong> ({confirmVoteApp.tag}).
              Once confirmed, your vote is <strong className="text-[#ED1C24]">final and cannot be reverted</strong>, and you cannot vote again this month. Your choice remains strictly confidential.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmVoteApp(null)}
                className="btn-secondary btn-sm"
                disabled={votingBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAdminVote}
                disabled={votingBusy}
                className="btn-brand btn-sm"
              >
                {votingBusy ? 'Locking Vote...' : 'Confirm & Lock Vote'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  if (variant === 'modal') {
    return (
      <div
        className="modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Manage ELITE Hall of Fame"
        onMouseDown={(e) => {
          if (e.currentTarget === e.target && onClose) onClose()
        }}
      >
        <div className="relative my-auto max-h-[92vh] w-full max-w-4xl overflow-y-auto border-2 border-ink bg-surface p-0 shadow-[8px_8px_0_0_#ED1C24]">
          {content}
        </div>
      </div>
    )
  }

  return content
}
