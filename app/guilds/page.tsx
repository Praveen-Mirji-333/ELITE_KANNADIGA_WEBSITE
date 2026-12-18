'use client'

import { useState, useEffect, useRef } from 'react'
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
  Swords,
  Search,
  CheckCircle2,
  AlertCircle,
  Crown,
  Trophy,
  Flame,
  Crosshair,
  Star,
  Volume2,
  VolumeX,
  Video,
  Dices,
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
  fetchGuildChallenges,
  submitGuildChallenge,
  resolveGuildChallenge,
  deleteGuildChallenge,
  fetchGuildTests,
  GUILD_ROLES,
  normalizeGuildRole,
} from '../../lib/supabase'
import { UserAvatar } from '../../components/ui/UserAvatar'
import { GuildTestSection } from '../../components/guilds/GuildTestSection'
import { Profile, Guild, GuildMember, GuildChallenge, GuildChallengeStatus } from '../../lib/types'
import {
  GUILD_RANK_TIERS,
  getGuildRoleRank,
  getGuildTierTheme,
  getMemberPositionMap,
  canMemberChallengeTarget,
} from '../../lib/guild-challenges'

function GuildRankEmblem({ rank }: { rank: number }) {
  if (rank >= 1 && rank <= 3) {
    const palette =
      rank === 1
        ? { stroke: '#d97706', fill: '#f59e0b', text: '#92400e' }
        : rank === 2
          ? { stroke: '#64748b', fill: '#94a3b8', text: '#334155' }
          : { stroke: '#c2410c', fill: '#ea580c', text: '#9a3412' }

    return (
      <div
        className="relative flex h-7 w-9 shrink-0 items-center justify-center sm:h-8 sm:w-10"
        title={`Rank #${rank}`}
      >
        <svg
          viewBox="0 0 44 36"
          className="h-full w-full"
          aria-hidden="true"
        >
          {rank === 1 && (
            <path
              d="M16 7 L19 3 L22 6.5 L25 3 L28 7 L27 9.5 H17 Z"
              fill={palette.fill}
            />
          )}
          {/* Left laurel */}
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
          {/* Right laurel */}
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
          className="absolute inset-0 flex items-center justify-center pt-1 font-sans text-xs font-black tracking-tight sm:text-sm"
          style={{ color: palette.text }}
        >
          #{rank}
        </span>
      </div>
    )
  }

  return (
    <span className="inline-flex h-6 min-w-[2.15rem] shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 px-1.5 font-sans text-[11px] font-extrabold tracking-tight text-ink sm:h-7 sm:min-w-[2.5rem] sm:text-xs">
      #{rank}
    </span>
  )
}

function getRosterCardStyle(roleRank: number, assignedRank: number) {
  if (assignedRank === 1 || roleRank === 1) {
    return {
      card: 'border-amber-400/90 bg-gradient-to-r from-[#fff8dc] via-[#fffdf2] to-[#fff5cc] shadow-[0_2px_10px_rgba(245,158,11,0.12)]',
      roleBadge: 'border-transparent bg-[#e11d48] text-white',
    }
  }
  if (assignedRank === 2 || roleRank === 2) {
    return {
      card: 'border-slate-300 bg-gradient-to-r from-[#f1f5f9] via-[#f8fafc] to-[#eef2f6] shadow-[0_2px_8px_rgba(100,116,139,0.09)]',
      roleBadge: 'border-transparent bg-[#2563eb] text-white',
    }
  }
  if (assignedRank === 3 || roleRank === 3) {
    return {
      card: 'border-orange-300 bg-gradient-to-r from-[#fff3eb] via-[#fff9f5] to-[#ffede0] shadow-[0_2px_8px_rgba(234,88,12,0.09)]',
      roleBadge: 'border-transparent bg-[#7c3aed] text-white',
    }
  }
  if (roleRank === 4) {
    return {
      card: 'border-neutral-200 bg-white hover:border-neutral-300 shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
      roleBadge: 'border-neutral-400/70 bg-neutral-100 text-neutral-900',
    }
  }
  if (roleRank === 5 || roleRank === 6) {
    return {
      card: 'border-neutral-200 bg-white hover:border-neutral-300 shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
      roleBadge: 'border-neutral-300 bg-neutral-50 text-neutral-800',
    }
  }
  if (roleRank === 7) {
    return {
      card: 'border-neutral-200 bg-white hover:border-neutral-300 shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
      roleBadge: 'border-neutral-300 bg-white text-neutral-700',
    }
  }
  return {
    card: 'border-neutral-200 bg-white hover:border-neutral-300 shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
    roleBadge: 'border-neutral-200 bg-neutral-50 text-neutral-600',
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
  const [challenges, setChallenges] = useState<GuildChallenge[]>([])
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

  // Guild Challenge Modal & Action State
  const [challengeTarget, setChallengeTarget] = useState<GuildMember | null>(null)
  const [challengeNote, setChallengeNote] = useState('')
  const [submittingChallenge, setSubmittingChallenge] = useState(false)
  const [resolvingChallengeId, setResolvingChallengeId] = useState<string | null>(null)

  // Leader Video Ref (continuous loop + audio on by default + mute icon toggle)
  const leaderVideoRef = useRef<HTMLVideoElement | null>(null)
  const userMutedRef = useRef(false)
  const [isLeaderVideoMuted, setIsLeaderVideoMuted] = useState(false)

  useEffect(() => {
    const vid = leaderVideoRef.current
    const videoUrl = guildInfo?.guild?.leader_video_url
    if (!vid || !videoUrl) return

    userMutedRef.current = false
    let cleanupUnlock: (() => void) | null = null

    const tryPlayWithSound = async () => {
      try {
        vid.volume = 1
        vid.muted = false
        setIsLeaderVideoMuted(false)
        await vid.play()
      } catch {
        // If browser blocks unmuted autoplay before any gesture, start looping muted
        // and immediately unmute on the user's first tap, click, or key press (unless user muted explicitly).
        vid.muted = true
        setIsLeaderVideoMuted(true)
        vid.play().catch(() => {})

        const unlockAudio = () => {
          const current = leaderVideoRef.current
          if (!current || userMutedRef.current) return
          current.muted = false
          current.volume = 1
          current.play().catch(() => {})
          setIsLeaderVideoMuted(false)
          window.removeEventListener('pointerdown', unlockAudio)
          window.removeEventListener('touchstart', unlockAudio)
          window.removeEventListener('keydown', unlockAudio)
        }

        window.addEventListener('pointerdown', unlockAudio, { once: true })
        window.addEventListener('touchstart', unlockAudio, { once: true })
        window.addEventListener('keydown', unlockAudio, { once: true })
        cleanupUnlock = () => {
          window.removeEventListener('pointerdown', unlockAudio)
          window.removeEventListener('touchstart', unlockAudio)
          window.removeEventListener('keydown', unlockAudio)
        }
      }
    }

    tryPlayWithSound()

    return () => {
      if (cleanupUnlock) cleanupUnlock()
    }
  }, [guildInfo?.guild?.leader_video_url, loading])

  useEffect(() => {
    const vid = leaderVideoRef.current
    if (!vid) return
    vid.muted = isLeaderVideoMuted
    if (!isLeaderVideoMuted) {
      vid.volume = 1
    }
  }, [isLeaderVideoMuted])

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type })
    setTimeout(() => setNotification(null), 4000)
  }

  const handleSelectGuild = async (targetId: string) => {
    if (!targetId || targetId === selectedGuildId) return
    setSelectedGuildId(targetId)
    setLoadingGuild(true)
    try {
      const [guildData, challengeList] = await Promise.all([
        fetchGuildWithMembers(targetId),
        fetchGuildChallenges(targetId),
      ])
      setGuildInfo(guildData)
      setChallenges(challengeList || [])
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

      const [guildData, challengeList] = await Promise.all([
        fetchGuildWithMembers(activeGId),
        fetchGuildChallenges(activeGId),
      ])
      setGuildInfo(guildData)
      setChallenges(challengeList || [])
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

  // Guild Rank Challenge Handlers
  const handleSubmitChallenge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!challengeTarget || !myGuildMember || !guildInfo?.guild?.id) return

    setSubmittingChallenge(true)
    const res = await submitGuildChallenge({
      guildId: guildInfo.guild.id,
      challengerMemberId: myGuildMember.id,
      defenderMemberId: challengeTarget.id,
      note: challengeNote,
    })
    setSubmittingChallenge(false)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        `Rank challenge sent to ${challengeTarget.player_name || challengeTarget.profiles?.ign || 'defender'}!`
      )
      setChallengeTarget(null)
      setChallengeNote('')
      load()
    } else {
      showNotification(res.error || 'Failed to submit rank challenge', 'error')
    }
  }

  const handleResolveChallenge = async (challengeId: string, nextStatus: GuildChallengeStatus) => {
    if (
      (nextStatus === 'challenger_won' || nextStatus === 'defender_won') &&
      !confirm(
        nextStatus === 'challenger_won'
          ? 'Confirm challenger won this duel? Both players’ positions, rankings, and roles will be swapped automatically.'
          : 'Confirm defender won this duel? Both players’ positions, rankings, and roles will be updated automatically.'
      )
    ) {
      return
    }
    setResolvingChallengeId(challengeId)
    const res = await resolveGuildChallenge(challengeId, nextStatus, {
      swapRanksOnWin: true,
    })
    setResolvingChallengeId(null)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        nextStatus === 'challenger_won'
          ? 'Challenger won — positions, rankings & roles swapped!'
          : nextStatus === 'defender_won'
            ? 'Defender won — positions, rankings & roles updated!'
            : `Challenge marked as ${nextStatus.replace('_', ' ')}.`
      )
      load()
    } else {
      showNotification(res.error || 'Failed to update challenge', 'error')
    }
  }

  const handleDeleteChallenge = async (challengeId: string) => {
    if (!confirm('Remove this rank challenge record?')) return
    setResolvingChallengeId(challengeId)
    const res = await deleteGuildChallenge(challengeId)
    setResolvingChallengeId(null)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification('Challenge record removed.')
      load()
    } else {
      showNotification(res.error || 'Failed to remove challenge', 'error')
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

  const rosterLeader = rankedMembers.find((m) => getGuildRoleRank(m.guild_role) === 1) || null

  const myGuildMember = currentUserProfile
    ? rankedMembers.find(
        (m) =>
          (m.user_id && m.user_id === currentUserProfile.id) ||
          (currentUserProfile.free_fire_uid &&
            (m.free_fire_uid === currentUserProfile.free_fire_uid ||
              m.profiles?.free_fire_uid === currentUserProfile.free_fire_uid))
      ) || null
    : null

  const challengeEligibleRoster = rankedMembers

  const memberPositions = getMemberPositionMap(rankedMembers)

  const myPosition = myGuildMember ? (memberPositions.get(myGuildMember.id) ?? null) : null

  const rosterLeaderCheck =
    myGuildMember && rosterLeader
      ? canMemberChallengeTarget({
          challenger: myGuildMember,
          target: rosterLeader,
          allMembers: challengeEligibleRoster,
          existingChallenges: challenges,
        })
      : null

  const isCurrentUserDefender = (c: GuildChallenge) => {
    if (!currentUserProfile) return false
    return Boolean(myGuildMember && c.defender_member_id === myGuildMember.id)
  }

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

        <div className="hidden sm:block">
          <PageHeader
          kicker="Official competitive squads"
          accent="red"
          title={
            <>
              Competitive <span className="text-brand-red">guilds</span>
            </>
          }
          meta={
            <>
              <span className="badge badge-ink">{allGuilds.length} squads registered</span>
              <span className="badge">{guildInfo?.guild?.name || 'Official Guild'}</span>
              <span className="badge">{guildInfo?.members?.length || 0} members active</span>
            </>
          }
          actions={
            isAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateGuildModalOpen(true)}
                  className="btn-primary"
                >
                  <Plus size={16} />
                  Create new guild
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewRanking(String((guildInfo?.members?.length || 0) + 1))
                    setIsAddModalOpen(true)
                  }}
                  className="btn-secondary"
                >
                  <Plus size={16} />
                  Add member
                </button>
              </div>
            ) : undefined
          }
          />
        </div>

        {/* Guild Section Tab Switcher: Official Roster vs Guild Test Registration */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-ink bg-[#FAF6F2] p-2 sm:mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGuildPageTab('ROSTER')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
                guildPageTab === 'ROSTER'
                  ? 'bg-ink text-paper'
                  : 'bg-paper text-ink hover:bg-[#FDF5F5]'
              }`}
            >
              <Shield size={14} />
              <span>Guild Roster</span>
            </button>
            <button
              type="button"
              onClick={() => setGuildPageTab('TEST')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
                guildPageTab === 'TEST'
                  ? 'bg-brand-red text-paper'
                  : 'bg-paper text-ink hover:bg-[#FDF5F5]'
              }`}
            >
              <Dices size={14} />
              <span>Guild Test Registration</span>
              {hasOpenGuildTest && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] ${
                    guildPageTab === 'TEST'
                      ? 'bg-ink text-paper'
                      : 'bg-brand-red text-paper'
                  }`}
                >
                  Open
                </span>
              )}
            </button>
          </div>

          {guildPageTab === 'ROSTER' && hasOpenGuildTest && (
            <button
              type="button"
              onClick={() => setGuildPageTab('TEST')}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.06em] text-brand-red hover:underline"
            >
              <span className="h-2 w-2 animate-pulse bg-brand-red" aria-hidden="true" />
              Guild test registration is open — Register now →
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

        {/* Guild leader & Full-Size 9:16 Video Showcase (Organized on Phone & PC) */}
        <div className="hero-frame mb-6 overflow-hidden bg-paper sm:mb-8">
          <div className="flex flex-col md:flex-row md:items-stretch md:justify-between">
            {/* Leader Identity & Squad Stats */}
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 p-4 sm:p-6 lg:p-8">
              <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-ink bg-surface sm:h-20 sm:w-20">
                  {rosterLeader?.profiles?.avatar_url ? (
                    <img
                      src={rosterLeader.profiles.avatar_url}
                      alt={rosterLeader.player_name || rosterLeader.profiles?.ign || 'Guild Leader'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Crown size={24} className="text-brand-red" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="badge badge-brand">
                      <Crown size={11} />
                      {rosterLeader ? `${guildInfo?.guild?.name || 'Guild'} Leader` : (guildInfo?.guild?.name || 'Guild')}
                    </span>
                    <span className="badge badge-ink">
                      {rosterLeader ? 'Tier 1 Leader' : 'Clean Roster'}
                    </span>
                  </div>

                  <p className="mt-1.5 truncate font-sans text-base font-extrabold tracking-tight text-ink sm:text-lg">
                    {rosterLeader
                      ? rosterLeader.player_name || rosterLeader.profiles?.ign || 'Guild Leader'
                      : (guildInfo?.guild?.name || 'Official Guild')}
                  </p>

                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted sm:text-xs">
                    {rosterLeader ? (
                      <>
                        {(rosterLeader.free_fire_uid || rosterLeader.profiles?.free_fire_uid) && (
                          <>
                            <span className="font-mono font-semibold text-cobalt">
                              UID {rosterLeader.free_fire_uid || rosterLeader.profiles?.free_fire_uid}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>Official guild leader of {guildInfo?.guild?.name || 'Guild'}</span>
                        {rosterLeader.profiles?.level && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Level {rosterLeader.profiles.level}</span>
                          </>
                        )}
                      </>
                    ) : (
                      <span>No guild leader assigned yet for {guildInfo?.guild?.name || 'this guild'}</span>
                    )}
                  </p>

                  {rosterLeader && myGuildMember && myPosition === 2 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {challenges.some(
                        (c) =>
                          c.status === 'pending' &&
                          c.challenger_member_id === myGuildMember.id &&
                          c.defender_member_id === rosterLeader.id
                      ) ? (
                        <span className="badge badge-brand">
                          <Swords size={12} />
                          Challenge pending
                        </span>
                      ) : rosterLeaderCheck?.allowed ? (
                        <button
                          type="button"
                          onClick={() => {
                            setChallengeNote('')
                            setChallengeTarget(rosterLeader)
                          }}
                          className="btn-primary btn-sm"
                        >
                          <Swords size={13} />
                          Challenge Leader
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#e3e7ef] bg-[#f8f9fc] p-3.5 sm:max-w-md sm:gap-4 sm:p-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                    Total squad kills
                  </p>
                  <p className="mt-0.5 font-sans text-lg font-extrabold tracking-tight text-ink tabular-nums sm:text-2xl">
                    {guildInfo?.members
                      ? guildInfo.members
                          .reduce((acc, m) => acc + (m.kills || 0), 0)
                          .toLocaleString()
                      : '0'}
                  </p>
                </div>
                <div className="border-l border-[#d8dee9] pl-3 sm:pl-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                    Guild glory
                  </p>
                  <p className="mt-0.5 font-sans text-lg font-extrabold tracking-tight text-ink tabular-nums sm:text-2xl">
                    {guildInfo?.guild?.glory_points?.toLocaleString() || '0'}
                    <span className="ml-1 text-xs font-semibold text-muted">GP</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Full-Size 9:16 Leader Spotlight Video (No inner frame/controls, loop + audio + watermark name tag) */}
            <div
              className="relative w-full shrink-0 overflow-hidden bg-black md:w-[300px] lg:w-[340px]"
              style={{ aspectRatio: '9 / 16' }}
            >
              {guildInfo?.guild?.leader_video_url ? (
                <>
                  <video
                    ref={leaderVideoRef}
                    key={guildInfo.guild.leader_video_url}
                    src={guildInfo.guild.leader_video_url}
                    autoPlay
                    loop
                    muted={isLeaderVideoMuted}
                    playsInline
                    controls={false}
                    disablePictureInPicture
                    disableRemotePlayback
                    controlsList="nodownload nofullscreen noremoteplayback"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 select-none">
                    <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-xs font-extrabold tracking-wide text-white/90 backdrop-blur-xs sm:text-sm">
                      <Crown size={12} className="shrink-0 text-[#ff4d5a]" />
                      <span className="truncate">
                        {rosterLeader
                          ? rosterLeader.player_name || rosterLeader.profiles?.ign || 'Guild Leader'
                          : (guildInfo?.guild?.name || 'Guild Leader')}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const vid = leaderVideoRef.current
                        const nextMuted = !isLeaderVideoMuted
                        userMutedRef.current = nextMuted
                        if (vid) {
                          vid.muted = nextMuted
                          if (!nextMuted) {
                            vid.volume = 1
                            vid.play().catch(() => {})
                          }
                        }
                        setIsLeaderVideoMuted(nextMuted)
                      }}
                      className="pointer-events-auto grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/80"
                      aria-label={isLeaderVideoMuted ? 'Unmute leader video' : 'Mute leader video'}
                    >
                      {isLeaderVideoMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#171d29] to-[#0b0f17] px-4 text-center">
                  <div className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-white/5 text-brand-red">
                    <Video size={20} />
                  </div>
                  <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-white/90">
                    Leader Spotlight
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/55">
                    9:16 leader video will play here once uploaded
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Player Roster Section */}
        <div>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2 sm:mb-5">
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                <span className="inline-block h-1.5 w-1.5 bg-brand-red" />
                Official roster
              </p>
              <h2 className="font-sans text-xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Competitive <span className="text-brand-red">Rankings</span>
              </h2>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="h-[3px] w-12 rounded-full bg-brand-red sm:w-16" />
                <span className="h-[3px] w-3 rounded-full bg-brand-red/35" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink shadow-xs sm:px-3 sm:text-[11px]">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]" />
                {rankedMembers.length} active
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

          <div className="rounded-2xl border border-red-400/55 bg-white/95 p-1.5 shadow-[0_6px_28px_rgba(237,28,36,0.06)] sm:p-3.5">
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
              <div className="space-y-1.5">
                {rankedMembers.map((m, index) => {
                  const targetPosition = memberPositions.get(m.id) ?? (m.ranking ?? index + 1)
                  const assignedRank = targetPosition
                  const roleRank = getGuildRoleRank(m.guild_role)
                  const role =
                    normalizeGuildRole(m.guild_role)
                      .replace(/[^\p{L}\-\s]/gu, '')
                      .trim() || 'Member'
                  const cardStyle = getRosterCardStyle(roleRank, assignedRank)

                  const isTargetNextPosition =
                    Boolean(myGuildMember && myPosition && myPosition > 1) &&
                    targetPosition === (myPosition ?? 0) - 1

                  const hasPendingVsTarget = Boolean(
                    myGuildMember &&
                      challenges.some(
                        (c) =>
                          (c.status === 'pending' || c.status === 'accepted') &&
                          c.challenger_member_id === myGuildMember.id &&
                          c.defender_member_id === m.id
                      )
                  )

                  const targetEligibility =
                    myGuildMember && isTargetNextPosition
                      ? canMemberChallengeTarget({
                          challenger: myGuildMember,
                          target: m,
                          allMembers: challengeEligibleRoster,
                          existingChallenges: challenges,
                        })
                      : null

                  const blockedTag =
                    targetEligibility && !targetEligibility.allowed ? 'Unavailable' : null

                  return (
                    <div
                      key={m.id || index}
                      className={`relative flex flex-row items-center justify-between gap-2 overflow-hidden rounded-xl border px-2 py-1.5 transition-all sm:px-3.5 sm:py-2 ${cardStyle.card}`}
                    >
                      {assignedRank === 1 && (
                        <Crown
                          size={44}
                          className="pointer-events-none absolute left-[52%] top-1/2 hidden -translate-y-1/2 text-amber-400/20 sm:block"
                        />
                      )}

                      <div className="relative z-10 flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
                        <GuildRankEmblem rank={assignedRank} />

                        <UserAvatar
                          src={m.profiles?.avatar_url}
                          name={m.player_name || m.profiles?.ign}
                          size="sm"
                          fallbackToneClass="!bg-[#cc182b] !text-white font-bold"
                          className="!h-7 !w-7 shrink-0 !rounded-lg !border-neutral-200 shadow-xs sm:!h-9 sm:!w-9"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5">
                            <h3 className="min-w-0 truncate text-xs font-extrabold leading-tight text-ink sm:text-[13px]">
                              {m.player_name || m.profiles?.ign || 'ELITE PLAYER'}
                            </h3>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.05em] leading-none whitespace-nowrap sm:px-2.5 sm:py-[3px] sm:text-[10px] ${cardStyle.roleBadge}`}
                            >
                              {role}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10px] leading-tight text-neutral-500 sm:text-[11px]">
                            <span className="hidden sm:inline">ID {m.profiles?.player_id || 'N/A'} · </span>
                            UID {m.profiles?.free_fire_uid || m.free_fire_uid || 'N/A'}
                            <span className="hidden sm:inline"> · Level {m.profiles?.level || 1}</span>
                          </p>
                        </div>
                      </div>

                      <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-3">
                        <div className="flex flex-col items-end sm:flex-row sm:items-center sm:gap-3.5">
                          <div className="order-2 border-neutral-200 text-right sm:order-1 sm:border-l sm:pl-3.5">
                            <p className="flex items-center justify-end gap-1 text-[11px] font-extrabold leading-tight text-ink tabular-nums sm:text-xs">
                              <Crosshair size={11} className="text-[#e11d48]" />
                              {(m.kills || 0).toLocaleString()}
                            </p>
                            <p className="hidden text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500 sm:block">
                              Kills
                            </p>
                          </div>

                          <div className="order-1 border-neutral-200 text-right sm:order-2 sm:min-w-[4.5rem] sm:border-l sm:pl-3.5">
                            <p className="flex items-center justify-end gap-1 text-xs font-extrabold leading-tight text-ink tabular-nums sm:text-xs">
                              <span className="hidden h-4 w-4 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-100 text-amber-600 sm:inline-flex">
                                <Star size={9} className="fill-current" />
                              </span>
                              {(m.glory_contributed ?? 0).toLocaleString()}
                              <span className="ml-0.5 text-[9px] font-semibold text-neutral-500 sm:hidden">GP</span>
                            </p>
                            <p className="hidden text-[9px] font-bold uppercase tracking-[0.08em] text-neutral-500 sm:block">
                              Glory
                            </p>
                          </div>
                        </div>

                        {isTargetNextPosition && (
                          <div className="flex items-center sm:border-l sm:border-neutral-200 sm:pl-2.5">
                            {hasPendingVsTarget ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-brand-red/30 bg-red-50 px-2 py-1 text-[10px] font-bold uppercase text-brand-red">
                                <Swords size={10} />
                                <span className="hidden sm:inline">Pending</span>
                              </span>
                            ) : targetEligibility?.allowed ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setChallengeNote('')
                                  setChallengeTarget(m)
                                }}
                                className="btn-primary btn-sm !min-h-7 !rounded-lg !px-2 text-[10px] uppercase tracking-wider sm:!min-h-8 sm:!px-2.5"
                                title="Challenge"
                              >
                                <Swords size={11} />
                                <span className="hidden xs:inline">Challenge</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                title={targetEligibility?.reason}
                                className="inline-flex min-h-7 cursor-not-allowed items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400 opacity-75 sm:min-h-8 sm:px-2.5"
                              >
                                <Swords size={11} />
                                <span className="hidden sm:inline">{blockedTag}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {isAdmin && (
                          <div className="flex items-center gap-1 border-l border-neutral-200 pl-1.5 sm:gap-1.5 sm:pl-3">
                            <button
                              type="button"
                              onClick={() => setEditingMember(m)}
                              className="grid h-7 w-7 place-items-center rounded-lg border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-neutral-400 hover:bg-neutral-50 hover:text-ink sm:h-8 sm:w-8"
                              title="Edit ranking, kills and role"
                              aria-label={`Edit ${m.player_name || m.profiles?.ign}`}
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGuildPlayer(m.id, m.user_id)}
                              className="grid h-7 w-7 place-items-center rounded-lg border border-neutral-200 bg-white text-neutral-600 transition-colors hover:border-brand-red hover:bg-brand-red hover:text-white sm:h-8 sm:w-8"
                              title="Remove member from guild"
                              aria-label={`Remove ${m.player_name || m.profiles?.ign}`}
                            >
                              <Trash2 size={13} />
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

        {/* Active & Recent Rank Challenges Feed */}
        <div className="mt-8 sm:mt-10">
          <SectionHeader
            kicker="Rank duels"
            accent="red"
            title="Active & recent challenges"
            action={
              <span className="badge badge-ink">
                {challenges.filter((c) => c.status === 'pending' || c.status === 'accepted').length} active
              </span>
            }
          />

          <div className="divide-y divide-rule border border-ink bg-paper">
            {challenges.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <Swords size={26} className="text-muted" />
                <p className="mt-3 text-sm font-bold text-ink">
                  No rank challenges issued yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Every guild member can challenge the player 1 position above them (#2→#1, #21→#20, #48→#47) regardless of role or GP.
                </p>
              </div>
            ) : (
              challenges.map((c) => {
                const isBusy = resolvingChallengeId === c.id
                const canRespond = c.status === 'pending' && (isCurrentUserDefender(c) || isAdmin)
                const canFinalize =
                  isAdmin && (c.status === 'pending' || c.status === 'accepted')
                const cPos = memberPositions.get(c.challenger_member_id)
                const dPos = memberPositions.get(c.defender_member_id)
                const canSwitchOutcome =
                  isAdmin &&
                  (c.status === 'challenger_won' || c.status === 'defender_won') &&
                  typeof cPos === 'number' &&
                  typeof dPos === 'number' &&
                  Math.abs(cPos - dPos) === 1

                const statusLabel =
                  c.status === 'challenger_won'
                    ? 'Challenger Won'
                    : c.status === 'defender_won'
                      ? 'Defender Won'
                      : c.status === 'accepted'
                        ? 'Accepted'
                        : c.status === 'declined'
                          ? 'Declined'
                          : 'Pending'

                const statusClass =
                  c.status === 'pending' || c.status === 'accepted'
                    ? 'badge-brand'
                    : c.status === 'challenger_won'
                      ? 'badge-cobalt'
                      : 'badge-ink'

                return (
                  <div
                    key={c.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`badge ${statusClass}`}>{statusLabel}</span>
                        <span className="text-xs text-muted">
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </div>

                      <p className="mt-2 text-sm font-bold text-ink">
                        <span>{c.challenger_name}</span>{' '}
                        <span className="text-xs font-medium text-muted">
                          ({c.challenger_role} · {c.challenger_glory.toLocaleString()} GP)
                        </span>{' '}
                        <span className="text-brand-red">→</span>{' '}
                        <span>{c.defender_name}</span>{' '}
                        <span className="text-xs font-medium text-muted">
                          ({c.defender_role})
                        </span>
                      </p>

                      {c.note && (
                        <p className="mt-1 text-xs italic text-muted">
                          &ldquo;{c.note}&rdquo;
                        </p>
                      )}
                    </div>

                    {(canRespond || canFinalize || canSwitchOutcome || isAdmin) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {canRespond && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveChallenge(c.id, 'accepted')}
                              className="btn-primary btn-sm"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveChallenge(c.id, 'declined')}
                              className="btn-secondary btn-sm"
                            >
                              Decline
                            </button>
                          </>
                        )}

                        {canFinalize && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveChallenge(c.id, 'challenger_won')}
                              className="btn-cobalt btn-sm"
                            >
                              Challenger won · Swap ranks
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveChallenge(c.id, 'defender_won')}
                              className="btn-secondary btn-sm"
                            >
                              Defender won
                            </button>
                          </>
                        )}

                        {canSwitchOutcome && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleResolveChallenge(
                                c.id,
                                c.status === 'challenger_won' ? 'defender_won' : 'challenger_won'
                              )
                            }
                            className="btn-secondary btn-sm"
                          >
                            {c.status === 'challenger_won'
                              ? 'Switch → Defender won'
                              : 'Switch → Challenger won'}
                          </button>
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteChallenge(c.id)}
                            className="grid h-9 w-9 place-items-center border border-rule text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                            title="Delete challenge record"
                            aria-label="Delete challenge record"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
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

      {/* Guild Member: Confirm Rank Challenge Modal */}
      {challengeTarget && myGuildMember && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Issue guild rank challenge"
        >
          <div className="modal-panel relative max-w-md space-y-4 p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setChallengeTarget(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 border-b border-rule pb-3 pr-10">
              <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
                <Swords size={18} />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold text-ink">
                  Challenge {challengeTarget.player_name || challengeTarget.profiles?.ign || 'Player'}
                </h3>
                <p className="text-xs text-muted">
                  1-Position-Above Duel · #{myPosition ?? myGuildMember.ranking ?? '?'} (
                  {normalizeGuildRole(myGuildMember.guild_role)}) → #
                  {memberPositions.get(challengeTarget.id) ?? challengeTarget.ranking ?? '?'} (
                  {normalizeGuildRole(challengeTarget.guild_role)})
                </p>
              </div>
            </div>

            <div className="space-y-2 border border-rule bg-surface p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">Challenger (You)</span>
                <span className="font-bold text-ink">
                  {myGuildMember.player_name || myGuildMember.profiles?.ign} ·{' '}
                  {(myGuildMember.glory_contributed ?? 0).toLocaleString()} GP
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">Defender</span>
                <span className="font-bold text-ink">
                  {challengeTarget.player_name || challengeTarget.profiles?.ign} (
                  {normalizeGuildRole(challengeTarget.guild_role)})
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmitChallenge} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-ink">
                  Challenge note (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={challengeNote}
                  onChange={(e) => setChallengeNote(e.target.value)}
                  placeholder="e.g. 1v1 Custom Room · Best of 3 rounds tonight at 9 PM"
                  className="field min-h-[76px] py-2.5"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setChallengeTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingChallenge}
                  className="btn-primary"
                >
                  <Swords size={15} />
                  {submittingChallenge ? 'Sending...' : 'Send challenge'}
                </button>
              </div>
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
