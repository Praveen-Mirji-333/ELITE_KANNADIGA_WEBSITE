'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Flame,
  Swords,
  X,
  LogOut,
  Save,
  Camera,
  Radio,
  User,
  Phone,
  MapPin,
  Edit3,
  Check,
  Link as LinkIcon,
} from 'lucide-react'
import {
  Profile,
  TournamentRegistration,
} from '../../lib/types'
import {
  supabase,
  claimDailyLoginReward,
  fetchUserRegistrations,
  updateUserProfile,
  uploadAvatarToSupabase,
  fetchSiteSetting,
} from '../../lib/supabase'
import { LiveTournamentSection } from './LiveTournamentSection'
import { StatusBanner } from '../ui/editorial'

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1566492031773-4f4e44671857?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1628157582853-a796fa650a6a?w=150&auto=format&fit=crop&q=80',
]

interface PlayerDashboardProps {
  isOpen: boolean
  onClose: () => void
  profile: Profile | null
  onProfileUpdated: () => void
}

export function PlayerDashboard({
  isOpen,
  onClose,
  profile,
  onProfileUpdated,
}: PlayerDashboardProps) {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'LIVE' | 'SETTINGS'>('OVERVIEW')
  const [showLiveSection, setShowLiveSection] = useState(false)
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([])

  const loadLiveSetting = useCallback(async () => {
    const enabled = await fetchSiteSetting('show_user_dashboard_live_section', 'false')
    setShowLiveSection(enabled)
  }, [])

  useEffect(() => {
    loadLiveSetting()
    const handleSettingsUpdate = () => {
      loadLiveSetting()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('site_settings_updated', handleSettingsUpdate)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('site_settings_updated', handleSettingsUpdate)
      }
    }
  }, [loadLiveSetting])

  useEffect(() => {
    if (!showLiveSection && activeTab === 'LIVE') {
      setActiveTab('OVERVIEW')
    }
  }, [showLiveSection, activeTab])

  const [claiming, setClaiming] = useState(false)
  const [claimStatus, setClaimStatus] = useState('')

  // Edit State
  const [editIgn, setEditIgn] = useState('')
  const [editUid, setEditUid] = useState('')
  const [editFullName, setEditFullName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editInstagram, setEditInstagram] = useState('')
  const [editDiscord, setEditDiscord] = useState('')
  const [editBio, setEditBio] = useState('')
  const [editAvatarUrl, setEditAvatarUrl] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarMsg, setAvatarMsg] = useState('')

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !profile) return

    setUploadingAvatar(true)
    setAvatarMsg('')
    const res = await uploadAvatarToSupabase(file, profile.id)
    setUploadingAvatar(false)
    if (res.success) {
      setAvatarMsg('Profile photo uploaded and saved successfully!')
      if (res.avatarUrl) setEditAvatarUrl(res.avatarUrl)
      onProfileUpdated()
    } else {
      setAvatarMsg(res.error || 'Failed to upload profile photo.')
    }
  }

  const handleSelectPresetAvatar = async (url: string) => {
    setEditAvatarUrl(url)
    const res = await updateUserProfile({ avatar_url: url })
    if (res.success) {
      setAvatarMsg('Preset avatar applied!')
      onProfileUpdated()
    }
  }

  useEffect(() => {
    if (profile) {
      setEditIgn(profile.ign || '')
      setEditUid(profile.free_fire_uid || '')
      setEditFullName(profile.full_name || '')
      setEditPhone(profile.phone || '')
      setEditLocation(profile.location || '')
      setEditInstagram(profile.instagram || '')
      setEditDiscord(profile.discord || '')
      setEditBio(profile.bio || '')
      setEditAvatarUrl(profile.avatar_url || '')
      loadUserData()
    }
  }, [profile])

  async function loadUserData() {
    if (!profile) return
    const regs = await fetchUserRegistrations(profile.id)
    setRegistrations(regs)
  }

  if (!isOpen || !profile) return null

  const handleDailyClaim = async () => {
    setClaiming(true)
    setClaimStatus('')
    const res = await claimDailyLoginReward()
    setClaiming(false)
    if (res.success) {
      setClaimStatus(`+${res.xp_earned || 10} XP Claimed! Current streak: ${res.streak || 1} Days`)
      onProfileUpdated()
      loadUserData()
    } else {
      setClaimStatus(res.message || 'Already claimed today!')
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingEdit(true)
    setSaveMsg('')

    const res = await updateUserProfile({
      ign: editIgn.trim(),
      ...(profile.free_fire_uid ? {} : { free_fire_uid: editUid.trim() }),
      bio: editBio.trim(),
      full_name: editFullName.trim(),
      phone: editPhone.trim(),
      location: editLocation.trim(),
      instagram: editInstagram.trim(),
      discord: editDiscord.trim(),
      ...(editAvatarUrl.trim() ? { avatar_url: editAvatarUrl.trim() } : {}),
    })

    setSavingEdit(false)
    if (res.success) {
      setSaveMsg('Profile and personal details updated successfully!')
      onProfileUpdated()
    } else {
      setSaveMsg(res.error || 'Failed to update profile')
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    onProfileUpdated()
    onClose()
  }

  // Level progress math
  const nextLevelXp = Math.pow(profile.level, 2) * 100
  const prevLevelXp = Math.pow(profile.level - 1, 2) * 100
  const xpCurrentRange = profile.total_xp - prevLevelXp
  const xpNeededRange = nextLevelXp - prevLevelXp
  const progressPercent = Math.min(100, Math.max(0, Math.floor((xpCurrentRange / xpNeededRange) * 100)))

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Player dashboard">
      <div className="modal-panel relative flex h-[95vh] w-full max-w-5xl flex-col overflow-hidden p-0 sm:h-[90vh] 2xl:max-w-6xl">
        {/* Header - Profile Photo positioned at top right corner */}
        <div className="flex items-center justify-between gap-3 border-b border-ink bg-surface px-4 py-3.5 sm:px-8 sm:py-5">
          {/* Left Side: User Info */}
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="max-w-[175px] truncate font-sans text-lg font-bold uppercase tracking-tight text-ink sm:max-w-none sm:text-2xl">
                {profile.ign}
              </h3>
              <span className="badge badge-brand">{profile.player_id}</span>
              {profile.role === 'admin' && (
                <span className="badge badge-cobalt">ADMIN</span>
              )}
            </div>
            <p className="truncate text-xs text-muted sm:text-sm">
              UID: <span className="font-mono font-bold text-cobalt">{profile.free_fire_uid || 'Not Set'}</span> &bull; LVL {profile.level}
            </p>
          </div>

          {/* Right Side: Profile Photo on Right Corner & Controls */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
            <div className="group relative shrink-0" title="Click to upload new profile photo">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.ign}
                  className="h-10 w-10 border border-ink object-cover sm:h-14 sm:w-14"
                />
              ) : (
                <div className="grid h-10 w-10 place-items-center border border-ink bg-brand-red font-display text-sm tracking-wider text-paper sm:h-14 sm:w-14 sm:text-lg">
                  {(profile.ign || profile.username || 'P').slice(0, 2).toUpperCase()}
                </div>
              )}
              <label
                className="absolute inset-0 flex cursor-pointer items-center justify-center bg-ink/75 text-paper opacity-0 transition-opacity group-hover:opacity-100"
                title="Upload Profile Photo"
              >
                <Camera size={16} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                  disabled={uploadingAvatar}
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="btn-danger btn-sm"
              >
                <LogOut size={13} /> <span>Logout</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="btn-ghost btn-icon"
                aria-label="Close dashboard"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Level XP Bar */}
        <div className="border-b border-rule bg-paper px-4 py-3 sm:px-8">
          <div className="mb-1.5 flex items-center justify-between text-xs sm:text-sm">
            <span className="font-bold uppercase tracking-[0.1em] text-ink">
              LVL {profile.level} PROGRESS
            </span>
            <span className="font-mono font-bold text-brand-red tabular-nums">
              {profile.total_xp.toLocaleString()} / {nextLevelXp.toLocaleString()} XP ({progressPercent}%)
            </span>
          </div>
          <div className="h-2.5 w-full border border-ink bg-surface">
            <div
              className="h-full bg-brand-red transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-ink bg-paper px-4 no-scrollbar sm:px-8">
          {[
            { id: 'OVERVIEW', label: 'Overview' },
            ...(showLiveSection
              ? [{ id: 'LIVE', label: 'Live arena', isLive: true }]
              : []),
            { id: 'SETTINGS', label: 'Edit profile & details' },
          ].map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as 'OVERVIEW' | 'LIVE' | 'SETTINGS')}
                className={`flex items-center gap-2 whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] transition-colors sm:px-6 sm:py-3.5 ${
                  isActive
                    ? 'border-b-2 border-brand-red bg-surface text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {tab.isLive ? (
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 bg-brand-red" aria-hidden="true" />
                    <span className="font-bold text-brand-red">Live arena</span>
                  </span>
                ) : (
                  tab.label
                )}
              </button>
            )
          })}
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto bg-paper p-4 sm:p-8">
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              {/* Daily Streak Box */}
              <div className="flex flex-col items-start justify-between gap-4 border border-ink border-l-4 border-l-brand-red bg-surface p-4 sm:flex-row sm:items-center sm:p-6">
                <div className="w-full sm:w-auto">
                  <div className="flex items-center gap-2">
                    <Flame className="text-brand-red" size={20} />
                    <h4 className="font-sans text-lg font-bold uppercase tracking-tight text-ink">
                      Daily login streak
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-muted sm:text-sm">
                    Current Streak: <strong className="text-brand-red">{profile.login_streak} Days</strong> (Longest: {profile.longest_login_streak} Days)
                  </p>
                  {claimStatus && (
                    <p className="mt-2 text-xs font-bold text-cobalt sm:text-sm">{claimStatus}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleDailyClaim}
                  disabled={claiming}
                  className="btn-primary w-full shrink-0 sm:w-auto"
                >
                  {claiming ? 'Claiming...' : 'Claim today +10 XP'}
                </button>
              </div>

              {/* User Specific Stats Grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="min-w-0 border border-ink bg-paper p-4 sm:p-5">
                  <p className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                    Total XP
                  </p>
                  <p className="mt-1.5 truncate font-sans text-2xl font-bold tracking-tight text-brand-red tabular-nums sm:text-3xl">
                    {profile.total_xp.toLocaleString()}
                  </p>
                </div>
                <div className="min-w-0 border border-ink bg-paper p-4 sm:p-5">
                  <p className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                    Player level
                  </p>
                  <p className="mt-1.5 truncate font-sans text-2xl font-bold tracking-tight text-ink tabular-nums sm:text-3xl">
                    LVL {profile.level}
                  </p>
                </div>
                <div className="min-w-0 border border-ink bg-paper p-4 sm:p-5">
                  <p className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                    Registrations
                  </p>
                  <p className="mt-1.5 truncate font-sans text-2xl font-bold tracking-tight text-cobalt tabular-nums sm:text-3xl">
                    {registrations.length}
                  </p>
                </div>
                <div className="min-w-0 border border-ink bg-paper p-4 sm:p-5">
                  <p className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                    Login streak
                  </p>
                  <p className="mt-1.5 truncate font-sans text-2xl font-bold tracking-tight text-ink tabular-nums sm:text-3xl">
                    {profile.login_streak} DAYS
                  </p>
                </div>
              </div>

              {/* Player Profile & Personal Details Card */}
              <div className="space-y-4 border border-ink bg-surface p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                    <User size={14} className="text-cobalt" /> Personal profile &amp; details
                  </h4>
                  <button
                    type="button"
                    onClick={() => setActiveTab('SETTINGS')}
                    className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-red hover:underline"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-3">
                  <div className="min-w-0 border border-rule bg-paper p-3">
                    <span className="mb-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      IGN
                    </span>
                    <strong className="block truncate text-sm text-ink">{profile.ign || 'Player'}</strong>
                  </div>
                  <div className="min-w-0 border border-rule bg-paper p-3">
                    <span className="mb-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      Real name
                    </span>
                    <strong className="block truncate text-sm text-ink">{profile.full_name || 'Not set'}</strong>
                  </div>
                  <div className="min-w-0 border border-rule bg-paper p-3">
                    <span className="mb-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      Phone
                    </span>
                    <strong className="block truncate text-sm text-ink">{profile.phone || 'Not set'}</strong>
                  </div>
                  <div className="min-w-0 border border-rule bg-paper p-3">
                    <span className="mb-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      Location
                    </span>
                    <strong className="block truncate text-sm text-ink">{profile.location || 'Karnataka, India'}</strong>
                  </div>
                  <div className="min-w-0 border border-rule bg-paper p-3">
                    <span className="mb-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      Instagram
                    </span>
                    <strong className="block truncate text-sm text-ink">
                      {profile.instagram ? `@${profile.instagram.replace(/^@/, '')}` : 'Not set'}
                    </strong>
                  </div>
                  <div className="min-w-0 border border-rule bg-paper p-3">
                    <span className="mb-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      Discord
                    </span>
                    <strong className="block truncate text-sm text-ink">{profile.discord || 'Not set'}</strong>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                    Warrior bio
                  </span>
                  <p className="border border-rule bg-paper p-3 text-xs leading-relaxed text-muted sm:text-sm">
                    {profile.bio || 'No warrior bio written yet.'}
                  </p>
                </div>
              </div>

              {/* User Specific Tournament Registrations */}
              {registrations.length > 0 && (
                <div className="space-y-4 pt-2">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                    <Swords size={15} className="text-brand-red" /> Your tournament registrations
                  </h4>
                  <div className="space-y-3">
                    {registrations.map((reg) => (
                      <div
                        key={reg.id}
                        className="flex flex-col justify-between gap-4 border border-ink bg-paper p-4 sm:flex-row sm:items-center sm:p-5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="badge badge-ink">
                              {reg.tournaments?.game_mode || reg.tournaments?.tournament_type || 'FREE FIRE'}
                            </span>
                            {reg.tournaments?.status === 'completed' && (
                              <span className="badge badge-cobalt">Completed</span>
                            )}
                          </div>
                          <h5 className="mt-2 truncate font-sans text-base font-bold text-ink sm:text-lg">
                            {reg.tournaments?.title || 'ELITE TOURNAMENT'}
                          </h5>
                          <div className="mt-2 space-y-2 text-xs">
                            <p className="truncate font-bold text-ink">
                              Team: <span className="text-brand-red">{reg.team_name || reg.captain_name}</span>
                            </p>
                            <div className="grid grid-cols-2 gap-2 border border-rule bg-surface p-2.5 text-xs">
                              <div className="text-ink">
                                Leader: <strong>{reg.captain_name}</strong>
                                <span className="block font-mono text-[11px] text-cobalt">
                                  UID: {reg.captain_free_fire_uid || 'N/A'}
                                </span>
                              </div>
                              <div className="text-ink">
                                2nd Player: <strong>{reg.teammate_names?.[0] || 'N/A'}</strong>
                                <span className="block font-mono text-[11px] text-cobalt">
                                  UID: {reg.teammate_uids?.[0] || 'N/A'}
                                </span>
                              </div>
                              <div className="text-ink">
                                3rd Player: <strong>{reg.teammate_names?.[1] || 'N/A'}</strong>
                                <span className="block font-mono text-[11px] text-cobalt">
                                  UID: {reg.teammate_uids?.[1] || 'N/A'}
                                </span>
                              </div>
                              <div className="text-ink">
                                4th Player: <strong>{reg.teammate_names?.[2] || 'N/A'}</strong>
                                <span className="block font-mono text-[11px] text-cobalt">
                                  UID: {reg.teammate_uids?.[2] || 'N/A'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end sm:justify-center">
                          <span className="badge badge-ink">
                            {reg.registration_status}
                          </span>
                          {reg.placement ? (
                            <div className="flex items-center gap-2 text-xs font-bold text-brand-red">
                              <span>
                                {reg.placement === 1
                                  ? '1st Place Winner'
                                  : reg.placement === 2
                                    ? '2nd Place Runner Up'
                                    : reg.placement === 3
                                      ? '3rd Place'
                                      : `Rank #${reg.placement}`}
                              </span>
                              <span>({reg.kills || 0} Kills)</span>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'LIVE' && showLiveSection && (
            <LiveTournamentSection
              currentUserProfile={profile}
              onProfileUpdated={() => {
                onProfileUpdated()
                loadUserData()
              }}
            />
          )}

          {activeTab === 'SETTINGS' && (
            <div className="max-w-2xl space-y-6">
              {/* Profile Photo Section */}
              <div className="space-y-4 border border-ink bg-surface p-4 sm:p-6">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                  <Camera size={14} className="text-brand-red" /> Profile photo &amp; gaming avatar
                </h4>

                <div className="flex items-center gap-4">
                  {(editAvatarUrl || profile.avatar_url) ? (
                    <img
                      src={editAvatarUrl || profile.avatar_url || ''}
                      alt={profile.ign}
                      className="h-16 w-16 shrink-0 border border-ink object-cover sm:h-20 sm:w-20"
                    />
                  ) : (
                    <div className="grid h-16 w-16 shrink-0 place-items-center border border-ink bg-brand-red font-display text-xl tracking-wider text-paper sm:h-20 sm:w-20">
                      {(profile.ign || profile.username || 'P').slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-2">
                    <label className="btn-primary btn-sm inline-flex cursor-pointer">
                      <Camera size={13} /> {uploadingAvatar ? 'Uploading...' : 'Upload photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        className="hidden"
                        disabled={uploadingAvatar}
                      />
                    </label>
                    <p className="text-xs text-muted">
                      JPG, PNG, WEBP, or choose a preset below.
                    </p>
                    {avatarMsg && <p className="text-xs font-bold text-cobalt">{avatarMsg}</p>}
                  </div>
                </div>

                {/* Preset Avatars */}
                <div className="border-t border-rule pt-3">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    Or choose a gaming preset avatar:
                  </span>
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {PRESET_AVATARS.map((presetUrl, idx) => {
                      const isSelected = editAvatarUrl === presetUrl || profile.avatar_url === presetUrl
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectPresetAvatar(presetUrl)}
                          className={`relative h-12 w-12 shrink-0 overflow-hidden border-2 transition-colors ${
                            isSelected ? 'border-brand-red' : 'border-rule hover:border-ink'
                          }`}
                        >
                          <img src={presetUrl} alt={`Avatar preset ${idx + 1}`} className="h-full w-full object-cover" />
                          {isSelected && (
                            <span className="absolute inset-0 flex items-center justify-center bg-brand-red/35 text-paper">
                              <Check size={14} />
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Custom Avatar URL option */}
                <div className="border-t border-rule pt-3">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    Or paste image URL:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={editAvatarUrl}
                      onChange={(e) => setEditAvatarUrl(e.target.value)}
                      placeholder="https://example.com/avatar.jpg"
                      className="field text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSelectPresetAvatar(editAvatarUrl)}
                      className="btn-secondary btn-sm shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>

              {/* Edit Profile & Personal Details Form */}
              <form onSubmit={handleSaveProfile} className="space-y-4 border border-ink bg-paper p-4 sm:p-6">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                  <User size={14} className="text-cobalt" /> Edit personal &amp; in-game details
                </h4>

                {saveMsg && <StatusBanner tone="info">{saveMsg}</StatusBanner>}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Player / in-game name (IGN) *
                    </label>
                    <input
                      type="text"
                      required
                      value={editIgn}
                      onChange={(e) => setEditIgn(e.target.value)}
                      placeholder="e.g. RAJESH FF, DEVA"
                      className="field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Full real name
                    </label>
                    <input
                      type="text"
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      placeholder="Your actual name"
                      className="field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Phone / WhatsApp number
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      City / Location
                    </label>
                    <input
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      placeholder="e.g. Bengaluru, Hubli, Mysuru"
                      className="field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Instagram username
                    </label>
                    <input
                      type="text"
                      value={editInstagram}
                      onChange={(e) => setEditInstagram(e.target.value)}
                      placeholder="e.g. elite_warrior"
                      className="field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Discord tag
                    </label>
                    <input
                      type="text"
                      value={editDiscord}
                      onChange={(e) => setEditDiscord(e.target.value)}
                      placeholder="e.g. warrior#1234"
                      className="field"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    Warrior bio
                  </label>
                  <textarea
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Tell other Karnataka players about your playstyle, best weapons, and achievements..."
                    className="field min-h-[92px] py-2.5"
                  />
                </div>

                {/* Read only Unique Identifiers */}
                <div className="grid grid-cols-1 gap-4 border-t border-rule pt-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Free Fire UID (permanently bound)
                    </label>
                    <input
                      type="text"
                      value={editUid}
                      readOnly
                      disabled
                      className="field cursor-not-allowed bg-surface font-mono text-muted"
                    />
                  </div>

                  {profile.email && (
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                        Registered email (unique key)
                      </label>
                      <input
                        type="email"
                        value={profile.email}
                        readOnly
                        disabled
                        className="field cursor-not-allowed bg-surface text-muted"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="btn-primary"
                  >
                    <Save size={15} /> {savingEdit ? 'Saving details...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
