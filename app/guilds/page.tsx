'use client'

import { useState, useEffect } from 'react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { SectionHeader } from '../../components/layout/SectionHeader'
import { AntonBadge, CategoryMarker } from '../../components/ui/editorial'
import {
  Shield,
  Plus,
  Edit2,
  Trash2,
  X,
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  Crown,
  Trophy,
  Flame,
  Crosshair,
  Star,
  Dices,
  Megaphone,
  Users,
  ClipboardList,
} from 'lucide-react'
import {
  fetchAllGuilds,
  fetchGuildWithMembers,
  createGuild,
  fetchEliteArmyGuild,
  fetchSiteSetting,
  getUserProfile,
  fetchRegisteredPlayers,
  addOrRegisterGuildMember,
  updateGuildMemberDetails,
  deleteGuildMember,
  fetchGuildTests,
  GUILD_ROLES,
  normalizeGuildRole,
} from '../../lib/supabase'
import { UserAvatar } from '../../components/ui/UserAvatar'
import { GuildTestSection } from '../../components/guilds/GuildTestSection'
import { Profile, Guild, GuildMember } from '../../lib/types'
import {
  GUILD_RANK_TIERS,
  getGuildRoleRank,
  getGuildTierTheme,
  getMemberPositionMap,
} from '../../lib/guild-challenges'

function GuildRankEmblem({ rank }: { rank: number }) {
  if (rank >= 1 && rank <= 3) {
    const palette =
      rank === 1
        ? { stroke: '#f59e0b', fill: '#fbbf24', text: '#fef08a' }
        : rank === 2
          ? { stroke: '#94a3b8', fill: '#cbd5e1', text: '#f1f5f9' }
          : { stroke: '#ea580c', fill: '#fb923c', text: '#fed7aa' }

    return (
      <div
        className="relative flex h-8 w-9 shrink-0 items-center justify-center sm:h-10 sm:w-11"
        title={`Rank #${rank}`}
      >
        <svg viewBox="0 0 44 36" className="h-full w-full" aria-hidden="true">
          <path
            d="M12 29 C6 25, 4 17, 7 10 C8 14, 9 16, 11 18 C8 19, 8 23, 12 29 Z"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 31 C10 29, 7 25, 6 20 M11 26 C8 24, 6 21, 6 17 M11 20 C8 18, 7 15, 8 12"
            fill="none"
            stroke={palette.fill}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M32 29 C38 25, 40 17, 37 10 C36 14, 35 16, 33 18 C36 19, 36 23, 32 29 Z"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M29 31 C34 29, 37 25, 38 20 M33 26 C36 24, 38 21, 38 17 M33 20 C36 18, 37 15, 36 12"
            fill="none"
            stroke={palette.fill}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <span
          className="absolute inset-0 flex items-center justify-center font-sans text-xs font-black tracking-tight sm:text-sm"
          style={{ color: palette.text }}
        >
          #{rank}
        </span>
      </div>
    )
  }

  return (
    <span className="inline-flex h-7 min-w-[2.15rem] shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 px-1.5 font-sans text-[11px] font-extrabold tracking-tight text-white sm:h-8 sm:min-w-[2.5rem] sm:text-xs">
      #{rank}
    </span>
  )
}

function getRosterCardStyle(roleRank: number, assignedRank: number) {
  if (assignedRank === 1 || roleRank === 1) {
    return {
      card: 'border-amber-400/90 bg-gradient-to-r from-[#1c1608] via-[#15171c] to-[#2e1a07] shadow-[0_4px_18px_rgba(245,158,11,0.2)]',
      roleBadge: 'border-transparent bg-[#e11d48] text-white',
    }
  }
  if (assignedRank === 2 || roleRank === 2) {
    return {
      card: 'border-slate-400/80 bg-gradient-to-r from-[#15181e] via-[#191c24] to-[#252a34] shadow-[0_4px_14px_rgba(148,163,184,0.16)]',
      roleBadge: 'border-transparent bg-[#2563eb] text-white',
    }
  }
  if (assignedRank === 3 || roleRank === 3) {
    return {
      card: 'border-orange-400/85 bg-gradient-to-r from-[#1f130c] via-[#17161c] to-[#2f180e] shadow-[0_4px_16px_rgba(234,88,12,0.18)]',
      roleBadge: 'border-transparent bg-[#7c3aed] text-white',
    }
  }
  if (roleRank === 4) {
    return {
      card: 'border-neutral-700/80 bg-gradient-to-r from-[#14171f] to-[#1a1e28] hover:border-neutral-500',
      roleBadge: 'border-white/20 bg-white/10 text-white',
    }
  }
  if (roleRank === 5 || roleRank === 6) {
    return {
      card: 'border-neutral-700/80 bg-gradient-to-r from-[#14171f] to-[#1a1e28] hover:border-neutral-500',
      roleBadge: 'border-white/15 bg-white/10 text-neutral-200',
    }
  }
  if (roleRank === 7) {
    return {
      card: 'border-neutral-700/80 bg-gradient-to-r from-[#14171f] to-[#1a1e28] hover:border-neutral-500',
      roleBadge: 'border-white/15 bg-white/5 text-neutral-300',
    }
  }
  return {
    card: 'border-neutral-700/80 bg-gradient-to-r from-[#14171f] to-[#1a1e28] hover:border-neutral-500',
    roleBadge: 'border-white/10 bg-white/5 text-neutral-300',
  }
}

export default function GuildsPage() {
  const [allGuilds, setAllGuilds] = useState<Guild[]>([])
  const [selectedGuildId, setSelectedGuildId] = useState<string>('')
  const [guildInfo, setGuildInfo] = useState<{ guild: Guild | null; members: GuildMember[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingGuild, setLoadingGuild] = useState(false)
  const [showGuildSection, setShowGuildSection] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [currentUserProfile, setCurrentUserProfile] = useState<Profile | null>(null)
  const [registeredPlayers, setRegisteredPlayers] = useState<Profile[]>([])
  const [guildPageTab, setGuildPageTab] = useState<'ROSTER' | 'TEST'>('ROSTER')
  const [hasOpenGuildTest, setHasOpenGuildTest] = useState(false)

  // Admin Modals & Controls State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isCreateGuildModalOpen, setIsCreateGuildModalOpen] = useState(false)
  const [createGuildName, setCreateGuildName] = useState('')
  const [createGuildDesc, setCreateGuildDesc] = useState('')
  const [createGuildGlory, setCreateGuildGlory] = useState('0')
  const [creatingGuild, setCreatingGuild] = useState(false)
  const [editingMember, setEditingMember] = useState<GuildMember | null>(null)
  const [selectedPlayerId, setSelectedPlayerId] = useState('')
  const [playerSearchQuery, setPlayerSearchQuery] = useState('')
  const [newUid, setNewUid] = useState('')
  const [newPlayerName, setNewPlayerName] = useState('')
  const [newRanking, setNewRanking] = useState('1')
  const [newGlory, setNewGlory] = useState('1000')
  const [newRole, setNewRole] = useState<string>('👤 Member')
  const [submitting, setSubmitting] = useState(false)
  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type })
    setTimeout(() => setNotification(null), 4000)
  }

  const handleSelectGuild = async (targetId: string) => {
    if (!targetId || targetId === selectedGuildId) return
    setSelectedGuildId(targetId)
    setLoadingGuild(true)
    try {
      const guildData = await fetchGuildWithMembers(targetId)
      setGuildInfo(guildData)
      setNewRanking(String((guildData?.members?.length || 0) + 1))
    } finally {
      setLoadingGuild(false)
    }
  }

  async function load() {
    try {
      const [isVisible, prof, guildsList, players, guildTests] = await Promise.all([
        fetchSiteSetting('show_guild_section', 'true'),
        getUserProfile(),
        fetchAllGuilds(),
        fetchRegisteredPlayers(),
        fetchGuildTests(false),
      ])
      setShowGuildSection(isVisible)
      setCurrentUserProfile(prof)
      setIsAdmin(prof?.role === 'admin')
      setAllGuilds(guildsList)
      setRegisteredPlayers(players || [])
      setHasOpenGuildTest((guildTests || []).some((t) => t.is_registration_open))

      const activeGId = selectedGuildId && guildsList.some((g) => g.id === selectedGuildId)
        ? selectedGuildId
        : (guildsList[0]?.id || '')
      setSelectedGuildId(activeGId)

      const guildData = await fetchGuildWithMembers(activeGId)
      setGuildInfo(guildData)
      setNewRanking(String((guildData?.members?.length || 0) + 1))
      setLoading(false)
    } catch (err) {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()

    const handleUpdate = () => {
      load()
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('site_settings_updated', handleUpdate)
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('site_settings_updated', handleUpdate)
      }
    }
  }, [])

  const handleSelectRegisteredPlayer = (playerId: string) => {
    setSelectedPlayerId(playerId)
    if (!playerId) return
    const sel = registeredPlayers.find((p) => p.id === playerId)
    if (sel) {
      setNewUid(sel.free_fire_uid || '')
      setNewPlayerName(sel.ign || sel.username || '')
    }
  }

  const handleGuildUidChange = (uidVal: string) => {
    const prevSelected = registeredPlayers.find((p) => p.id === selectedPlayerId)
    setNewUid(uidVal)
    const trimmed = uidVal.trim()
    if (!trimmed) {
      if (prevSelected?.free_fire_uid) {
        setSelectedPlayerId('')
      }
      return
    }
    const matched = registeredPlayers.find((p) => p.free_fire_uid?.trim() === trimmed)
    if (matched) {
      setSelectedPlayerId(matched.id)
      if (!newPlayerName.trim() || (prevSelected && newPlayerName.trim() === (prevSelected.ign || prevSelected.username || '').trim())) {
        setNewPlayerName(matched.ign || matched.username || '')
      }
    } else if (prevSelected && prevSelected.free_fire_uid?.trim() && prevSelected.free_fire_uid.trim() !== trimmed) {
      setSelectedPlayerId('')
    }
  }

  // Admin: Create Guild Handler
  const handleCreateGuild = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createGuildName.trim()) {
      showNotification('Guild name is required', 'error')
      return
    }
    setCreatingGuild(true)
    const res = await createGuild({
      name: createGuildName.trim(),
      description: createGuildDesc.trim(),
      glory_points: parseInt(createGuildGlory) || 0,
    })
    setCreatingGuild(false)
    if (res.success && res.guild) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(`Guild "${res.guild.name}" created successfully!`)
      setCreateGuildName('')
      setCreateGuildDesc('')
      setCreateGuildGlory('0')
      setIsCreateGuildModalOpen(false)
      const freshGuilds = await fetchAllGuilds()
      setAllGuilds(freshGuilds)
      await handleSelectGuild(res.guild.id)
    } else {
      showNotification(res.error || 'Failed to create guild', 'error')
    }
  }

  // Admin: Add Guild Member Handler
  const handleAddGuildPlayer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!guildInfo?.guild) {
      showNotification('Guild record not loaded yet. Please wait.', 'error')
      return
    }
    if (!selectedPlayerId && !newUid.trim()) {
      showNotification('Please select a registered player or enter a Free Fire UID!', 'error')
      return
    }
    if (!newPlayerName.trim()) {
      showNotification('Please enter the Name of the Player!', 'error')
      return
    }

    setSubmitting(true)
    const res = await addOrRegisterGuildMember({
      guildId: guildInfo.guild.id,
      selectedPlayerId,
      uid: newUid,
      playerName: newPlayerName,
      role: newRole,
      glory: parseInt(newGlory) || 1000,
      ranking: parseInt(newRanking) || ((guildInfo.members?.length || 0) + 1),
      kills: 0,
    })
    setSubmitting(false)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        res.wasNewlyRegistered
          ? `UID ${newUid.trim()} registered as ${res.playerName || newPlayerName.trim()} and added to ${guildInfo.guild.name}!`
          : `Player ${res.playerName || newPlayerName.trim()} added to ${guildInfo.guild.name}!`
      )
      setIsAddModalOpen(false)
      setSelectedPlayerId('')
      setPlayerSearchQuery('')
      setNewUid('')
      setNewPlayerName('')
      setNewGlory('1000')
      await handleSelectGuild(guildInfo.guild.id)
      const freshGuilds = await fetchAllGuilds()
      setAllGuilds(freshGuilds)
    } else {
      showNotification(res.error || 'Failed to add player to guild', 'error')
    }
  }

  // Admin: Save Edited Guild Member Handler
  const handleSaveEditedMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingMember) return

    setSubmitting(true)
    const res = await updateGuildMemberDetails(editingMember.id, {
      role: editingMember.guild_role,
      glory: parseInt(String(editingMember.glory_contributed)) || 0,
      ranking: parseInt(String(editingMember.ranking)) || 1,
      kills: parseInt(String(editingMember.kills)) || 0,
      userId: editingMember.user_id,
      playerName: editingMember.player_name,
    })
    setSubmitting(false)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification('Guild member details updated successfully!')
      setEditingMember(null)
      if (guildInfo?.guild?.id) {
        await handleSelectGuild(guildInfo.guild.id)
      }
    } else {
      showNotification(res.error || 'Failed to update member', 'error')
    }
  }

  // Admin: Delete Guild Member Handler
  const handleDeleteGuildPlayer = async (memberId: string, userId?: string) => {
    if (!confirm(`Are you sure you want to remove this player from ${guildInfo?.guild?.name || 'this guild'}?`)) return
    const res = await deleteGuildMember(memberId, userId, guildInfo?.guild?.id)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(`Player removed from ${guildInfo?.guild?.name || 'guild'} and roster rankings re-arranged.`, 'success')
      if (guildInfo?.guild?.id) {
        await handleSelectGuild(guildInfo.guild.id)
        const freshGuilds = await fetchAllGuilds()
        setAllGuilds(freshGuilds)
      }
    } else {
      showNotification(res.error || 'Failed to remove player', 'error')
    }
  }

  if (!loading && !showGuildSection && !isAdmin) {
    return (
      <SitePage>
        <div className="site-container flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
          <div className="hero-frame max-w-xl bg-paper p-8 sm:p-10">
            <span className="mx-auto grid h-14 w-14 place-items-center border border-ink bg-surface text-ink">
              <Shield size={28} />
            </span>
            <h1 className="mt-5 font-sans text-2xl font-bold tracking-tight text-ink">
              Guild section offline
            </h1>
            <p className="mt-2 text-sm text-muted">
              The guild section is currently hidden by the site administrator.
              Please check back later.
            </p>
            <a href="/" className="btn-primary mt-6">
              Return home
            </a>
          </div>
        </div>
      </SitePage>
    )
  }

  const filteredPlayers = registeredPlayers.filter((p) => {
    if (!playerSearchQuery.trim()) return true
    const q = playerSearchQuery.toLowerCase()
    return (
      (p.ign && p.ign.toLowerCase().includes(q)) ||
      (p.username && p.username.toLowerCase().includes(q)) ||
      (p.player_id && p.player_id.toLowerCase().includes(q)) ||
      (p.free_fire_uid && p.free_fire_uid.toLowerCase().includes(q))
    )
  })

  const rankedMembers = guildInfo?.members || []

  const memberPositions = getMemberPositionMap(rankedMembers)

  return (
    <SitePage>
      {notification && (
        <div className="fixed right-4 top-20 z-[95] lg:top-24">
          <div
            className={`dropdown-frame flex items-center gap-2.5 px-4 py-3 text-xs font-bold ${
              notification.type === 'success'
                ? 'bg-ink text-paper'
                : 'border-brand-red bg-brand-red text-paper'
            }`}
          >
            {notification.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{notification.text}</span>
          </div>
        </div>
      )}

      <div className="site-container pb-16 pt-3 sm:pb-24 sm:pt-0">
        {/* Mobile-only compact guild title (hides extra summary/directory/ladder cards on small screens) */}
        <div className="mb-4 flex items-center justify-between gap-3 sm:hidden">
          <h1 className="min-w-0 truncate font-display text-2xl font-black uppercase tracking-tight text-ink">
            {guildInfo?.guild?.name || 'Official Guild'}
          </h1>
          {allGuilds.length > 1 && (
            <select
              aria-label="Select guild"
              value={guildInfo?.guild?.id || selectedGuildId}
              onChange={(e) => handleSelectGuild(e.target.value)}
              className="shrink-0 rounded-full border border-[#d6dce6] bg-white px-3 py-1.5 text-xs font-bold text-[#0e1420] shadow-xs outline-none focus:border-[#cc182b]"
            >
              {allGuilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Competitive Guilds Hero Banner (Proportional compression across Mobile & PC) */}
        <section className="relative mb-3 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm sm:mb-4 sm:rounded-2xl">
          {/* Right Slanted Crimson-Black Graphic + Full ELITE ARMY Artwork (anchored right so flag never clips) */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-[48%] overflow-hidden bg-[#0c0204] sm:w-[44%] lg:w-[42%]"
            style={{ clipPath: 'polygon(14% 0, 100% 0, 100% 100%, 0% 100%)' }}
          >
            {/* Red diagonal edge highlight */}
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 z-10 w-1 bg-[#ed1c24]/90 sm:w-1.5"
            />
            <img
              src="/images/guilds-hero-banner.jpg"
              alt="ELITE ARMY Competitive Guilds"
              className="h-full w-full object-cover object-right"
            />
          </div>

          <div className="relative z-10 flex min-h-[92px] w-[58%] flex-col justify-center py-2.5 pl-3 pr-1 sm:min-h-[165px] sm:w-[60%] sm:py-5 sm:pl-6 sm:pr-4 lg:min-h-[210px] lg:pl-8">
            {/* Kicker */}
            <div className="flex items-center gap-1 sm:gap-2">
              <span className="h-2.5 w-0.5 -skew-x-12 bg-[#d91c24] sm:h-3.5 sm:w-1" aria-hidden="true" />
              <span className="truncate text-[7px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 xs:text-[8px] sm:text-xs sm:tracking-[0.14em]">
                Official competitive squads
              </span>
            </div>

            {/* Title with Crown above GUILDS — stays single-line across mobile & PC */}
            <div className="mt-1 flex flex-nowrap items-end gap-x-1 sm:mt-1.5 sm:gap-x-3">
              <h1 className="whitespace-nowrap font-sans text-[17px] font-black italic uppercase leading-none tracking-tight text-black xs:text-[20px] sm:text-4xl lg:text-[46px]">
                COMPETITIVE
              </h1>
              <div className="relative inline-flex shrink-0 flex-col items-center">
                <Crown
                  size={11}
                  className="mb-0.5 text-[#d91c24] sm:h-6 sm:w-6"
                  strokeWidth={2.5}
                />
                <span className="whitespace-nowrap font-sans text-[17px] font-black italic uppercase leading-none tracking-tight text-[#d91c24] xs:text-[20px] sm:text-4xl lg:text-[46px]">
                  GUILDS
                </span>
              </div>
            </div>

            {/* 3 Meta Pills — single compact row on mobile & PC */}
            <div className="mt-2 flex flex-nowrap items-center gap-1 overflow-hidden sm:mt-4 sm:flex-wrap sm:gap-2.5">
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-gradient-to-r from-[#8b0000] to-[#d91c24] px-1.5 py-0.5 text-[6.5px] font-extrabold uppercase tracking-wide text-white shadow-xs xs:text-[7.5px] sm:gap-1.5 sm:px-3.5 sm:py-1 sm:text-xs">
                <Users size={8} className="sm:h-3 sm:w-3" />
                {allGuilds.length} Squads
                <span className="hidden sm:inline">Registered</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#d91c24]/60 bg-white px-1.5 py-0.5 text-[6.5px] font-extrabold uppercase tracking-wide text-black shadow-2xs xs:text-[7.5px] sm:gap-1.5 sm:border-[1.5px] sm:px-3.5 sm:py-1 sm:text-xs">
                <Crown size={8} className="text-[#d91c24] sm:h-3 sm:w-3" />
                {guildInfo?.guild?.name || 'ELITE ARMY'}
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#d91c24]/60 bg-white px-1.5 py-0.5 text-[6.5px] font-extrabold uppercase tracking-wide text-black shadow-2xs xs:text-[7.5px] sm:gap-1.5 sm:border-[1.5px] sm:px-3.5 sm:py-1 sm:text-xs">
                <Users size={8} className="text-[#d91c24] sm:h-3 sm:w-3" />
                {rankedMembers.length} Members
                <span className="hidden sm:inline">Active</span>
              </span>
            </div>

            {isAdmin && (
              <div className="mt-3 hidden flex-wrap items-center gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => setIsCreateGuildModalOpen(true)}
                  className="btn-primary btn-sm"
                >
                  <Plus size={14} /> Create new guild
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewRanking(String((guildInfo?.members?.length || 0) + 1))
                    setIsAddModalOpen(true)
                  }}
                  className="btn-secondary btn-sm"
                >
                  <Plus size={14} /> Add member
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Compact Action Bar: Guild Roster | Guild Test Registration | Open Banner */}
        <div className="mb-3 flex flex-col items-stretch overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs sm:mb-4 lg:flex-row">
          <div className="flex items-stretch">
            <button
              type="button"
              onClick={() => setGuildPageTab('ROSTER')}
              className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[9px] font-extrabold uppercase tracking-wider transition-colors sm:flex-initial sm:gap-2 sm:px-5 sm:py-3 sm:text-xs ${
                guildPageTab === 'ROSTER'
                  ? 'bg-[#14171f] text-white'
                  : 'bg-white text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              <Users size={12} className="shrink-0 sm:h-3.5 sm:w-3.5" />
              <span>Guild Roster</span>
              {guildPageTab === 'ROSTER' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#d91c24] sm:h-[3px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setGuildPageTab('TEST')}
              className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap border-l border-neutral-200 px-2.5 py-2 text-[9px] font-extrabold uppercase tracking-wider transition-colors sm:flex-initial sm:gap-2 sm:px-5 sm:py-3 sm:text-xs ${
                guildPageTab === 'TEST'
                  ? 'bg-[#14171f] text-white'
                  : 'bg-white text-neutral-900 hover:bg-neutral-50'
              }`}
            >
              <ClipboardList size={12} className="shrink-0 text-[#d91c24] sm:h-3.5 sm:w-3.5" />
              <span>Guild Test Registration</span>
              {hasOpenGuildTest && (
                <span className="rounded bg-[#d91c24] px-1.5 py-0.5 text-[8px] font-black uppercase text-white sm:px-2 sm:text-[10px]">
                  Open
                </span>
              )}
              {guildPageTab === 'TEST' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#d91c24] sm:h-[3px]" />
              )}
            </button>
          </div>

          {hasOpenGuildTest && (
            <button
              type="button"
              onClick={() => setGuildPageTab('TEST')}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap bg-gradient-to-r from-[#6d070d] via-[#b40e15] to-[#7a0910] px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-white transition-all hover:brightness-110 sm:gap-2 sm:px-5 sm:py-3 sm:text-xs lg:justify-end"
            >
              <Megaphone size={12} className="shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="truncate">Guild test registration is open — Register now →</span>
            </button>
          )}
        </div>

        {guildPageTab === 'TEST' ? (
          <GuildTestSection
            currentUserProfile={currentUserProfile}
            guilds={allGuilds}
            onNotify={showNotification}
            onTestAvailabilityChange={setHasOpenGuildTest}
          />
        ) : (
          <>
        {/* Multi-Guild Selector Dropdown */}
        <div className="mb-6 hidden sm:block">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e3e7ef] bg-white px-4 py-3 shadow-xs">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <h2>
                <CategoryMarker accent="red">
                  Select squad ({allGuilds.length})
                </CategoryMarker>
              </h2>
              <select
                aria-label="Select competitive squad"
                value={guildInfo?.guild?.id || selectedGuildId}
                onChange={(e) => handleSelectGuild(e.target.value)}
                className="min-w-[220px] cursor-pointer rounded-lg border border-[#d6dce6] bg-[#f8f9fc] px-3.5 py-2 text-sm font-bold text-[#0e1420] outline-none transition-colors hover:border-[#b9c3d4] focus:border-[#cc182b]"
              >
                {allGuilds.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.member_count ?? 0} members · {(g.glory_points ?? 0).toLocaleString()} GP)
                  </option>
                ))}
              </select>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsCreateGuildModalOpen(true)}
                className="btn-primary btn-sm"
              >
                <Plus size={14} /> Create Guild
              </button>
            )}
          </div>
        </div>

        {/* Player Roster Section */}
        <div>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2 sm:mb-4">
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-600">
                <span className="inline-block h-3 w-1 -skew-x-12 bg-[#d91c24]" />
                Official roster
              </p>
              <h2 className="font-sans text-2xl font-black italic uppercase tracking-tight text-black sm:text-3xl">
                Competitive <span className="text-[#d91c24]">Rankings</span>
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="-skew-x-12 inline-flex items-center border-l-4 border-[#d91c24] bg-[#14171f] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-xs">
                <span className="flex skew-x-12 items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]" />
                  {rankedMembers.length} active
                </span>
              </span>
              {isAdmin && (
                <div className="sm:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setNewRanking(String((guildInfo?.members?.length || 0) + 1))
                      setIsAddModalOpen(true)
                    }}
                    className="btn-secondary btn-sm !rounded-full"
                  >
                    <Plus size={14} />
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white/90 p-2 shadow-xs sm:p-3.5">
            {rankedMembers.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-xl border border-neutral-300 bg-neutral-50 text-ink">
                  <ShieldCheck size={22} />
                </span>
                <p className="mt-4 text-sm font-bold text-ink">
                  No guild members yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted">
                  {isAdmin
                    ? 'Add your first member by selecting from the registered players list.'
                    : 'The official roster is being updated. Please check back soon.'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewRanking('1')
                      setIsAddModalOpen(true)
                    }}
                    className="btn-primary btn-sm mt-5 !rounded-lg"
                  >
                    <Plus size={14} />
                    Add first member
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5 lg:space-y-3">
                {rankedMembers.map((m, index) => {
                  const targetPosition = memberPositions.get(m.id) ?? (m.ranking ?? index + 1)
                  const assignedRank = targetPosition
                  const roleRank = getGuildRoleRank(m.guild_role)
                  const role =
                    normalizeGuildRole(m.guild_role)
                      .replace(/[^\p{L}\-\s]/gu, '')
                      .trim() || 'Member'
                  const cardStyle = getRosterCardStyle(roleRank, assignedRank)

                  return (
                    <div
                      key={m.id || index}
                      className={`relative flex flex-row items-center justify-between gap-2 overflow-hidden rounded-xl border px-2 py-1.5 transition-all sm:px-3.5 sm:py-2 lg:gap-4 lg:px-6 lg:py-4 ${cardStyle.card}`}
                    >
                      {(assignedRank >= 1 && assignedRank <= 3) && (
                        <Crown
                          size={44}
                          className="pointer-events-none absolute left-[52%] top-1/2 hidden -translate-y-1/2 text-amber-300/15 sm:block lg:scale-125"
                        />
                      )}

                      <div className="relative z-10 flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3 lg:gap-5">
                        <div className="shrink-0 lg:scale-110 lg:px-1">
                          <GuildRankEmblem rank={assignedRank} />
                        </div>

                        <UserAvatar
                          src={m.profiles?.avatar_url}
                          name={m.player_name || m.profiles?.ign}
                          size="sm"
                          fallbackToneClass="!bg-[#cc182b] !text-white font-bold"
                          className="!h-7 !w-7 shrink-0 !rounded-lg !border-white/20 shadow-xs sm:!h-9 sm:!w-9 lg:!h-12 lg:!w-12"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 lg:gap-2.5">
                            <h3 className="min-w-0 truncate text-xs font-black italic leading-tight !text-white sm:text-[14px] lg:text-[22px]">
                              {m.player_name || m.profiles?.ign || 'ELITE PLAYER'}
                            </h3>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap sm:px-2.5 sm:py-[3px] sm:text-[10px] lg:px-3.5 lg:py-1 lg:text-xs ${cardStyle.roleBadge}`}
                            >
                              {role}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10px] leading-tight text-neutral-300 sm:text-[11px] lg:mt-1 lg:text-sm">
                            <span className="hidden sm:inline">ID {m.profiles?.player_id || 'N/A'} · </span>
                            UID {m.profiles?.free_fire_uid || m.free_fire_uid || 'N/A'}
                            <span className="hidden sm:inline"> · Level {m.profiles?.level || 1}</span>
                          </p>
                        </div>
                      </div>

                      <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-3 lg:gap-5">
                        <div className="flex flex-col items-end sm:flex-row sm:items-center sm:gap-3.5 lg:gap-6">
                          <div className="order-2 border-white/15 text-right sm:order-1 sm:border-l sm:pl-3.5 lg:pl-5">
                            <p className="flex items-center justify-end gap-1 text-[11px] font-extrabold leading-tight text-white tabular-nums sm:text-xs lg:gap-1.5 lg:text-lg">
                              <Crosshair size={11} className="text-[#ff4d5a] lg:h-4 lg:w-4" />
                              {(m.kills || 0).toLocaleString()}
                            </p>
                            <p className="hidden text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-400 sm:block lg:text-[11px]">
                              Kills
                            </p>
                          </div>

                          <div className="order-1 border-white/15 text-right sm:order-2 sm:min-w-[4.5rem] sm:border-l sm:pl-3.5 lg:min-w-[6.5rem] lg:pl-5">
                            <p className="flex items-center justify-end gap-1 text-xs font-extrabold leading-tight text-white tabular-nums sm:text-xs lg:gap-1.5 lg:text-lg">
                              <span className="hidden h-4 w-4 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-400 text-amber-950 sm:inline-flex lg:h-5 lg:w-5">
                                <Star size={9} className="fill-current" />
                              </span>
                              {(m.glory_contributed ?? 0).toLocaleString()}
                              <span className="ml-0.5 text-[9px] font-semibold text-neutral-300 sm:hidden">GP</span>
                            </p>
                            <p className="hidden text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-400 sm:block lg:text-[11px]">
                              Glory
                            </p>
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1 border-l border-white/15 pl-1.5 sm:gap-1.5 sm:pl-3 lg:gap-2 lg:pl-5">
                            <button
                              type="button"
                              onClick={() => setEditingMember(m)}
                              className="grid h-7 w-7 place-items-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:border-white/40 hover:bg-white/20 sm:h-8 sm:w-8 lg:h-10 lg:w-10"
                              title="Edit ranking, kills and role"
                              aria-label={`Edit ${m.player_name || m.profiles?.ign}`}
                            >
                              <Edit2 size={13} className="lg:h-4 lg:w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGuildPlayer(m.id, m.user_id)}
                              className="grid h-7 w-7 place-items-center rounded-lg border border-red-400/30 bg-red-500/15 text-red-300 transition-colors hover:border-brand-red hover:bg-brand-red hover:text-white sm:h-8 sm:w-8 lg:h-10 lg:w-10"
                              title="Remove member from guild"
                              aria-label={`Remove ${m.player_name || m.profiles?.ign}`}
                            >
                              <Trash2 size={13} className="lg:h-4 lg:w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
          </>
        )}
      </div>

      {/* Admin: Add Guild Member Modal */}
      {isAddModalOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Add guild member">
          <div className="modal-panel relative max-w-lg space-y-4 p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="border-b border-rule pb-3 pr-10">
              <h3 className="flex items-center gap-2 text-lg font-bold text-ink">
                <Plus size={18} className="shrink-0 text-brand-red" />
                Add player to {guildInfo?.guild?.name || 'Guild'}
              </h3>
              <p className="mt-1 text-xs text-muted">
                Adding player specifically to <strong className="text-ink">{guildInfo?.guild?.name || 'this guild'}</strong>. Unregistered UIDs will be registered automatically.
              </p>
            </div>

            <form onSubmit={handleAddGuildPlayer} className="space-y-4">
              {/* Registered Player Selection (Optional) + UID & Player Name */}
              <div className="space-y-3 border border-rule bg-surface p-3.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-[0.08em] text-ink">
                    1. Select registered player (optional)
                  </label>
                  <span className="text-xs font-semibold text-muted">
                    {registeredPlayers.length} Registered
                  </span>
                </div>

                <input
                  type="text"
                  placeholder="Search by IGN, Player ID or Free Fire UID..."
                  value={playerSearchQuery}
                  onChange={(e) => setPlayerSearchQuery(e.target.value)}
                  className="field"
                />

                <select
                  value={selectedPlayerId}
                  onChange={(e) => handleSelectRegisteredPlayer(e.target.value)}
                  className="field"
                >
                  <option value="">-- Choose Registered Player (Optional) --</option>
                  {filteredPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.ign || p.username} ({p.player_id || 'ID N/A'} • UID: {p.free_fire_uid || 'N/A'})
                    </option>
                  ))}
                </select>

                {/* Direct UID & Name of the Player Inputs */}
                <div className="grid grid-cols-1 gap-3 border-t border-rule pt-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                      Free Fire UID {!selectedPlayerId ? '*' : ''}
                    </label>
                    <input
                      type="text"
                      required={!selectedPlayerId}
                      placeholder="e.g. 1928374650"
                      value={newUid}
                      onChange={(e) => handleGuildUidChange(e.target.value)}
                      className="field font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                      Name of the player *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter player name..."
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      className="field"
                    />
                  </div>
                </div>

                {/* Preview Selected Player or Auto-Register Notice */}
                {(() => {
                  const sel = selectedPlayerId
                    ? registeredPlayers.find((p) => p.id === selectedPlayerId)
                    : newUid.trim()
                    ? registeredPlayers.find((p) => p.free_fire_uid?.trim() === newUid.trim())
                    : null

                  if (sel) {
                    return (
                      <div className="mt-2 flex items-center gap-3 border-t border-rule pt-2.5">
                        <UserAvatar src={sel.avatar_url} name={newPlayerName || sel.ign || sel.username} size="sm" />
                        <div>
                          <p className="text-xs font-bold text-ink">✓ Registered Player: {sel.ign || sel.username}</p>
                          <p className="text-xs text-muted">
                            ID: {sel.player_id || 'N/A'} • UID: {sel.free_fire_uid || newUid || 'N/A'} • Level {sel.level || 1}
                          </p>
                        </div>
                      </div>
                    )
                  }

                  if (newUid.trim()) {
                    return (
                      <div className="mt-2 border-t border-rule pt-2.5">
                        <p className="text-xs font-semibold text-cobalt">
                          New UID ({newUid.trim()}) — will be automatically registered to the application and shown as &ldquo;{newPlayerName.trim() || 'Player'}&rdquo;.
                        </p>
                      </div>
                    )
                  }

                  return null
                })()}
              </div>

              {/* Ranking & Glory Points */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                    2. Assign ranking *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 1"
                    value={newRanking}
                    onChange={(e) => setNewRanking(e.target.value)}
                    className="field font-bold text-brand-red"
                  />
                  <span className="mt-1 block text-[11px] text-muted">Roster position (#1, #2...)</span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                    3. Glory points *
                  </label>
                  <input
                    type="number"
                    required
                    value={newGlory}
                    onChange={(e) => setNewGlory(e.target.value)}
                    className="field"
                  />
                  <span className="mt-1 block text-[11px] text-muted">Initial GP contribution</span>
                </div>
              </div>

              {/* Guild Role */}
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  4. Guild role
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="field"
                >
                  {GUILD_ROLES.map((r) => (
                    <option key={r.rank} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full"
              >
                {submitting ? 'Adding member...' : 'Add player to guild'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Admin: Edit Guild Member Modal */}
      {editingMember && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit guild member">
          <div className="modal-panel relative max-w-md space-y-4 p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 border-b border-rule pb-3 pr-10">
              <UserAvatar
                src={editingMember.profiles?.avatar_url}
                name={editingMember.player_name || editingMember.profiles?.ign}
                size="sm"
              />
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-ink">Edit guild player</h3>
                <p className="truncate text-xs font-semibold text-ink">
                  {editingMember.player_name || editingMember.profiles?.ign || 'ELITE PLAYER'}
                </p>
                <p className="truncate text-xs text-muted">
                  ID {editingMember.profiles?.player_id || 'N/A'} · UID{' '}
                  {editingMember.profiles?.free_fire_uid || editingMember.free_fire_uid || 'N/A'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveEditedMember} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  Name of the player *
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.player_name ?? editingMember.profiles?.ign ?? ''}
                  onChange={(e) =>
                    setEditingMember({ ...editingMember, player_name: e.target.value })
                  }
                  className="field"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                    Assign ranking *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editingMember.ranking ?? 1}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, ranking: parseInt(e.target.value) || 1 })
                    }
                    className="field font-bold text-brand-red"
                  />
                  <span className="mt-1 block text-[11px] text-muted">Roster position</span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                    Player kills *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingMember.kills ?? 0}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, kills: parseInt(e.target.value) || 0 })
                    }
                    className="field font-bold text-ink"
                  />
                  <span className="mt-1 block text-[11px] text-muted">Total kills display</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                    Glory points
                  </label>
                  <input
                    type="number"
                    required
                    value={editingMember.glory_contributed ?? 1000}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        glory_contributed: parseInt(e.target.value) || 0,
                      })
                    }
                    className="field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                    Guild role
                  </label>
                  <select
                    value={normalizeGuildRole(editingMember.guild_role)}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, guild_role: e.target.value })
                    }
                    className="field"
                  >
                    {GUILD_ROLES.map((r) => (
                      <option key={r.rank} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full"
              >
                {submitting ? 'Saving changes...' : 'Save player details'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Admin: Create Guild Modal */}
      {isCreateGuildModalOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Create new guild">
          <div className="modal-panel relative max-w-md space-y-4 p-5 sm:p-6 text-ink">
            <button
              type="button"
              onClick={() => setIsCreateGuildModalOpen(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>

            <div className="border-b border-rule pb-3 pr-10">
              <h3 className="flex items-center gap-2 text-lg font-bold uppercase text-ink">
                <ShieldCheck size={18} className="shrink-0 text-brand-red" />
                Create new guild
              </h3>
              <p className="mt-1 text-xs text-muted">
                Create a new official Free Fire competitive squad. You can then add members specifically to this guild.
              </p>
            </div>

            <form onSubmit={handleCreateGuild} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  Guild name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ELITE TITANS"
                  value={createGuildName}
                  onChange={(e) => setCreateGuildName(e.target.value)}
                  className="field font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  Initial glory points
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={createGuildGlory}
                  onChange={(e) => setCreateGuildGlory(e.target.value)}
                  className="field font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Official tournament secondary roster..."
                  value={createGuildDesc}
                  onChange={(e) => setCreateGuildDesc(e.target.value)}
                  className="field min-h-[72px] py-2.5 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-rule pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateGuildModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingGuild}
                  className="btn-primary"
                >
                  <Plus size={16} />
                  {creatingGuild ? 'Creating...' : 'Create Guild'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </SitePage>
  )
}
