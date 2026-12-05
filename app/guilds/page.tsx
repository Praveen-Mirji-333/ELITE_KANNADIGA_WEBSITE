'use client'

import { useState, useEffect } from 'react'
import { SitePage } from '../../components/layout/SitePage'
import { PageHeader } from '../../components/layout/PageHeader'
import { SectionHeader } from '../../components/layout/SectionHeader'
import { AntonBadge, CategoryMarker } from '../../components/ui/editorial'
import { Shield, Plus, Edit2, Trash2, X, ShieldCheck, Swords, Search, CheckCircle2, AlertCircle, Crown, Trophy, Flame } from 'lucide-react'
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
  GUILD_ROLES,
  normalizeGuildRole,
} from '../../lib/supabase'
import { UserAvatar } from '../../components/ui/UserAvatar'
import { Profile, Guild, GuildMember, GuildChallenge, GuildChallengeStatus } from '../../lib/types'
import {
  MIN_CHALLENGE_GLORY,
  GUILD_RANK_TIERS,
  getGuildRoleRank,
  getGuildTierTheme,
  getHighestGloryMember,
  canMemberChallengeTarget,
  getMemberChallengeSummary,
} from '../../lib/guild-challenges'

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
      const [isVisible, prof, guildsList, players] = await Promise.all([
        fetchSiteSetting('show_guild_section', 'true'),
        getUserProfile(),
        fetchAllGuilds(),
        fetchRegisteredPlayers(),
      ])
      setShowGuildSection(isVisible)
      setCurrentUserProfile(prof)
      setIsAdmin(prof?.role === 'admin')
      setAllGuilds(guildsList)
      setRegisteredPlayers(players || [])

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
      nextStatus === 'challenger_won' &&
      !confirm('Confirm challenger won this duel? This will swap the ranks of challenger and defender.')
    ) {
      return
    }
    setResolvingChallengeId(challengeId)
    const res = await resolveGuildChallenge(challengeId, nextStatus, {
      swapRanksOnWin: nextStatus === 'challenger_won',
    })
    setResolvingChallengeId(null)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        nextStatus === 'challenger_won'
          ? 'Challenge resolved — ranks swapped successfully!'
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

  const highestGloryMember = getHighestGloryMember(rankedMembers)

  const myChallengeSummary = myGuildMember
    ? getMemberChallengeSummary({
        member: myGuildMember,
        allMembers: challengeEligibleRoster,
        existingChallenges: challenges,
      })
    : null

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

      <div className="site-container pb-16 sm:pb-24">
        <PageHeader
          kicker="Official competitive squads"
          accent="red"
          title={
            <>
              Competitive <span className="text-brand-red">guilds</span>
            </>
          }
          description="Browse official Free Fire competitive squads, inspect roster positions, and challenge squad superiors."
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

        {/* Multi-Guild Directory & Selector */}
        <div className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2>
              <CategoryMarker accent="red">
                Select squad ({allGuilds.length})
              </CategoryMarker>
            </h2>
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

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {allGuilds.map((g) => {
              const isSelected = g.id === (guildInfo?.guild?.id || selectedGuildId)
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGuild(g.id)}
                  className={`flex flex-col border p-3.5 text-left transition-colors sm:p-4 ${
                    isSelected
                      ? 'border-ink border-l-4 border-l-brand-red bg-surface'
                      : 'border-rule bg-paper hover:border-ink hover:bg-surface'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`grid h-9 w-9 shrink-0 place-items-center font-display text-sm tracking-wider sm:h-10 sm:w-10 ${
                          isSelected
                            ? 'bg-brand-red text-paper'
                            : 'border border-ink bg-ink text-paper'
                        }`}
                      >
                        {g.name ? g.name.substring(0, 2).toUpperCase() : 'GD'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-sans text-xs font-bold leading-tight text-ink sm:text-sm">
                          {g.name}
                        </h3>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-[0.08em] sm:text-[11px] ${
                            isSelected ? 'text-brand-red' : 'text-muted'
                          }`}
                        >
                          {isSelected ? 'Viewing' : 'Select'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {g.description && (
                    <p className="mt-2 hidden truncate text-xs text-muted sm:block">
                      {g.description}
                    </p>
                  )}

                  <div className="mt-3 grid w-full grid-cols-3 gap-1 border-t border-rule pt-2 text-[11px]">
                    <div>
                      <span className="block text-[10px] text-muted">Members</span>
                      <strong className="font-bold text-ink tabular-nums">{g.member_count ?? 0}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-muted">Kills</span>
                      <strong className="font-bold text-brand-red tabular-nums">
                        {(g.total_kills ?? 0).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-muted">Glory</span>
                      <strong className="font-bold text-ink tabular-nums">
                        {(g.glory_points ?? 0).toLocaleString()}
                      </strong>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Guild leader for Selected Guild */}
        <div className="hero-frame mb-8 bg-paper">
          <div className="flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden border border-ink bg-surface sm:h-24 sm:w-24">
                {rosterLeader?.profiles?.avatar_url ? (
                  <img
                    src={rosterLeader.profiles.avatar_url}
                    alt={rosterLeader.player_name || rosterLeader.profiles?.ign || 'Guild Leader'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Crown size={28} className="text-brand-red" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-brand">
                    <Crown size={11} />
                    {rosterLeader ? `${guildInfo?.guild?.name || 'Guild'} Leader` : (guildInfo?.guild?.name || 'Guild')}
                  </span>
                  <span className="badge badge-ink">
                    {rosterLeader ? 'Tier 1 Leader' : 'Clean Roster'}
                  </span>
                </div>

                <h2 className="mt-2 truncate font-sans text-xl font-bold tracking-tight text-ink sm:text-3xl">
                  {rosterLeader
                    ? rosterLeader.player_name || rosterLeader.profiles?.ign || 'Guild Leader'
                    : (guildInfo?.guild?.name || 'Official Guild')}
                </h2>

                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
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

                {rosterLeader && myGuildMember && myChallengeSummary?.myTier === 2 && (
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
                    ) : (
                      <span title={rosterLeaderCheck?.reason} className="badge">
                        Need {MIN_CHALLENGE_GLORY.toLocaleString()} GP to challenge Leader
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-6 border-t border-rule pt-4 lg:w-auto lg:shrink-0 lg:border-l lg:border-t-0 lg:border-ink lg:pl-8 lg:pt-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Total squad kills
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">
                  {guildInfo?.members
                    ? guildInfo.members
                        .reduce((acc, m) => acc + (m.kills || 0), 0)
                        .toLocaleString()
                    : '0'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Guild glory
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">
                  {guildInfo?.guild?.glory_points?.toLocaleString() || '0'}
                  <span className="ml-1 text-xs font-semibold text-muted">GP</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* RANKING PRIORITY & HIERARCHY DISPLAYED FOR EVERY GUILD SECTION */}
        {/* ============================================================ */}
        <div className="mb-8 border border-ink bg-paper p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-brand">
                  <Trophy size={11} />
                  Ranking Priority
                </span>
                <span className="badge badge-ink">
                  {guildInfo?.guild?.name || 'Active Guild'}
                </span>
                <span className="badge">
                  <Flame size={11} className="text-brand-red" />
                  {MIN_CHALLENGE_GLORY.toLocaleString()}+ GP
                </span>
              </div>

              <div>
                <h2 className="font-sans text-lg font-bold text-ink sm:text-xl">
                  Official 8-Tier Ranking Priority ({guildInfo?.guild?.name || 'Guild'})
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
                  Members are organized strictly by squad rank priority. Challenge superiors 1 rank above to take their position upon victory.
                </p>
              </div>

              {/* 8-Tier Visual Priority Ladder */}
              <div className="grid grid-cols-2 gap-2 xs:grid-cols-4 lg:grid-cols-8">
                {GUILD_RANK_TIERS.map((tier) => {
                  const isMine = myChallengeSummary?.myTier === tier.rank
                  const tierTheme = getGuildTierTheme(tier.rank, tier.rank)
                  return (
                    <div
                      key={tier.rank}
                      className={`flex flex-col items-center justify-center border p-2.5 text-center transition-colors ${
                        tierTheme.ladderTileClass
                      } ${isMine ? 'outline-2 outline-brand-red -outline-offset-2' : ''}`}
                    >
                      <span
                        className={`text-[10px] font-bold uppercase tracking-[0.08em] ${tierTheme.ladderLabelClass}`}
                      >
                        #{tier.rank}
                      </span>
                      <span
                        className="mt-1 w-full truncate text-xs font-bold"
                        title={tier.fullRole}
                      >
                        {tier.fullRole}
                      </span>
                      {isMine && (
                        <span className="mt-1.5 inline-block border border-paper/40 bg-ink px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-paper">
                          Yours
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Core Ranking Rules */}
              <div className="grid grid-cols-1 gap-3 border-t border-rule pt-3 text-xs text-muted md:grid-cols-3">
                <div className="flex items-start gap-2">
                  <span className="font-bold text-brand-red">1.</span>
                  <span>
                    <strong className="text-ink">1-Rank-Above:</strong> Players can challenge only members strictly 1 tier above their current role.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-cobalt">2.</span>
                  <span>
                    <strong className="text-ink">1,000 GP Minimum:</strong> All challengers must possess at least {MIN_CHALLENGE_GLORY.toLocaleString()} Glory Points.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-ink">3.</span>
                  <span>
                    <strong className="text-ink">#1 Glory Member:</strong> Only the single highest-glory Member in this guild can challenge an Elder.
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full shrink-0 border border-ink bg-surface p-4 lg:w-80">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                Your challenge status
              </p>
              {myGuildMember && myChallengeSummary ? (
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Role</span>
                    <span className="font-bold text-ink">
                      {normalizeGuildRole(myGuildMember.guild_role)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Glory</span>
                    <span
                      className={`font-bold tabular-nums ${
                        myChallengeSummary.hasEnoughGlory ? 'text-ink' : 'text-brand-red'
                      }`}
                    >
                      {myChallengeSummary.myGlory.toLocaleString()} / {MIN_CHALLENGE_GLORY.toLocaleString()} GP
                    </span>
                  </div>
                  <p className="border-t border-rule pt-2 leading-relaxed text-muted">
                    {myChallengeSummary.blockReason}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Sign in with a registered roster UID in {guildInfo?.guild?.name || 'this guild'} to issue rank challenges.
                </p>
              )}

              {highestGloryMember && (
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-rule pt-2.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-muted">
                    <Trophy size={12} className="text-brand-red" />
                    Top Member
                  </span>
                  <span className="truncate font-bold text-ink">
                    {highestGloryMember.player_name || highestGloryMember.profiles?.ign || 'Player'} (
                    {(highestGloryMember.glory_contributed ?? 0).toLocaleString()} GP)
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Player Roster Section */}
        <div>
          <SectionHeader
            kicker="Official roster"
            accent="red"
            title="Competitive rankings"
            action={
              <div className="flex items-center gap-2">
                <span className="badge badge-ink">{rankedMembers.length} active</span>
                {isAdmin && (
                  <div className="sm:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setNewRanking(String((guildInfo?.members?.length || 0) + 1))
                        setIsAddModalOpen(true)
                      }}
                      className="btn-secondary btn-sm"
                    >
                      <Plus size={14} />
                      Add
                    </button>
                  </div>
                )}
              </div>
            }
          />

          <div className="divide-y divide-rule border border-ink bg-paper">
            {rankedMembers.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <span className="grid h-12 w-12 place-items-center border border-ink bg-surface text-ink">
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
                    className="btn-primary btn-sm mt-5"
                  >
                    <Plus size={14} />
                    Add first member
                  </button>
                )}
              </div>
            ) : (
              rankedMembers.map((m, index) => {
                const assignedRank = m.ranking ?? index + 1
                const roleRank = getGuildRoleRank(m.guild_role)
                const role =
                  normalizeGuildRole(m.guild_role)
                    .replace(/[^\p{L}\-\s]/gu, '')
                    .trim() || 'Member'
                const tierTheme = getGuildTierTheme(roleRank, assignedRank)
                const isTopMember = Boolean(highestGloryMember && highestGloryMember.id === m.id)

                const isTargetNextTier =
                  Boolean(myGuildMember && myChallengeSummary) &&
                  roleRank === (myChallengeSummary?.myTier ?? 99) - 1

                const hasPendingVsTarget = Boolean(
                  myGuildMember &&
                    challenges.some(
                      (c) =>
                        c.status === 'pending' &&
                        c.challenger_member_id === myGuildMember.id &&
                        c.defender_member_id === m.id
                    )
                )

                const targetEligibility =
                  myGuildMember && isTargetNextTier
                    ? canMemberChallengeTarget({
                        challenger: myGuildMember,
                        target: m,
                        allMembers: challengeEligibleRoster,
                        existingChallenges: challenges,
                      })
                    : null

                const blockedTag =
                  targetEligibility && !targetEligibility.allowed
                    ? (myGuildMember?.glory_contributed ?? 0) < MIN_CHALLENGE_GLORY
                      ? `Need ${MIN_CHALLENGE_GLORY} GP`
                      : myChallengeSummary?.myTier === 8 && !myChallengeSummary.isHighestGloryMember
                        ? 'Top Member only'
                        : 'Unavailable'
                    : null

                return (
                  <div
                    key={m.id || index}
                    className={`flex flex-row items-center justify-between gap-2 px-3 py-2.5 transition-colors sm:px-4 sm:py-3 ${tierTheme.rowClass}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                      <span className={tierTheme.rankPillClass}>
                        #{assignedRank}
                      </span>

                      <UserAvatar
                        src={m.profiles?.avatar_url}
                        name={m.player_name || m.profiles?.ign}
                        size="sm"
                        className={`shrink-0 ${tierTheme.avatarRingClass}`}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="min-w-0 truncate text-xs font-bold leading-tight text-ink sm:text-sm">
                            {m.player_name || m.profiles?.ign || 'ELITE PLAYER'}
                          </h3>
                          <span
                            className={`inline-flex shrink-0 items-center border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] leading-none whitespace-nowrap sm:px-2 sm:text-[10px] ${tierTheme.badgeClass}`}
                          >
                            {role}
                          </span>
                          {isTopMember && (
                            <span
                              title="Top Member"
                              className="inline-flex shrink-0 items-center gap-1 border border-cobalt bg-cobalt px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] leading-none text-paper whitespace-nowrap sm:px-2 sm:text-[10px]"
                            >
                              <Trophy size={9} />
                              <span className="hidden sm:inline">Top Member</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[10px] leading-tight text-muted sm:text-xs">
                          <span className="hidden sm:inline">ID {m.profiles?.player_id || 'N/A'} · </span>
                          UID {m.profiles?.free_fire_uid || m.free_fire_uid || 'N/A'}
                          <span className="hidden sm:inline"> · Level {m.profiles?.level || 1}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                      <div className="flex flex-col items-end sm:flex-row sm:items-center sm:gap-4">
                        <div className="order-2 text-right sm:order-1">
                          <p className="flex items-center justify-end gap-1 text-[11px] font-bold leading-tight text-ink tabular-nums sm:text-xs">
                            <Swords size={10} className="text-brand-red" />
                            {(m.kills || 0).toLocaleString()}
                          </p>
                          <p className="hidden text-[10px] font-semibold uppercase tracking-[0.06em] text-muted sm:block">
                            Kills
                          </p>
                        </div>
                        <div className="order-1 text-right sm:order-2 sm:min-w-[3.5rem]">
                          <p className="text-xs font-bold leading-tight text-ink tabular-nums">
                            {(m.glory_contributed ?? 0).toLocaleString()}
                            <span className="ml-0.5 text-[9px] font-semibold text-muted sm:hidden">GP</span>
                          </p>
                          <p className="hidden text-[10px] font-semibold uppercase tracking-[0.06em] text-muted sm:block">
                            Glory
                          </p>
                        </div>
                      </div>

                      {isTargetNextTier && (
                        <div className="flex items-center">
                          {hasPendingVsTarget ? (
                            <span className="badge badge-brand">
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
                              className="btn-primary btn-sm !min-h-8 !px-2.5 text-[10px] uppercase tracking-wider"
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
                              className="inline-flex min-h-8 cursor-not-allowed items-center gap-1 border border-rule bg-surface px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted opacity-70"
                            >
                              <Swords size={11} />
                              <span className="hidden sm:inline">{blockedTag}</span>
                            </button>
                          )}
                        </div>
                      )}

                      {isAdmin && (
                        <div className="flex items-center gap-1 border-l border-rule pl-2">
                          <button
                            type="button"
                            onClick={() => setEditingMember(m)}
                            className="grid h-8 w-8 place-items-center border border-transparent text-muted transition-colors hover:border-ink hover:bg-surface hover:text-ink"
                            title="Edit ranking, kills and role"
                            aria-label={`Edit ${m.player_name || m.profiles?.ign}`}
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGuildPlayer(m.id, m.user_id)}
                            className="grid h-8 w-8 place-items-center border border-transparent text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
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
              })
            )}
          </div>
        </div>

        {/* Active & Recent Rank Challenges Feed */}
        <div className="mt-10">
          <SectionHeader
            kicker="Rank duels"
            accent="cobalt"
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
                  Eligible members with {MIN_CHALLENGE_GLORY.toLocaleString()}+ GP can challenge 1 rank tier above.
                </p>
              </div>
            ) : (
              challenges.map((c) => {
                const isBusy = resolvingChallengeId === c.id
                const canRespond = c.status === 'pending' && (isCurrentUserDefender(c) || isAdmin)
                const canFinalize =
                  isAdmin && (c.status === 'pending' || c.status === 'accepted')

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

                    {(canRespond || canFinalize || isAdmin) && (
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
                  1-Rank-Above Duel · {normalizeGuildRole(myGuildMember.guild_role)} →{' '}
                  {normalizeGuildRole(challengeTarget.guild_role)}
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
