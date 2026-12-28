'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import {
  ShieldCheck,
  Video,
  Trophy,
  Plus,
  Check,
  X,
  Search,
  Eye,
  EyeOff,
  Copy,
  Key,
  Trash2,
  Users,
  Award,
  Layers,
  Home,
  User,
  LogOut,
  Edit2,
  Save,
  CheckCircle2,
  Lock,
  Unlock,
  UserPlus,
  Flag,
  FileText,
  Calendar,
  Clock,
  Megaphone,
  Image as ImageIcon,
  Music,
  Volume2,
  VolumeX,
  Upload,
  Play,
  Pause,
  RefreshCw,
  Swords,
  Archive,
  Ban,
  RotateCcw,
  Dices,
} from 'lucide-react'
import {
  HomeCard,
  Tournament,
  TournamentRegistration,
  TournamentArchive,
  LeaderboardSection,
  Achievement,
  CommunityClip,
  TopTeamDetail,
  Profile,
  AdminPlayerRecord,
  Guild,
  GuildMember,
  GuildHallOfFameEntry,
  PRESET_CHAMPION_IMAGES,
  PRESET_BGMS,
} from '../../lib/types'
import {
  supabase,
  fetchHomeCards,
  upsertHomeCard,
  deleteHomeCard,
  fetchTournaments,
  updateTournament,
  fetchTournamentRegistrationsForAdmin,
  registerTournamentTeam,
  deleteTournamentRegistration,
  setTournamentTeamEliminated,
  saveMatchResults,
  updateTournamentTop3AndResults,
  fetchTournamentArchives,
  archiveCompletedTournament,
  archiveAllCompletedTournaments,
  fetchUserCleanupStats,
  purgeNonAdminUsers,
  factoryResetKeepAdmin,
  fetchLeaderboardSections,
  createLeaderboardSection,
  updateLeaderboardSection,
  fetchAllGuilds,
  fetchGuildWithMembers,
  createGuild,
  updateGuild,
  deleteGuild,
  fetchEliteArmyGuild,
  updateGuildMemberGlory,
  updateGuildMember,
  fetchRegisteredPlayers,
  addOrRegisterGuildMember,
  updateGuildMemberDetails,
  deleteGuildMember,
  fetchGuildHallOfFame,
  GUILD_ROLES,
  normalizeGuildRole,
  fetchAchievements,
  upsertAchievement,
  deleteAchievement,
  fetchPendingClipsForAdmin,
  moderateClipStatus,
  PlayerHonor,
  fetchPlayerHonors,
  addPlayerHonor,
  deletePlayerHonor,
  findPlayerNameByUid,
  findPlayerProfileByUid,
  fetchAvatarMap,
  adminFetchAllPlayers,
  adminUpdatePlayer,
  adminDeletePlayer,
  adminClearForgottenCredentials,
  fetchSiteSetting,
  fetchSiteSettingText,
  updateSiteSetting,
  fetchSiteSettingJson,
  updateSiteSettingJson,
} from '../../lib/supabase'
import { GUILD_RANK_TIERS, getMemberPositionMap } from '../../lib/guild-challenges'
import { getGuildRoleRank, getGuildTierTheme } from '../../lib/guild-challenges'
import { UserAvatar } from '../ui/UserAvatar'
import { AnnouncementsTab } from './announcements/AnnouncementsTab'
import { EditRegistrationModal } from './EditRegistrationModal'
import { HomeBannersManager } from './HomeBannersManager'
import { HeroShowcaseManager } from './HeroShowcaseManager'
import { FeaturedArenaManager } from './FeaturedArenaManager'
import { GuildTestManager } from './GuildTestManager'
import { GuildHallOfFameManager } from './GuildHallOfFameManager'

interface AdminDashboardProps {
  isOpen: boolean
  onClose: () => void
}

type TabType = 'HOME_CMS' | 'TOURNAMENTS' | 'PLAYERS' | 'LEADERBOARD' | 'GUILD' | 'ACHIEVEMENTS' | 'CLIPS' | 'ANNOUNCEMENTS'

export function AdminDashboard({ isOpen, onClose }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabType>('HOME_CMS')
  const [guildAdminView, setGuildAdminView] = useState<'ROSTER' | 'GUILD_TEST'>('ROSTER')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // 1. Home CMS State & Edit State
  const [homeCards, setHomeCards] = useState<HomeCard[]>([])
  const [newCardTitle, setNewCardTitle] = useState('')
  const [newCardSub, setNewCardSub] = useState('')
  const [newCardNumber, setNewCardNumber] = useState('')
  const [newCardLabel, setNewCardLabel] = useState('')
  const [editingHomeCard, setEditingHomeCard] = useState<HomeCard | null>(null)

  // 2. Tournaments State & Form Inputs
  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [tournamentArchives, setTournamentArchives] = useState<TournamentArchive[]>([])
  const [userCleanupStats, setUserCleanupStats] = useState({
    totalProfiles: 0,
    adminProfiles: 0,
    nonAdminProfiles: 0,
    staleHonors: 0,
    staleAchievements: 0,
  })
  const [archivingTourneyId, setArchivingTourneyId] = useState<string | null>(null)
  const [purgingUsers, setPurgingUsers] = useState(false)
  const [resettingAllData, setResettingAllData] = useState(false)
  const [newTourneyTitle, setNewTourneyTitle] = useState('')
  const [newTourneyMode, setNewTourneyMode] = useState('CS SQUAD BATTLE')
  const [customPrizeText, setCustomPrizeText] = useState('₹10,000')
  const [regCloseDate, setRegCloseDate] = useState('')
  const [tourneyStartDate, setTourneyStartDate] = useState('')
  const [newTourneyBannerUrl, setNewTourneyBannerUrl] = useState('')
  const [uploadingTourneyBanner, setUploadingTourneyBanner] = useState(false)
  const [rulesText, setRulesText] = useState('1. All players must register with valid Free Fire UIDs.\n2. Duplicate Free Fire UIDs are strictly prohibited across all teams.\n3. Teams must check in 15 minutes prior to official room start time.\n4. Zero tolerance for hacks, third-party scripts, or bug exploits.')

  const [editingTourney, setEditingTourney] = useState<Tournament | null>(null)
  const [editRegCloseDate, setEditRegCloseDate] = useState('')
  const [editTourneyStartDate, setEditTourneyStartDate] = useState('')
  const [selectedTourneyRegs, setSelectedTourneyRegs] = useState<TournamentRegistration[]>([])
  const [selectedTourneyTitle, setSelectedTourneyTitle] = useState('')
  const [selectedTourneyId, setSelectedTourneyId] = useState('')
  const [showRegModal, setShowRegModal] = useState(false)
  const [regModalSearch, setRegModalSearch] = useState('')
  const [editingReg, setEditingReg] = useState<TournamentRegistration | null>(null)
  const [rulesModalTourney, setRulesModalTourney] = useState<Tournament | null>(null)

  // Finish Tournament & Submit Results Modal State
  const [finishingTourney, setFinishingTourney] = useState<Tournament | null>(null)
  const [finishRegs, setFinishRegs] = useState<TournamentRegistration[]>([])

  const [top1Team, setTop1Team] = useState<TopTeamDetail>({ rank: 1, team_name: '', captain_name: '', captain_uid: '', kills: 0, points: 0, prize: '', player_names: ['', '', '', ''], player_uids: ['', '', '', ''] })
  const [top2Team, setTop2Team] = useState<TopTeamDetail>({ rank: 2, team_name: '', captain_name: '', captain_uid: '', kills: 0, points: 0, prize: '', player_names: ['', '', '', ''], player_uids: ['', '', '', ''] })
  const [top3Team, setTop3Team] = useState<TopTeamDetail>({ rank: 3, team_name: '', captain_name: '', captain_uid: '', kills: 0, points: 0, prize: '', player_names: ['', '', '', ''], player_uids: ['', '', '', ''] })
  const [finishChampionsImageUrl, setFinishChampionsImageUrl] = useState<string>('')
  const [finishResultsBgmUrl, setFinishResultsBgmUrl] = useState<string>('')
  const [imageFileName, setImageFileName] = useState<string>('')
  const [audioFileName, setAudioFileName] = useState<string>('')
  const [adminAudioTesting, setAdminAudioTesting] = useState(false)
  const [adminAudioElement, setAdminAudioElement] = useState<HTMLAudioElement | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [uploadingAudio, setUploadingAudio] = useState(false)
  const finishImageInputRef = useRef<HTMLInputElement>(null)
  const finishAudioInputRef = useRef<HTMLInputElement>(null)

  // Admin Manual Team Registration State
  const [adminAddRegModalOpen, setAdminAddRegModalOpen] = useState(false)
  const [adminRegTourneyId, setAdminRegTourneyId] = useState('')
  const [adminRegTeamName, setAdminRegTeamName] = useState('')
  const [adminRegCaptainName, setAdminRegCaptainName] = useState('')
  const [adminRegCaptainUid, setAdminRegCaptainUid] = useState('')
  const [adminRegPhone, setAdminRegPhone] = useState('')
  const [adminRegP2Name, setAdminRegP2Name] = useState('')
  const [adminRegP2Uid, setAdminRegP2Uid] = useState('')
  const [adminRegP3Name, setAdminRegP3Name] = useState('')
  const [adminRegP3Uid, setAdminRegP3Uid] = useState('')
  const [adminRegP4Name, setAdminRegP4Name] = useState('')
  const [adminRegP4Uid, setAdminRegP4Uid] = useState('')

  // 2.5 Players Admin State
  const [playersList, setPlayersList] = useState<AdminPlayerRecord[]>([])
  const [loadingPlayers, setLoadingPlayers] = useState(false)
  const [accountSearchQuery, setAccountSearchQuery] = useState('')
  const [playerRoleFilter, setPlayerRoleFilter] = useState<'ALL' | 'USER' | 'ADMIN'>('ALL')
  const [editingPlayer, setEditingPlayer] = useState<AdminPlayerRecord | null>(null)
  const [editPlayerForm, setEditPlayerForm] = useState({
    ign: '',
    uid: '',
    email: '',
    password: '',
    fullName: '',
    role: 'user' as 'admin' | 'user',
  })
  const [showEditPass, setShowEditPass] = useState(false)
  const [savingPlayer, setSavingPlayer] = useState(false)
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({})
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [deletingPlayer, setDeletingPlayer] = useState<AdminPlayerRecord | null>(null)
  const [isDeletingPlayer, setIsDeletingPlayer] = useState(false)

  const filteredPlayers = useMemo(() => {
    return playersList.filter((p) => {
      if (playerRoleFilter === 'USER' && p.role === 'admin') return false
      if (playerRoleFilter === 'ADMIN' && p.role !== 'admin') return false

      const q = accountSearchQuery.trim().toLowerCase()
      if (!q) return true

      return (
        (p.ign || '').toLowerCase().includes(q) ||
        (p.username || '').toLowerCase().includes(q) ||
        (p.free_fire_uid || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.player_id || '').toLowerCase().includes(q) ||
        (p.full_name || '').toLowerCase().includes(q)
      )
    })
  }, [playersList, playerRoleFilter, accountSearchQuery])

  // 3. Leaderboard State & Edit State
  const [lbSections, setLbSections] = useState<LeaderboardSection[]>([])
  const [newSecName, setNewSecName] = useState('')
  const [newSecDesc, setNewSecDesc] = useState('')
  const [editingSec, setEditingSec] = useState<LeaderboardSection | null>(null)
  const [newPlayerName, setNewPlayerName] = useState('')
  const [newPlayerPoints, setNewPlayerPoints] = useState('')
  const [selectedSecId, setSelectedSecId] = useState('')

  // Gun Gods & Movement Gods Admin State
  const [honorCategory, setHonorCategory] = useState<'gun_gods' | 'movement_gods'>('gun_gods')
  const [avatarMap, setAvatarMap] = useState<Map<string, string>>(new Map())
  const [selectedHonorPlayerId, setSelectedHonorPlayerId] = useState('')
  const [honorPlayerSearch, setHonorPlayerSearch] = useState('')
  const [honorPlayerUid, setHonorPlayerUid] = useState('')
  const [honorPlayerName, setHonorPlayerName] = useState('')
  const [honorPlayerAvatar, setHonorPlayerAvatar] = useState('')
  const [honorTitleName, setHonorTitleName] = useState('')
  const [honorDescription, setHonorDescription] = useState('')
  const [gunGodsList, setGunGodsList] = useState<PlayerHonor[]>([])
  const [movementGodsList, setMovementGodsList] = useState<PlayerHonor[]>([])
  const [searchingUid, setSearchingUid] = useState(false)

  // 4. Multi-Guild State & Management
  const [allGuilds, setAllGuilds] = useState<Guild[]>([])
  const [selectedGuildId, setSelectedGuildId] = useState<string>('')
  const [showCreateGuildModal, setShowCreateGuildModal] = useState(false)
  const [newGuildName, setNewGuildName] = useState('')
  const [newGuildDesc, setNewGuildDesc] = useState('')
  const [newGuildGlory, setNewGuildGlory] = useState('0')
  const [creatingGuild, setCreatingGuild] = useState(false)

  const [showEditGuildModal, setShowEditGuildModal] = useState(false)
  const [editGuildName, setEditGuildName] = useState('')
  const [editGuildDesc, setEditGuildDesc] = useState('')
  const [editGuildGlory, setEditGuildGlory] = useState('0')
  const [savingGuild, setSavingGuild] = useState(false)

  const [guildInfo, setGuildInfo] = useState<any>(null)
  const [guildMembers, setGuildMembers] = useState<any[]>([])
  const [registeredPlayers, setRegisteredPlayers] = useState<Profile[]>([])
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('')
  const [playerSearchQuery, setPlayerSearchQuery] = useState<string>('')
  const [newMemberRanking, setNewMemberRanking] = useState<string>('1')
  const [newMemberUid, setNewMemberUid] = useState('')
  const [newMemberName, setNewMemberName] = useState('')
  const [newMemberGlory, setNewMemberGlory] = useState('1000')
  const [newMemberRank, setNewMemberRank] = useState('👤 Member')
  const [addingGuildMember, setAddingGuildMember] = useState(false)
  const [editingMember, setEditingMember] = useState<any | null>(null)
  const [guildHallOfFame, setGuildHallOfFame] = useState<GuildHallOfFameEntry[]>([])

  // Guild Visibility Toggle State
  const [showGuildSection, setShowGuildSection] = useState<boolean>(true)

  const handleToggleGuildSection = async () => {
    const newValue = !showGuildSection
    setShowGuildSection(newValue)
    const res = await updateSiteSetting('show_guild_section', newValue)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        newValue
          ? 'GUILD SECTION IS NOW VISIBLE TO USERS!'
          : 'GUILD SECTION IS NOW HIDDEN FROM USERS!',
        newValue ? 'success' : 'error'
      )
    } else {
      showNotification('Failed to update Guild visibility setting', 'error')
      setShowGuildSection(!newValue)
    }
  }

  // User Dashboard Live Section Visibility Toggle State
  const [showLiveSection, setShowLiveSection] = useState<boolean>(false)
  const [liveTourneyId, setLiveTourneyId] = useState<string>('')

  const handleToggleLiveSection = async () => {
    const newValue = !showLiveSection
    setShowLiveSection(newValue)
    const res = await updateSiteSetting('show_user_dashboard_live_section', newValue)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        newValue
          ? 'LIVE TOURNAMENT SECTION IS NOW VISIBLE IN USER DASHBOARD!'
          : 'LIVE TOURNAMENT SECTION IS NOW HIDDEN FROM USER DASHBOARD!',
        newValue ? 'success' : 'error'
      )
    } else {
      showNotification('Failed to update Live Section visibility setting', 'error')
      setShowLiveSection(!newValue)
    }
  }

  const handleSetLiveTournament = async (tId: string) => {
    setLiveTourneyId(tId)
    const res = await updateSiteSetting('live_tournament_id', tId)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification('Featured Live Tournament updated!')
    }
  }

  // 5. Achievements State & Edit State
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [achTitle, setAchTitle] = useState('')
  const [achPlayerName, setAchPlayerName] = useState('')
  const [achPlayerUid, setAchPlayerUid] = useState('')
  const [achPlayerAvatar, setAchPlayerAvatar] = useState('')
  const [achDesc, setAchDesc] = useState('')
  const [achBadge, setAchBadge] = useState('')
  const [achXp, setAchXp] = useState('500')
  const [editingAch, setEditingAch] = useState<Achievement | null>(null)

  // 6. Community Clips State
  const [pendingClips, setPendingClips] = useState<CommunityClip[]>([])

  useEffect(() => {
    if (isOpen) {
      loadAllAdminData()
    }
  }, [isOpen])

  async function loadHonorsData() {
    const gg = await fetchPlayerHonors('gun_gods')
    const mg = await fetchPlayerHonors('movement_gods')
    setGunGodsList(gg)
    setMovementGodsList(mg)
  }

  const getHonorPlayerPool = () => {
    const byId = new Map<string, {
      id: string
      ign: string
      full_name?: string | null
      player_id?: string | null
      free_fire_uid?: string | null
      avatar_url?: string | null
    }>()

    for (const p of registeredPlayers) {
      byId.set(p.id, {
        id: p.id,
        ign: p.ign || p.username || 'Player',
        player_id: p.player_id,
        free_fire_uid: p.free_fire_uid,
        avatar_url: p.avatar_url,
      })
    }

    for (const p of playersList) {
      const existing = byId.get(p.id)
      byId.set(p.id, {
        id: p.id,
        ign: p.ign || existing?.ign || p.full_name || 'Player',
        full_name: p.full_name,
        player_id: p.player_id || existing?.player_id,
        free_fire_uid: p.free_fire_uid || existing?.free_fire_uid,
        avatar_url: p.avatar_url || existing?.avatar_url,
      })
    }

    return Array.from(byId.values()).sort((a, b) => a.ign.localeCompare(b.ign))
  }

  const handleSelectHonorPlayer = (playerId: string) => {
    setSelectedHonorPlayerId(playerId)
    if (!playerId) return
    const sel = getHonorPlayerPool().find((p) => p.id === playerId)
    if (sel) {
      setHonorPlayerUid(sel.free_fire_uid || '')
      setHonorPlayerName(sel.ign || sel.full_name || '')
      setHonorPlayerAvatar(sel.avatar_url || '')
    }
  }

  const handleUidSearch = async (uid: string) => {
    const pool = getHonorPlayerPool()
    const prevSelected = pool.find((p) => p.id === selectedHonorPlayerId)
    setHonorPlayerUid(uid)
    const trimmed = uid.trim()
    if (!trimmed) {
      if (prevSelected) setSelectedHonorPlayerId('')
      setHonorPlayerAvatar('')
      return
    }

    const localMatch = pool.find((p) => p.free_fire_uid?.trim() === trimmed)
    if (localMatch) {
      setSelectedHonorPlayerId(localMatch.id)
      setHonorPlayerName(localMatch.ign || localMatch.full_name || '')
      setHonorPlayerAvatar(localMatch.avatar_url || '')
      return
    }

    if (prevSelected && prevSelected.free_fire_uid?.trim() !== trimmed) {
      setSelectedHonorPlayerId('')
    }

    if (trimmed.length >= 3) {
      setSearchingUid(true)
      const prof = await findPlayerProfileByUid(uid)
      if (prof) {
        setHonorPlayerName(prof.ign)
        setHonorPlayerAvatar(prof.avatar_url || '')
      } else {
        setHonorPlayerAvatar('')
      }
      setSearchingUid(false)
    } else {
      setHonorPlayerAvatar('')
    }
  }

  const handleAchUidSearch = async (uid: string) => {
    setAchPlayerUid(uid)
    if (uid.trim().length >= 3) {
      const prof = await findPlayerProfileByUid(uid)
      if (prof) {
        setAchPlayerName(prof.ign)
        setAchPlayerAvatar(prof.avatar_url || '')
      } else {
        setAchPlayerAvatar('')
      }
    } else {
      setAchPlayerAvatar('')
    }
  }

  const handleAddPlayerHonor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!honorPlayerUid.trim() || !honorTitleName.trim()) {
      showNotification('Player UID and Title/Gun Name are required!', 'error')
      return
    }

    const finalName = honorPlayerName.trim() || (await findPlayerNameByUid(honorPlayerUid)) || 'Player ' + honorPlayerUid.trim()

    const res = await addPlayerHonor({
      category: honorCategory,
      player_uid: honorPlayerUid,
      player_name: finalName,
      title_name: honorTitleName,
      description: honorDescription,
      avatar_url: honorPlayerAvatar,
    })

    if (res.success) {
      showNotification(`Added player to ${honorCategory === 'gun_gods' ? 'Gun Gods' : 'Movement Gods'}!`)
      setSelectedHonorPlayerId('')
      setHonorPlayerSearch('')
      setHonorPlayerUid('')
      setHonorPlayerName('')
      setHonorPlayerAvatar('')
      setHonorTitleName('')
      setHonorDescription('')
      loadHonorsData()
    } else {
      showNotification(res.error || 'Failed to add player honor', 'error')
    }
  }

  const handleDeletePlayerHonor = async (id: string) => {
    const res = await deletePlayerHonor(id)
    if (res.success) {
      showNotification('Removed player title successfully!')
      loadHonorsData()
    } else {
      showNotification(res.error || 'Failed to remove', 'error')
    }
  }

  // ==========================================
  // PLAYERS & CREDENTIALS ADMIN HANDLERS
  // ==========================================
  async function loadPlayersData() {
    setLoadingPlayers(true)
    const list = await adminFetchAllPlayers()
    setPlayersList(list)
    setLoadingPlayers(false)
  }

  const handleCopyText = (key: string, text: string) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const toggleShowPassword = (playerId: string) => {
    setShowPasswordMap((prev) => ({
      ...prev,
      [playerId]: !prev[playerId],
    }))
  }

  const handleStartEditPlayer = (p: AdminPlayerRecord) => {
    setEditingPlayer(p)
    setEditPlayerForm({
      ign: p.ign || '',
      uid: p.free_fire_uid || '',
      email: p.email || '',
      password: p.raw_password || '',
      fullName: p.full_name || '',
      role: p.role || 'user',
    })
    setShowEditPass(false)
  }

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPlayer) return

    setSavingPlayer(true)
    const res = await adminUpdatePlayer({
      playerId: editingPlayer.id,
      ign: editPlayerForm.ign,
      uid: editPlayerForm.uid,
      email: editPlayerForm.email,
      password: editPlayerForm.password,
      fullName: editPlayerForm.fullName,
      role: editPlayerForm.role,
    })
    setSavingPlayer(false)

    if (res.success) {
      showNotification(
        res.note ||
        `Player "${editPlayerForm.ign}" updated! Credentials synced in DB — player must login with new credentials.`
      )
      setEditingPlayer(null)
      loadPlayersData()
    } else {
      showNotification(res.error || 'Failed to update player', 'error')
    }
  }

  const handleConfirmDeletePlayer = async () => {
    if (!deletingPlayer) return

    setIsDeletingPlayer(true)
    const res = await adminDeletePlayer(deletingPlayer.id)
    setIsDeletingPlayer(false)

    if (res.success) {
      showNotification(`Player "${deletingPlayer.ign}" deleted successfully!`)
      setDeletingPlayer(null)
      loadPlayersData()
    } else {
      showNotification(res.error || 'Failed to delete player', 'error')
    }
  }

  const [clearingStaleCredentials, setClearingStaleCredentials] = useState(false)
  const [showClearCredentialsModal, setShowClearCredentialsModal] = useState(false)

  const handleClearForgottenCredentials = async () => {
    setClearingStaleCredentials(true)
    const res = await adminClearForgottenCredentials()
    setClearingStaleCredentials(false)
    setShowClearCredentialsModal(false)

    if (res.success) {
      showNotification('Cleared forgotten credentials for non-admin accounts! Players can now re-claim and register their UIDs.')
      loadPlayersData()
    } else {
      showNotification(res.error || 'Failed to clear credentials', 'error')
    }
  }

  useEffect(() => {
    if (activeTab === 'PLAYERS') {
      loadPlayersData()
    }
  }, [activeTab])

  async function loadAllAdminData() {
    setLoading(true)
    setMsg(null)

    // Load Players for Admin
    await loadPlayersData()

    // Load Home Cards
    const cards = await fetchHomeCards()
    setHomeCards(cards)

    // Load Tournaments & Archives + User Cleanup Stats
    const [tourneys, archives, cleanupStats] = await Promise.all([
      fetchTournaments(),
      fetchTournamentArchives(),
      fetchUserCleanupStats(),
    ])
    setTournaments(tourneys)
    setTournamentArchives(archives)
    setUserCleanupStats(cleanupStats)

    // Load Leaderboard Sections
    const secs = await fetchLeaderboardSections()
    setLbSections(secs)
    if (secs.length > 0 && !selectedSecId) setSelectedSecId(secs[0].id)

    // Load Honors
    await loadHonorsData()

    // Load All Guilds & Visibility Setting
    const guildSetting = await fetchSiteSetting('show_guild_section', 'true')
    setShowGuildSection(guildSetting)

    // Load User Dashboard Live Section Visibility Setting
    const liveSetting = await fetchSiteSetting('show_user_dashboard_live_section', 'false')
    setShowLiveSection(liveSetting)
    const savedLiveTourneyId = await fetchSiteSettingText('live_tournament_id', '')
    setLiveTourneyId(savedLiveTourneyId)

    const guildsList = await fetchAllGuilds()
    setAllGuilds(guildsList)
    const activeGId = selectedGuildId && guildsList.some((g) => g.id === selectedGuildId)
      ? selectedGuildId
      : (guildsList[0]?.id || '')
    setSelectedGuildId(activeGId)

    const guildRes = await fetchGuildWithMembers(activeGId)
    setGuildInfo(guildRes.guild)
    setGuildMembers(guildRes.members)
    setNewMemberRanking(String((guildRes.members?.length || 0) + 1))

    const hofList = await fetchGuildHallOfFame(guildRes.guild?.id || activeGId)
    setGuildHallOfFame(hofList)

    // Load Registered Players
    const regPlayers = await fetchRegisteredPlayers()
    setRegisteredPlayers(regPlayers)

    // Load Achievements
    const achs = await fetchAchievements()
    setAchievements(achs)

    // Load Clips
    const clips = await fetchPendingClipsForAdmin()
    setPendingClips(clips)

    // Load Avatar Map
    const avMap = await fetchAvatarMap()
    setAvatarMap(avMap)

    setLoading(false)
  }

  if (!isOpen) return null

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setMsg({ text, type })
    setTimeout(() => setMsg(null), 4000)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    onClose()
    window.location.href = '/'
  }

  // ==========================================
  // 1. HOME CMS HANDLERS (Add & Edit)
  // ==========================================
  const handleAddHomeCard = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCardTitle && !newCardNumber) return

    const res = await upsertHomeCard({
      title: newCardTitle || 'NEW CARD',
      subtitle: newCardSub,
      stat_number: newCardNumber,
      stat_label: newCardLabel,
      section: 'HERO_STATS',
      is_active: true,
      display_order: homeCards.length + 1,
    })

    if (res.success) {
      showNotification('Home Card created successfully!')
      setNewCardTitle('')
      setNewCardSub('')
      setNewCardNumber('')
      setNewCardLabel('')
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to add card', 'error')
    }
  }

  const handleSaveEditedHomeCard = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingHomeCard) return

    const res = await upsertHomeCard({
      id: editingHomeCard.id,
      title: editingHomeCard.title,
      subtitle: editingHomeCard.subtitle,
      stat_number: editingHomeCard.stat_number,
      stat_label: editingHomeCard.stat_label,
      section: editingHomeCard.section,
    })

    if (res.success) {
      showNotification('Home Card updated in database!')
      setEditingHomeCard(null)
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to update card', 'error')
    }
  }

  const handleDeleteHomeCard = async (id: string) => {
    const res = await deleteHomeCard(id)
    if (res.success) {
      showNotification('Home Card deleted.')
      loadAllAdminData()
    }
  }

  // ==========================================
  // 2. TOURNAMENTS HANDLERS (Create, Edit, Dates, Rules, Close Reg, Finish)
  // ==========================================
  const handleTournamentBannerUpload = async (file: File, target: 'create' | 'edit') => {
    setUploadingTourneyBanner(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', 'images')

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
      })
      const json = await res.json()
      let finalUrl = json.success && json.url ? json.url : ''

      if (!finalUrl) {
        const fileExt = file.name.split('.').pop() || 'png'
        const fileName = `tournaments/banner_${Date.now()}.${fileExt}`
        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from('avatars')
          .upload(fileName, file, { cacheControl: '3600', upsert: true })
        if (!uploadErr && uploadData) {
          const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName)
          if (urlData?.publicUrl) finalUrl = urlData.publicUrl
        }
      }

      if (finalUrl) {
        if (target === 'create') {
          setNewTourneyBannerUrl(finalUrl)
        } else {
          setEditingTourney((prev) => (prev ? { ...prev, banner_url: finalUrl } : null))
        }
        showNotification(`Tournament card image "${file.name}" uploaded!`)
      } else {
        showNotification('Failed to upload image. Try again.', 'error')
      }
    } catch {
      showNotification('Failed to upload image.', 'error')
    } finally {
      setUploadingTourneyBanner(false)
    }
  }

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTourneyTitle) return

    const slug = newTourneyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
    const finalPrize = customPrizeText || '₹10,000'

    const { error } = await supabase.from('tournaments').insert([
      {
        title: newTourneyTitle,
        slug,
        game_mode: newTourneyMode,
        prize_pool: finalPrize,
        max_slots: 100,
        registration_end: regCloseDate ? new Date(regCloseDate).toISOString() : new Date(Date.now() + 86400000 * 2).toISOString(),
        tournament_start: tourneyStartDate ? new Date(tourneyStartDate).toISOString() : new Date(Date.now() + 86400000 * 3).toISOString(),
        rules: rulesText,
        banner_url: newTourneyBannerUrl.trim() || null,
        status: 'registration_open',
      },
    ])

    if (!error) {
      showNotification('Tournament announced with Dates, Image & Rules!')
      setNewTourneyTitle('')
      setNewTourneyBannerUrl('')
      loadAllAdminData()
    } else {
      showNotification(error.message, 'error')
    }
  }

  const formatDateTimeLocalValue = (iso?: string | null): string => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  const handleOpenEditTournament = (t: Tournament) => {
    setEditingTourney(t)
    setEditRegCloseDate(formatDateTimeLocalValue(t.registration_end))
    setEditTourneyStartDate(formatDateTimeLocalValue(t.tournament_start))
  }

  const handleSaveEditedTournament = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTourney) return

    let nextRegEnd: string | null = null
    if (editRegCloseDate.trim()) {
      const parsedRegEnd = new Date(editRegCloseDate)
      if (Number.isNaN(parsedRegEnd.getTime())) {
        showNotification('Please enter a valid Registration Close Date & Time.', 'error')
        return
      }
      nextRegEnd = parsedRegEnd.toISOString()
    }

    let nextStart = editingTourney.tournament_start
    if (editTourneyStartDate.trim()) {
      const parsedStart = new Date(editTourneyStartDate)
      if (Number.isNaN(parsedStart.getTime())) {
        showNotification('Please enter a valid Tournament Start Date & Time.', 'error')
        return
      }
      nextStart = parsedStart.toISOString()
    }

    const res = await updateTournament(editingTourney.id, {
      title: editingTourney.title,
      game_mode: editingTourney.game_mode,
      prize_pool: editingTourney.prize_pool,
      max_slots: editingTourney.max_slots,
      registration_end: nextRegEnd,
      tournament_start: nextStart,
      rules: editingTourney.rules,
      banner_url: editingTourney.banner_url?.trim() || '',
    })

    if (res.success) {
      showNotification('Tournament details updated!')
      setEditingTourney(null)
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to update tournament', 'error')
    }
  }

  const handleCloseRegistration = async (tourneyId: string) => {
    const res = await updateTournament(tourneyId, { status: 'full' })
    if (res.success) {
      showNotification('Registration closed for this tournament!')
      loadAllAdminData()
    }
  }

  const handleReopenRegistration = async (tourneyId: string) => {
    const res = await updateTournament(tourneyId, { status: 'registration_open' })
    if (res.success) {
      showNotification('Registration reopened for this tournament!')
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to reopen registration', 'error')
    }
  }

  const extractPlayerNames = (r: TournamentRegistration) => {
    const names: string[] = []
    if (r.captain_name) names.push(r.captain_name)
    if (Array.isArray(r.teammate_names)) {
      r.teammate_names.forEach((n) => { if (n && n.trim()) names.push(n.trim()) })
    }
    while (names.length < 4) names.push('')
    return names.slice(0, 4)
  }

  const extractPlayerUids = (r: TournamentRegistration) => {
    const uids: string[] = []
    if (r.captain_free_fire_uid) uids.push(r.captain_free_fire_uid)
    if (Array.isArray(r.teammate_uids)) {
      r.teammate_uids.forEach((u) => { if (u && u.trim()) uids.push(u.trim()) })
    }
    while (uids.length < 4) uids.push('')
    return uids.slice(0, 4)
  }

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFileName(file.name)
    setUploadingImage(true)

    // Instant local object URL for preview
    const previewUrl = URL.createObjectURL(file)
    setFinishChampionsImageUrl(previewUrl)

    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', 'images')

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
      })
      const json = await res.json()
      if (json.success && json.url) {
        setFinishChampionsImageUrl(json.url)
        showNotification(`Attached image "${file.name}" ready!`)
        return
      }

      // Fallback to Supabase Storage if API response was unsuccessful
      const fileExt = file.name.split('.').pop() || 'png'
      const fileName = `tournaments/${finishingTourney?.id || 'tourney'}_champions_${Date.now()}.${fileExt}`
      const { data: uploadData, error: uploadErr } = await supabase.storage.from('avatars').upload(fileName, file, {
        cacheControl: '3600',
        upsert: true,
      })
      if (!uploadErr && uploadData) {
        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName)
        if (urlData?.publicUrl) {
          setFinishChampionsImageUrl(urlData.publicUrl)
        }
      }
    } catch (err) {
      console.warn('Image upload notice:', err)
    } finally {
      setUploadingImage(false)
    }
  }

  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAudioFileName(file.name)
    setUploadingAudio(true)

    if (adminAudioElement) {
      adminAudioElement.pause()
      setAdminAudioTesting(false)
    }

    // Instant local object URL for test playback
    const previewUrl = URL.createObjectURL(file)
    setFinishResultsBgmUrl(previewUrl)

    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', 'audio')

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
      })
      const json = await res.json()
      if (json.success && json.url) {
        setFinishResultsBgmUrl(json.url)
        showNotification(`Attached audio "${file.name}" ready!`)
        return
      }

      // Fallback to Supabase Storage if API response was unsuccessful
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'mp3'
      const mimeType = file.type || (fileExt === 'mp4' ? 'video/mp4' : 'audio/mpeg')
      const fileName = `audio/${finishingTourney?.id || 'tourney'}_victory_${Date.now()}.${fileExt}`
      const { data: uploadData, error: uploadErr } = await supabase.storage.from('avatars').upload(fileName, file, {
        contentType: mimeType,
        cacheControl: '3600',
        upsert: true,
      })
      if (!uploadErr && uploadData) {
        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName)
        if (urlData?.publicUrl) {
          setFinishResultsBgmUrl(urlData.publicUrl)
        }
      }
    } catch (err) {
      console.warn('Audio upload notice:', err)
    } finally {
      setUploadingAudio(false)
    }
  }

  const toggleAdminAudioTest = () => {
    if (!finishResultsBgmUrl) return
    if (adminAudioTesting && adminAudioElement) {
      adminAudioElement.pause()
      setAdminAudioTesting(false)
    } else {
      if (adminAudioElement) {
        adminAudioElement.pause()
      }
      const audio = new Audio(finishResultsBgmUrl)
      audio.preload = 'auto'
      audio.onended = () => setAdminAudioTesting(false)
      audio.onerror = () => {
        setAdminAudioTesting(false)
        showNotification('Unable to preview audio track. Check that your MP3 or MP4 file has a valid audio track.', 'error')
      }
      audio.play().then(() => {
        setAdminAudioTesting(true)
        setAdminAudioElement(audio)
      }).catch((err) => {
        console.warn('Audio test blocked:', err)
        setAdminAudioTesting(false)
      })
    }
  }

  const handleOpenFinishModal = async (t: Tournament) => {
    setFinishingTourney(t)
    setFinishChampionsImageUrl(t.champions_image_url || '')
    setFinishResultsBgmUrl(t.results_bgm_url || '')
    setImageFileName('')
    setAudioFileName('')
    if (adminAudioElement) {
      adminAudioElement.pause()
      setAdminAudioElement(null)
      setAdminAudioTesting(false)
    }

    const regs = await fetchTournamentRegistrationsForAdmin(t.id)
    setFinishRegs(regs)

    const prepTeam = (
      rank: 1 | 2 | 3,
      defaultPoints: number,
      defaultPrize: string,
      reg?: TournamentRegistration,
      existing?: TopTeamDetail
    ): TopTeamDetail => {
      if (existing) {
        const names = existing.player_names && existing.player_names.length >= 4
          ? [...existing.player_names]
          : [
            existing.captain_name || reg?.captain_name || '',
            existing.player_names?.[1] || reg?.teammate_names?.[0] || '',
            existing.player_names?.[2] || reg?.teammate_names?.[1] || '',
            existing.player_names?.[3] || reg?.teammate_names?.[2] || '',
          ]
        const uids = existing.player_uids && existing.player_uids.length >= 4
          ? [...existing.player_uids]
          : [
            existing.captain_uid || reg?.captain_free_fire_uid || '',
            existing.player_uids?.[1] || reg?.teammate_uids?.[0] || '',
            existing.player_uids?.[2] || reg?.teammate_uids?.[1] || '',
            existing.player_uids?.[3] || reg?.teammate_uids?.[2] || '',
          ]
        while (names.length < 4) names.push('')
        while (uids.length < 4) uids.push('')
        return {
          rank,
          team_name: existing.team_name || reg?.team_name || reg?.captain_name || '',
          captain_name: names[0] || existing.captain_name || '',
          captain_uid: uids[0] || existing.captain_uid || '',
          kills: existing.kills ?? (reg?.kills || 0),
          points: existing.points ?? defaultPoints,
          prize: existing.prize || defaultPrize,
          player_names: names.slice(0, 4),
          player_uids: uids.slice(0, 4),
        }
      }

      if (reg) {
        const names = extractPlayerNames(reg)
        const uids = extractPlayerUids(reg)
        return {
          rank,
          team_name: reg.team_name || reg.captain_name || '',
          captain_name: names[0] || reg.captain_name || '',
          captain_uid: uids[0] || reg.captain_free_fire_uid || '',
          kills: reg.kills || 0,
          points: defaultPoints,
          prize: defaultPrize,
          player_names: names,
          player_uids: uids,
        }
      }

      return {
        rank,
        team_name: '',
        captain_name: '',
        captain_uid: '',
        kills: 0,
        points: defaultPoints,
        prize: defaultPrize,
        player_names: ['', '', '', ''],
        player_uids: ['', '', '', ''],
      }
    }

    const t1 = t.top_3_teams?.find((x) => x.rank === 1)
    const t2 = t.top_3_teams?.find((x) => x.rank === 2)
    const t3 = t.top_3_teams?.find((x) => x.rank === 3)

    setTop1Team(prepTeam(1, 35, '₹5,000', regs[0], t1))
    setTop2Team(prepTeam(2, 25, '₹3,000', regs[1], t2))
    setTop3Team(prepTeam(3, 18, '₹2,000', regs[2], t3))
  }

  const handleAdminRegisterTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!adminRegTourneyId || !adminRegCaptainName.trim() || !adminRegCaptainUid.trim()) {
      showNotification('Please select a tournament and enter Captain Name & UID', 'error')
      return
    }

    const cleanCapUid = adminRegCaptainUid.trim().replace(/\D/g, '')
    if (!cleanCapUid) {
      showNotification('Captain Free Fire UID must contain numbers only.', 'error')
      return
    }

    const p2Name = adminRegP2Name.trim()
    const p2Uid = adminRegP2Uid.trim().replace(/\D/g, '')
    const p3Name = adminRegP3Name.trim()
    const p3Uid = adminRegP3Uid.trim().replace(/\D/g, '')
    const p4Name = adminRegP4Name.trim()
    const p4Uid = adminRegP4Uid.trim().replace(/\D/g, '')

    const teammateNames: string[] = []
    const teammateUids: string[] = []

    if (p2Name && p2Uid) {
      teammateNames.push(p2Name)
      teammateUids.push(p2Uid)
    }
    if (p3Name && p3Uid) {
      teammateNames.push(p3Name)
      teammateUids.push(p3Uid)
    }
    if (p4Name && p4Uid) {
      teammateNames.push(p4Name)
      teammateUids.push(p4Uid)
    }

    const res = await registerTournamentTeam({
      tournamentId: adminRegTourneyId,
      captainName: adminRegCaptainName.trim(),
      captainUid: cleanCapUid,
      phone: adminRegPhone.trim() || '+91 9000000000',
      teamName: adminRegTeamName.trim() || adminRegCaptainName.trim(),
      teammateNames,
      teammateUids,
      isAdmin: true,
    })

    if (res.success) {
      showNotification(`Team "${adminRegTeamName || adminRegCaptainName}" registered successfully by Admin!`)
      setAdminAddRegModalOpen(false)
      setAdminRegTeamName('')
      setAdminRegCaptainName('')
      setAdminRegCaptainUid('')
      setAdminRegPhone('')
      setAdminRegP2Name('')
      setAdminRegP2Uid('')
      setAdminRegP3Name('')
      setAdminRegP3Uid('')
      setAdminRegP4Name('')
      setAdminRegP4Uid('')

      if (finishingTourney) {
        const regs = await fetchTournamentRegistrationsForAdmin(finishingTourney.id)
        setFinishRegs(regs)
      }
      if (adminRegTourneyId) {
        const regs = await fetchTournamentRegistrationsForAdmin(adminRegTourneyId)
        setSelectedTourneyRegs(regs)
      }
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to register team', 'error')
    }
  }

  const handleDeleteReg = async (regId: string, tourneyId?: string) => {
    if (!confirm('Are you sure you want to delete this registered team?')) return

    const res = await deleteTournamentRegistration(regId)
    if (res.success) {
      showNotification('Registered team deleted successfully.')
      if (finishingTourney) {
        const regs = await fetchTournamentRegistrationsForAdmin(finishingTourney.id)
        setFinishRegs(regs)
      }
      if (tourneyId) {
        const regs = await fetchTournamentRegistrationsForAdmin(tourneyId)
        setSelectedTourneyRegs(regs)
      }
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to delete team', 'error')
    }
  }

  const handleOpenEditReg = (reg: TournamentRegistration) => {
    setEditingReg(reg)
  }

  const handleToggleEliminateReg = async (reg: TournamentRegistration, fallbackTourneyId?: string) => {
    const tourneyId = reg.tournament_id || fallbackTourneyId || selectedTourneyId || finishingTourney?.id || ''
    if (!tourneyId) return
    const teamLabel = reg.team_name || reg.captain_name || 'this team'
    const nextElim = !reg.is_eliminated

    if (
      !confirm(
        nextElim
          ? `Eliminate "${teamLabel}" from the tournament for violating rules?\n\nThis team will be marked ELIMINATED in red across the website and remaining teams will automatically re-arrange in the points table.`
          : `Restore "${teamLabel}" back to active competition?`
      )
    ) {
      return
    }

    const res = await setTournamentTeamEliminated({
      tournamentId: tourneyId,
      registrationId: reg.id,
      eliminated: nextElim,
      reason: 'Rule violation',
    })

    if (res.success) {
      showNotification(
        nextElim
          ? `"${teamLabel}" eliminated — remaining teams automatically re-arranged.`
          : `"${teamLabel}" restored to active competition.`
      )
      const regs = await fetchTournamentRegistrationsForAdmin(tourneyId)
      setSelectedTourneyRegs(regs)
      if (finishingTourney?.id === tourneyId) {
        setFinishRegs(regs)
      }
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to update elimination status.', 'error')
    }
  }

  const handleEditedRegSaved = async (
    updatedReg: TournamentRegistration,
    oldHints: { oldTeamName: string; oldCaptainUid: string }
  ) => {
    const nextDisplayTeamName = updatedReg.team_name || updatedReg.captain_name || ''
    const nextCapName = updatedReg.captain_name || ''
    const nextCapUid = updatedReg.captain_free_fire_uid || ''
    const nextNames = [
      nextCapName,
      updatedReg.teammate_names?.[0] || '',
      updatedReg.teammate_names?.[1] || '',
      updatedReg.teammate_names?.[2] || '',
    ]
    const nextUids = [
      nextCapUid,
      updatedReg.teammate_uids?.[0] || '',
      updatedReg.teammate_uids?.[1] || '',
      updatedReg.teammate_uids?.[2] || '',
    ]

    const syncTopSlot = (slot: TopTeamDetail): TopTeamDetail => {
      const slotTeamLower = (slot.team_name || '').trim().toLowerCase()
      const slotCapUidLower = (slot.captain_uid || '').trim().toLowerCase()
      const matches =
        (oldHints.oldTeamName && slotTeamLower === oldHints.oldTeamName) ||
        (oldHints.oldCaptainUid && slotCapUidLower === oldHints.oldCaptainUid)
      if (!matches) return slot
      return {
        ...slot,
        team_name: nextDisplayTeamName,
        captain_name: nextCapName,
        captain_uid: nextCapUid,
        player_names: nextNames,
        player_uids: nextUids,
      }
    }

    setTop1Team((prev) => syncTopSlot(prev))
    setTop2Team((prev) => syncTopSlot(prev))
    setTop3Team((prev) => syncTopSlot(prev))
    setEditingReg(null)

    const targetTourneyId =
      updatedReg.tournament_id || selectedTourneyId || finishingTourney?.id || ''
    if (targetTourneyId) {
      const refreshedRegs = await fetchTournamentRegistrationsForAdmin(targetTourneyId)
      setSelectedTourneyRegs(refreshedRegs)
      if (finishingTourney?.id === targetTourneyId) {
        setFinishRegs(refreshedRegs)
      }
    }
    loadAllAdminData()
  }

  const handleSubmitFinishTournament = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!finishingTourney) return

    if (adminAudioElement) {
      adminAudioElement.pause()
      setAdminAudioElement(null)
      setAdminAudioTesting(false)
    }

    const cleanTeam = (item: TopTeamDetail): TopTeamDetail => {
      const names = (item.player_names || []).map((n) => n.trim())
      const uids = (item.player_uids || []).map((u) => u.trim())
      while (names.length < 4) names.push('')
      while (uids.length < 4) uids.push('')
      return {
        ...item,
        team_name: item.team_name.trim(),
        captain_name: names[0] || item.captain_name.trim(),
        captain_uid: uids[0] || item.captain_uid?.trim() || '',
        player_names: names.slice(0, 4),
        player_uids: uids.slice(0, 4),
      }
    }

    const top3Payload: TopTeamDetail[] = [
      cleanTeam(top1Team),
      cleanTeam(top2Team),
      cleanTeam(top3Team),
    ].filter((item) => item.team_name.trim() !== '')

    const res = await updateTournamentTop3AndResults(
      finishingTourney.id,
      top3Payload,
      'completed',
      {
        championsImageUrl: finishChampionsImageUrl.trim(),
        resultsBgmUrl: finishResultsBgmUrl.trim(),
      }
    )
    if (!res.success) {
      showNotification(res.error || 'Failed to save tournament results', 'error')
      return
    }

    showNotification(`Tournament Results & Top 3 teams saved and published successfully!`)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('tournaments_updated'))
    }
    setFinishingTourney(null)
    loadAllAdminData()
  }

  const handleDeleteTournament = async (id: string) => {
    const { error } = await supabase.from('tournaments').delete().eq('id', id)
    if (!error) {
      showNotification('Tournament deleted.')
      loadAllAdminData()
    }
  }

  const handleArchiveTournament = async (tournamentId: string, title?: string) => {
    setArchivingTourneyId(tournamentId)
    const res = await archiveCompletedTournament(tournamentId)
    setArchivingTourneyId(null)
    if (res.success) {
      showNotification(`Archived "${title || res.archive?.title || 'Tournament'}" (${res.archive?.slots_filled || 0} teams saved separately).`)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tournaments_updated'))
      }
      await Promise.all([loadAllAdminData(), loadHonorsData()])
    } else {
      showNotification(res.error || 'Failed to archive tournament', 'error')
    }
  }

  const handleArchiveAllCompleted = async () => {
    setArchivingTourneyId('all')
    const res = await archiveAllCompletedTournaments()
    setArchivingTourneyId(null)
    if (res.success) {
      showNotification(`Archived ${res.count} completed tournament(s) separately!`)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tournaments_updated'))
      }
      await Promise.all([loadAllAdminData(), loadHonorsData()])
    } else {
      showNotification(res.error || 'Failed to archive completed tournaments', 'error')
    }
  }

  const handlePurgeNonAdminUsers = async () => {
    if (
      !confirm(
        `This will:\n1. Save separate permanent archives of all finished tournaments (Season 1, Season 2, etc.) with all teams & podiums.\n2. Delete ALL ${userCleanupStats.nonAdminProfiles} non-admin / dummy user accounts from the application while keeping Admin accounts untouched.\n\nProceed?`
      )
    ) {
      return
    }
    setPurgingUsers(true)
    const res = await purgeNonAdminUsers()
    setPurgingUsers(false)
    if (res.success) {
      showNotification(
        `Done! Archived ${res.archivedTournaments} tournament(s), deleted ${res.deletedProfiles} profile(s) & ${res.deletedAuthUsers} auth account(s), preserved ${res.preservedAdmins} admin(s).`
      )
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tournaments_updated'))
      }
      await Promise.all([loadAllAdminData(), loadHonorsData()])
    } else {
      showNotification(res.error || 'Failed to clean up non-admin users', 'error')
    }
  }

  const handleFactoryReset = async () => {
    if (
      !confirm(
        'WARNING: This will PERMANENTLY delete ALL tournaments, tournament results, archives, leaderboard honors, achievements, guild members, uploaded player images, and ALL non-admin user accounts & UIDs.\n\nOnly Admin login accounts will be preserved.\n\nProceed with full reset?'
      )
    ) {
      return
    }
    setResettingAllData(true)
    const res = await factoryResetKeepAdmin()
    setResettingAllData(false)
    if (res.success) {
      showNotification(
        `Factory reset complete! Deleted ${res.deletedProfiles ?? 0} profile(s), ${res.deletedAuthUsers ?? 0} auth user(s), and ${res.deletedStorageObjects ?? 0} storage file(s). Kept ${res.preservedAdmins ?? 1} admin login.`
      )
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tournaments_updated'))
        window.dispatchEvent(new Event('site_settings_updated'))
      }
      await Promise.all([loadAllAdminData(), loadHonorsData()])
    } else {
      showNotification(res.error || 'Factory reset failed', 'error')
    }
  }

  const handleViewRegistrations = async (t: Tournament) => {
    setSelectedTourneyTitle(t.title)
    setSelectedTourneyId(t.id)
    setRegModalSearch('')
    const regs = await fetchTournamentRegistrationsForAdmin(t.id)
    setSelectedTourneyRegs(regs)
    setShowRegModal(true)
  }

  const handleSaveResults = async (regId: string, placement: number, kills: number) => {
    await saveMatchResults(regId, placement, kills)
    if (finishingTourney) {
      const regs = await fetchTournamentRegistrationsForAdmin(finishingTourney.id)
      setSelectedTourneyRegs(regs)
    }
  }

  // ==========================================
  // 3. LEADERBOARD HANDLERS (Add & Edit)
  // ==========================================
  const handleAddLbSection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSecName) return

    const slug = newSecName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
    const res = await createLeaderboardSection({
      name: newSecName,
      slug,
      icon_name: 'Trophy',
      description: newSecDesc,
      display_order: lbSections.length + 1,
      is_active: true,
    })

    if (res.success) {
      showNotification('Leaderboard section created!')
      setNewSecName('')
      setNewSecDesc('')
      loadAllAdminData()
    }
  }

  const handleSaveEditedLbSection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSec) return

    const res = await updateLeaderboardSection(editingSec.id, {
      name: editingSec.name,
      description: editingSec.description,
    })

    if (res.success) {
      showNotification('Leaderboard section updated!')
      setEditingSec(null)
      loadAllAdminData()
    }
  }

  // ==========================================
  // 4. ELITE ARMY GUILD HANDLERS (Add & Edit)
  // ==========================================
  const handleSelectRegisteredPlayer = (playerId: string) => {
    setSelectedPlayerId(playerId)
    if (!playerId) return
    const sel = registeredPlayers.find((p) => p.id === playerId)
    if (sel) {
      setNewMemberUid(sel.free_fire_uid || '')
      setNewMemberName(sel.ign || sel.username || '')
    }
  }

  const handleGuildUidChange = (uidVal: string) => {
    const prevSelected = registeredPlayers.find((p) => p.id === selectedPlayerId)
    setNewMemberUid(uidVal)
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
      if (!newMemberName.trim() || (prevSelected && newMemberName.trim() === (prevSelected.ign || prevSelected.username || '').trim())) {
        setNewMemberName(matched.ign || matched.username || '')
      }
    } else if (prevSelected && prevSelected.free_fire_uid?.trim() && prevSelected.free_fire_uid.trim() !== trimmed) {
      setSelectedPlayerId('')
    }
  }

  const handleSelectGuild = async (targetGuildId: string) => {
    setSelectedGuildId(targetGuildId)
    const guildRes = await fetchGuildWithMembers(targetGuildId)
    setGuildInfo(guildRes.guild)
    setGuildMembers(guildRes.members)
    setNewMemberRanking(String((guildRes.members?.length || 0) + 1))
    const hofList = await fetchGuildHallOfFame(targetGuildId)
    setGuildHallOfFame(hofList)
  }

  const handleCreateGuild = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGuildName.trim()) {
      showNotification('Please enter a guild name!', 'error')
      return
    }
    setCreatingGuild(true)
    const res = await createGuild({
      name: newGuildName.trim(),
      description: newGuildDesc.trim(),
      glory_points: parseInt(newGuildGlory) || 0,
    })
    setCreatingGuild(false)
    if (res.success && res.guild) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(`Guild "${res.guild.name}" created successfully!`)
      setNewGuildName('')
      setNewGuildDesc('')
      setNewGuildGlory('0')
      setShowCreateGuildModal(false)
      const updatedList = await fetchAllGuilds()
      setAllGuilds(updatedList)
      await handleSelectGuild(res.guild.id)
    } else {
      showNotification(res.error || 'Failed to create guild', 'error')
    }
  }

  const handleOpenEditGuild = () => {
    if (!guildInfo) return
    setEditGuildName(guildInfo.name || '')
    setEditGuildDesc(guildInfo.description || '')
    setEditGuildGlory(String(guildInfo.glory_points || 0))
    setShowEditGuildModal(true)
  }

  const handleSaveGuildDetails = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!guildInfo) return
    if (!editGuildName.trim()) {
      showNotification('Guild name is required!', 'error')
      return
    }
    setSavingGuild(true)
    const res = await updateGuild(guildInfo.id, {
      name: editGuildName.trim(),
      description: editGuildDesc.trim(),
      glory_points: parseInt(editGuildGlory) || 0,
    })
    setSavingGuild(false)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification('Guild details updated!')
      setShowEditGuildModal(false)
      const updatedList = await fetchAllGuilds()
      setAllGuilds(updatedList)
      await handleSelectGuild(guildInfo.id)
    } else {
      showNotification(res.error || 'Failed to update guild', 'error')
    }
  }

  const handleDeleteGuild = async (targetId: string, targetName: string) => {
    if (allGuilds.length <= 1) {
      showNotification('Cannot delete the last remaining guild.', 'error')
      return
    }
    if (!confirm(`Are you sure you want to delete guild "${targetName}" and all its members? This cannot be undone.`)) {
      return
    }
    const res = await deleteGuild(targetId)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(`Guild "${targetName}" deleted.`)
      const updatedList = await fetchAllGuilds()
      setAllGuilds(updatedList)
      const nextId = updatedList[0]?.id || ''
      await handleSelectGuild(nextId)
    } else {
      showNotification(res.error || 'Failed to delete guild', 'error')
    }
  }

  const handleAddGuildPlayer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!guildInfo) {
      showNotification('Guild record not loaded yet. Please wait or refresh.', 'error')
      return
    }
    if (!selectedPlayerId && !newMemberUid.trim()) {
      showNotification('Please select a registered player or enter a Free Fire UID!', 'error')
      return
    }
    if (!newMemberName.trim()) {
      showNotification('Please enter the Name of the Player!', 'error')
      return
    }

    setAddingGuildMember(true)
    const res = await addOrRegisterGuildMember({
      guildId: guildInfo.id,
      selectedPlayerId,
      uid: newMemberUid,
      playerName: newMemberName,
      role: newMemberRank as any,
      glory: parseInt(newMemberGlory) || 1000,
      ranking: parseInt(newMemberRanking) || (guildMembers.length + 1),
      kills: 0,
    })
    setAddingGuildMember(false)

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(
        res.wasNewlyRegistered
          ? `UID ${newMemberUid.trim()} registered as ${res.playerName || newMemberName.trim()} and added to ${guildInfo.name}!`
          : `Player ${res.playerName || newMemberName.trim()} added to ${guildInfo.name}!`
      )
      setSelectedPlayerId('')
      setPlayerSearchQuery('')
      setNewMemberUid('')
      setNewMemberName('')
      setNewMemberGlory('1000')
      await handleSelectGuild(guildInfo.id)
      const updatedList = await fetchAllGuilds()
      setAllGuilds(updatedList)
    } else {
      showNotification(res.error || 'Failed to add player to guild', 'error')
    }
  }

  const handleSaveEditedMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingMember) return

    const res = await updateGuildMemberDetails(editingMember.id, {
      role: editingMember.guild_role,
      glory: parseInt(String(editingMember.glory_contributed)) || 0,
      ranking: parseInt(String(editingMember.ranking)) || 1,
      kills: parseInt(String(editingMember.kills)) || 0,
      userId: editingMember.user_id,
      playerName: editingMember.player_name,
    })

    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification('Guild player details updated!')
      setEditingMember(null)
      if (guildInfo?.id) await handleSelectGuild(guildInfo.id)
    } else {
      showNotification(res.error || 'Failed to update member', 'error')
    }
  }

  const handleDeleteGuildPlayer = async (memberId: string, userId?: string) => {
    if (!confirm(`Are you sure you want to remove this player from ${guildInfo?.name || 'this guild'}?`)) return
    const res = await deleteGuildMember(memberId, userId, guildInfo?.id)
    if (res.success) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated'))
      }
      showNotification(`Player removed from ${guildInfo?.name || 'guild'} and roster rankings re-arranged.`)
      if (guildInfo?.id) {
        await handleSelectGuild(guildInfo.id)
        const updatedList = await fetchAllGuilds()
        setAllGuilds(updatedList)
      }
    } else {
      showNotification(res.error || 'Failed to remove player', 'error')
    }
  }

  // ==========================================
  // 5. ACHIEVEMENTS HANDLERS (Add & Edit)
  // ==========================================
  const handleAddAchievement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!achTitle) return

    const res = await upsertAchievement({
      name: achTitle,
      description: achDesc || achTitle || 'Achievement reward card',
      icon_url: achBadge || undefined,
      player_name: achPlayerName || undefined,
      player_uid: achPlayerUid || undefined,
      avatar_url: achPlayerAvatar || undefined,
      achievement_type: 'tournament',
      xp_reward: parseInt(achXp) || 500,
      rarity: 'EPIC',
      is_active: true,
    })

    if (res.success) {
      showNotification('Achievement Card created!')
      setAchTitle('')
      setAchPlayerName('')
      setAchPlayerUid('')
      setAchPlayerAvatar('')
      setAchDesc('')
      setAchBadge('')
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to create Achievement Card', 'error')
    }
  }

  const handleSaveEditedAchievement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAch) return

    const res = await upsertAchievement({
      id: editingAch.id,
      name: editingAch.name,
      description: editingAch.description || editingAch.name || 'Achievement card',
      icon_url: editingAch.icon_url,
      player_name: editingAch.player_name || undefined,
      player_uid: editingAch.player_uid || undefined,
      xp_reward: editingAch.xp_reward || 500,
      rarity: editingAch.rarity || 'EPIC',
    })

    if (res.success) {
      showNotification('Achievement Card updated!')
      setEditingAch(null)
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to update Achievement Card', 'error')
    }
  }

  const handleDeleteAchievement = async (id: string) => {
    const res = await deleteAchievement(id)
    if (res.success) {
      showNotification('Achievement Card deleted.')
      loadAllAdminData()
    } else {
      showNotification(res.error || 'Failed to delete Achievement Card', 'error')
    }
  }

  // 6. Clips
  const handleModerateClip = async (clipId: string, status: 'approved' | 'rejected') => {
    const res = await moderateClipStatus(clipId, status)
    if (res.success) {
      showNotification(`Clip ${status}!`)
      loadAllAdminData()
    }
  }

  const adminTabs = [
    { id: 'HOME_CMS', label: 'Home CMS', icon: Home },
    {
      id: 'TOURNAMENTS',
      label: `Tournaments${showLiveSection ? ' · Live' : ''}`,
      icon: Trophy,
    },
    {
      id: 'PLAYERS',
      label: 'Players',
      icon: Users,
      count: playersList.length,
    },
    { id: 'ANNOUNCEMENTS', label: 'ANNOUNCEMENTS', icon: Megaphone },
    { id: 'LEADERBOARD', label: 'Leaderboard', icon: Layers },
    {
      id: 'GUILD',
      label: `Guilds (Create & Manage)${!showGuildSection ? ' · Hidden' : ''}`,
      icon: ShieldCheck,
    },
    { id: 'ACHIEVEMENTS', label: 'Achievements', icon: Award },
    {
      id: 'CLIPS',
      label: 'Clips',
      icon: Video,
      count: pendingClips.length,
    },
  ]

  const activeTabMeta = adminTabs.find((t) => t.id === activeTab) || adminTabs[0]
  const ActiveTabIcon = activeTabMeta.icon

  const tabDescriptions: Record<string, string> = {
    HOME_CMS: 'Manage hero banners, showcase carousels, and featured arena match sliders.',
    TOURNAMENTS: 'Create tournaments, manage registrations, publish results, and control live streams.',
    PLAYERS: 'Inspect registered accounts, verify UIDs, manage roles, and track player activity.',
    ANNOUNCEMENTS: 'Run league spin wheels, pairings, playoff brackets, and season announcements.',
    LEADERBOARD: 'Curate Gun Gods & Movement Gods honors and monitor login streak rankings.',
    GUILD: 'Create and manage competitive guilds, member rosters, glory points, and Hall of Fame.',
    ACHIEVEMENTS: 'Award verified community badges, titles, and XP milestones.',
    CLIPS: 'Review, approve, or reject player-submitted highlight clips.',
  }

  return (
    <div className="admin-dashboard-root fixed inset-0 z-[110] flex flex-col overflow-hidden bg-[#eef1f6] text-ink">
      <div className="relative flex h-full w-full flex-col overflow-hidden">
        {/* Top Command Header */}
        <header className="relative flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0d1117] px-4 text-white shadow-md sm:h-[72px] sm:px-6">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#ed1c24] via-[#2b59ff] to-[#ed1c24] opacity-80" />
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#ed1c24] to-[#990b12] text-white shadow-[0_0_20px_rgba(237,28,36,0.45)]">
              <ShieldCheck size={20} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-sans text-base font-black italic uppercase tracking-tight text-white sm:text-xl">
                  ELITE ಕನ್ನಡಿಗ <span className="text-[#ff4d5a]">CONTROL CENTER</span>
                </h1>
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 sm:inline-flex">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Live System
                </span>
              </div>
              <p className="hidden truncate text-xs font-medium text-slate-400 sm:block">
                Esports operations, tournaments, players, guilds &amp; live broadcasts
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="hidden rounded-lg border border-blue-400/30 bg-[#2b59ff]/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-blue-300 md:inline-flex">
              Admin Access
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-red-200 transition-all hover:bg-[#ed1c24] hover:text-white"
            >
              <LogOut size={14} />
              <span>Logout</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
              aria-label="Close dashboard"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Global alert */}
        {msg && (
          <div
            className={`shrink-0 border-b border-white/10 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider sm:px-6 ${msg.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-[#ed1c24] text-white'
              }`}
            role="status"
          >
            {msg.text}
          </div>
        )}

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Dark Command Sidebar */}
          <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#11161f] text-white xl:flex 2xl:w-72">
            <div className="flex-1 overflow-y-auto p-3.5">
              <p className="mb-2.5 border-b border-white/10 px-2.5 pb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                Command Modules
              </p>
              <nav className="space-y-1.5" aria-label="Admin sections">
                {adminTabs.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as TabType)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold uppercase tracking-[0.05em] transition-all ${isActive
                        ? 'bg-gradient-to-r from-[#ed1c24] to-[#b91c1c] text-white shadow-[0_4px_14px_rgba(237,28,36,0.35)]'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                    >
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${isActive ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-400'
                          }`}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="truncate">{tab.label}</span>
                      {'count' in tab && tab.count ? (
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums ${isActive
                            ? 'bg-white text-[#b91c1c]'
                            : 'bg-[#ed1c24]/90 text-white'
                            }`}
                        >
                          {tab.count}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </nav>
            </div>
            <div className="border-t border-white/10 bg-[#0d1117]/70 p-3.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-200">
                    Admin Online
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-200 transition-colors hover:bg-[#ed1c24] hover:text-white"
                >
                  <LogOut size={11} />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {/* Mobile / tablet tabs */}
            <div className="relative shrink-0 border-b border-white/10 bg-[#11161f] xl:hidden">
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2">
                {adminTabs.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as TabType)}
                      className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-[0.05em] transition-all ${isActive
                        ? 'bg-gradient-to-r from-[#ed1c24] to-[#b91c1c] text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                    >
                      <Icon size={13} />
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Main content */}
            <main className="flex-1 overflow-y-auto bg-[#eef1f6] p-4 sm:p-6 2xl:p-8">
              <div className="mx-auto w-full max-w-[1600px] space-y-6">
                {/* Active Module Hero Banner */}
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-[#0d1117] via-[#171d2b] to-[#2b1017] p-5 text-white shadow-lg sm:p-6">
                  <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#ed1c24]/20 blur-2xl" />
                  <div className="pointer-events-none absolute bottom-0 left-1/3 h-24 w-48 rounded-full bg-[#2b59ff]/15 blur-2xl" />
                  <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3.5 sm:items-center">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-gradient-to-br from-[#ed1c24] to-[#990b12] text-white shadow-md">
                        <ActiveTabIcon size={22} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ff6b76]">
                          Active Control Module
                        </p>
                        <h2 className="mt-0.5 truncate font-sans text-xl font-black italic uppercase tracking-tight text-white sm:text-2xl">
                          {activeTabMeta.label}
                        </h2>
                        <p className="mt-0.5 text-xs font-medium text-slate-300 sm:text-sm">
                          {tabDescriptions[activeTab] || 'Manage platform operations and live content.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        Synced Live
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4 KPI Stat Cards */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4">
                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md sm:p-5">
                    <span className="absolute inset-x-0 top-0 h-1 bg-[#2b59ff]" />
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500">
                        Registered Players
                      </p>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2b59ff]">
                        <Users size={17} />
                      </span>
                    </div>
                    <p className="mt-2 font-sans text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                      {playersList.length}
                    </p>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md sm:p-5">
                    <span className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500">
                        Tournaments
                      </p>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                        <Trophy size={17} />
                      </span>
                    </div>
                    <p className="mt-2 font-sans text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                      {tournaments.length}
                    </p>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md sm:p-5">
                    <span className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500">
                        Guilds Managed
                      </p>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                        <ShieldCheck size={17} />
                      </span>
                    </div>
                    <p className="mt-2 font-sans text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                      {allGuilds.length}
                    </p>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md sm:p-5">
                    <span className="absolute inset-x-0 top-0 h-1 bg-[#ed1c24]" />
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500">
                        Pending Clips
                      </p>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-50 text-[#ed1c24]">
                        <Video size={17} />
                      </span>
                    </div>
                    <p className="mt-2 font-sans text-2xl font-black tracking-tight text-[#ed1c24] tabular-nums sm:text-3xl">
                      {pendingClips.length}
                    </p>
                  </div>
                </div>
                {/* ============================================================ */}
                {/* 1. HOME CMS TAB */}
                {/* ============================================================ */}
                {activeTab === 'HOME_CMS' && (
                  <div className="space-y-6">
                    {/* Section 1: Home Top Banners */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                      <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#ed1c24] text-xs font-black text-white">
                          01
                        </span>
                        <div>
                          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                            Home Top Banners
                          </h3>
                          <p className="text-xs text-slate-500">
                            Full-width 2:1 championship &amp; event carousel at the top of the Home screen
                          </p>
                        </div>
                      </div>
                      <HomeBannersManager onNotify={showNotification} />
                    </div>

                    {/* Section 2: Hero Showcase Carousel (Right-side sculpted frame) */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                      <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#2b59ff] text-xs font-black text-white">
                          02
                        </span>
                        <div>
                          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                            Hero Showcase Carousel
                          </h3>
                          <p className="text-xs text-slate-500">
                            Right-side sculpted hero frame showcase on the Home landing section
                          </p>
                        </div>
                      </div>
                      <HeroShowcaseManager onNotify={showNotification} />
                    </div>

                    {/* Section 3: Featured Arena Match Slider (16:9) */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                      <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-900 text-xs font-black text-white">
                          03
                        </span>
                        <div>
                          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                            Featured Arena Match Slider
                          </h3>
                          <p className="text-xs text-slate-500">
                            16:9 featured tournament match spotlight below the hero section
                          </p>
                        </div>
                      </div>
                      <FeaturedArenaManager onNotify={showNotification} />
                    </div>

                    {/* Section 3: Home Cards & Stats */}
                    <div className="space-y-6 border-t-2 border-ink pt-8">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-ink">
                          Home Cards &amp; Stats
                        </h3>
                        <span className="badge">Dynamic Metrics</span>
                      </div>

                      {/* Add Card Form */}
                      <div className="space-y-4 border border-ink bg-surface p-4 sm:p-6">
                        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                          <Plus size={14} className="text-brand-red" /> Add home card / stat
                        </h4>
                        <form onSubmit={handleAddHomeCard} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                              Title / name
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. TOURNAMENT POOL"
                              value={newCardTitle}
                              onChange={(e) => setNewCardTitle(e.target.value)}
                              className="field"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                              Stat number / value
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. ₹5,00,000+"
                              value={newCardNumber}
                              onChange={(e) => setNewCardNumber(e.target.value)}
                              className="field"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                              Subtitle / label
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. PRIZES DISTRIBUTED"
                              value={newCardLabel}
                              onChange={(e) => setNewCardLabel(e.target.value)}
                              className="field"
                            />
                          </div>
                          <div className="flex items-end">
                            <button type="submit" className="btn-primary w-full">
                              Add card to home
                            </button>
                          </div>
                        </form>
                      </div>

                      {/* Existing Home Cards List with Edit Capability */}
                      <div>
                        <h4 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-muted">
                          Existing home cards &amp; stats ({homeCards.length})
                        </h4>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {homeCards.map((c) => (
                            <div key={c.id} className="relative flex items-start justify-between border border-ink bg-paper p-5">
                              <div>
                                <p className="font-display text-2xl tracking-wide text-ink">{c.stat_number || c.title}</p>
                                <p className="mt-1 text-xs font-bold text-muted">{c.stat_label || c.subtitle}</p>
                                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.1em] text-cobalt">
                                  Section: {c.section}
                                </p>
                              </div>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingHomeCard(c)}
                                  className="grid h-8 w-8 place-items-center border border-rule text-muted transition-colors hover:border-ink hover:bg-surface hover:text-ink"
                                  title="Edit Card"
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteHomeCard(c.id)}
                                  className="grid h-8 w-8 place-items-center border border-rule text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                                  title="Delete Card"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* 2. TOURNAMENTS TAB */}
                {/* ============================================================ */}
                {activeTab === 'TOURNAMENTS' && (
                  <div className="space-y-6">
                    {/* User Dashboard Live Section Toggle Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-ink border-l-4 border-l-brand-red bg-surface p-5">
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`h-3 w-3 shrink-0 ${showLiveSection ? 'bg-brand-red' : 'border border-ink bg-paper'
                            }`}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-sans text-sm font-bold uppercase tracking-wider text-ink">
                              User Dashboard Live Section
                            </h4>
                            <span className={`badge ${showLiveSection ? 'badge-brand' : 'badge-ink'}`}>
                              {showLiveSection ? 'Visible to users' : 'Hidden from users'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            When enabled, users will see the LIVE ARENA tab in their dashboard displaying the real-time points table and open registrations.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {tournaments.length > 0 && (
                          <select
                            value={liveTourneyId}
                            onChange={(e) => handleSetLiveTournament(e.target.value)}
                            className="field !w-auto text-xs font-bold"
                            title="Featured Tournament for Live Section"
                          >
                            <option value="">Auto-Detect Active Tournament</option>
                            {tournaments.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.title} ({t.status})
                              </option>
                            ))}
                          </select>
                        )}

                        <button
                          type="button"
                          onClick={handleToggleLiveSection}
                          className={showLiveSection ? 'btn-danger btn-sm' : 'btn-primary btn-sm'}
                        >
                          {showLiveSection ? 'Hide live section' : 'Show live section'}
                        </button>
                      </div>
                    </div>

                    {/* Create Tournament Form */}
                    <form onSubmit={handleCreateTournament} className="space-y-4 border border-ink bg-surface p-5">
                      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                        <Plus size={14} className="text-brand-red" /> Announce new tournament
                      </h4>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Tournament title *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. ELITE CHAMPIONSHIP S4"
                            value={newTourneyTitle}
                            onChange={(e) => setNewTourneyTitle(e.target.value)}
                            className="field"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Game mode *
                          </label>
                          <select
                            value={newTourneyMode}
                            onChange={(e) => setNewTourneyMode(e.target.value)}
                            className="field text-xs"
                          >
                            <option value="CS SQUAD BATTLE">1. CS SQUAD BATTLE (Clash Squad)</option>
                            <option value="BR SQUAD BATTLE">2. BR SQUAD BATTLE (Battle Royale)</option>
                            <option value="BR SOLO">BR SOLO</option>
                            <option value="DUO DEATHMATCH">DUO DEATHMATCH</option>
                            <option value="GUILD VS GUILD">GUILD VS GUILD</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Prize pool / offers *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. ₹10,000 OR Free Channel Membership"
                            value={customPrizeText}
                            onChange={(e) => setCustomPrizeText(e.target.value)}
                            className="field"
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-brand-red">
                            REGISTRATION CLOSE DATE &amp; TIME
                          </label>
                          <input
                            type="datetime-local"
                            value={regCloseDate}
                            onChange={(e) => setRegCloseDate(e.target.value)}
                            className="field text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-ink">
                            TOURNAMENT START DATE &amp; TIME
                          </label>
                          <input
                            type="datetime-local"
                            value={tourneyStartDate}
                            onChange={(e) => setTourneyStartDate(e.target.value)}
                            className="field text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                          Tournament card image (optional)
                        </label>
                        <div className="flex flex-col gap-3 border border-rule bg-paper p-3 sm:flex-row sm:items-center">
                          <label className="btn-secondary btn-sm shrink-0 cursor-pointer">
                            <Upload size={14} />
                            <span>{uploadingTourneyBanner ? 'Uploading...' : 'Upload image'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingTourneyBanner}
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) handleTournamentBannerUpload(file, 'create')
                                e.target.value = ''
                              }}
                            />
                          </label>
                          <input
                            type="text"
                            placeholder="Or paste image URL (e.g. /uploads/images/...)"
                            value={newTourneyBannerUrl}
                            onChange={(e) => setNewTourneyBannerUrl(e.target.value)}
                            className="field text-xs"
                          />
                          {newTourneyBannerUrl && (
                            <div className="flex shrink-0 items-center gap-2">
                              <img
                                src={newTourneyBannerUrl}
                                alt="Card preview"
                                className="aspect-video w-28 border border-ink object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setNewTourneyBannerUrl('')}
                                className="btn-ghost btn-icon !h-8 !w-8 text-brand-red"
                                title="Remove image"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                          Tournament rules
                        </label>
                        <textarea
                          rows={3}
                          value={rulesText}
                          onChange={(e) => setRulesText(e.target.value)}
                          className="field min-h-[88px] py-2.5 text-xs"
                        />
                      </div>

                      <button type="submit" className="btn-primary">
                        Publish tournament
                      </button>
                    </form>

                    {/* Tournament List */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                        Existing tournaments ({tournaments.length})
                      </h4>
                      {tournaments.map((t) => (
                        <div
                          key={t.id}
                          className="flex flex-col gap-4 border border-ink bg-paper p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h5 className="font-sans text-lg font-bold text-ink">{t.title}</h5>
                              <span
                                className={`badge ${t.status === 'registration_open'
                                  ? 'badge-cobalt'
                                  : 'badge-brand'
                                  }`}
                              >
                                {t.status.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-muted">
                              Mode: <strong className="text-ink">{t.game_mode}</strong> • Prize:{' '}
                              <strong className="text-brand-red">{t.prize_pool}</strong> • Registered:{' '}
                              <strong className="text-cobalt">{t.slots_filled || 0} / {t.max_slots} TEAMS</strong>
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                              <span>Reg Closes: {t.registration_end ? new Date(t.registration_end).toLocaleString() : 'Open until full'}</span>
                              <span>• Starts: {new Date(t.tournament_start).toLocaleString()}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setRulesModalTourney(t)}
                              className="btn-secondary btn-sm"
                            >
                              <FileText size={13} /> See rules
                            </button>

                            <button
                              type="button"
                              onClick={() => handleViewRegistrations(t)}
                              className="btn-secondary btn-sm"
                              title="View or Edit Registered Teams, Player Names & UIDs"
                            >
                              <Users size={13} /> View / edit regs ({t.slots_filled || 0})
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setAdminRegTourneyId(t.id)
                                setAdminAddRegModalOpen(true)
                              }}
                              className="btn-cobalt btn-sm"
                              title="Register team directly into this tournament even if registrations are closed"
                            >
                              <UserPlus size={13} /> + Register team
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditTournament(t)}
                              className="btn-secondary btn-sm"
                              title="Edit Tournament Card, Image, Dates & Rules"
                            >
                              <Edit2 size={13} /> Edit
                            </button>

                            {t.status === 'registration_open' ? (
                              <button
                                type="button"
                                onClick={() => handleCloseRegistration(t.id)}
                                className="btn-danger btn-sm"
                                title="Close public registration (sets status to FULL)"
                              >
                                <Lock size={13} /> Close reg
                              </button>
                            ) : t.status !== 'completed' ? (
                              <button
                                type="button"
                                onClick={() => handleReopenRegistration(t.id)}
                                className="btn-secondary btn-sm"
                                title="Re-open registrations for players"
                              >
                                <Unlock size={13} /> Re-open reg
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => handleOpenFinishModal(t)}
                              className={t.status === 'completed' ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                            >
                              {t.status === 'completed' ? (
                                <>
                                  <Trophy size={13} /> Edit results &amp; top 3
                                </>
                              ) : (
                                <>
                                  <Flag size={13} /> Finish &amp; set top 3
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteTournament(t.id)}
                              className="btn-danger btn-icon !h-9 !w-9"
                              title="Delete Tournament"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Completed Tournament Separate Archives & Non-Admin User Cleanup */}
                    <div className="space-y-5 border border-ink bg-surface p-5">
                      <div className="flex flex-col gap-3 border-b border-rule pb-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-red">
                            <Archive size={15} /> Finished tournament archives &amp; user cleanup
                          </h4>
                          <p className="mt-1 text-xs text-muted">
                            Finished tournaments (Season 1, Season 2, etc.) are stored separately with all teams, Top 3 podiums, media &amp; standings so user results never break when cleaning dummy user accounts.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={archivingTourneyId !== null}
                          onClick={handleArchiveAllCompleted}
                          className="btn-secondary btn-sm shrink-0"
                        >
                          <RefreshCw size={13} className={archivingTourneyId === 'all' ? 'animate-spin' : ''} />
                          {archivingTourneyId === 'all' ? 'Archiving...' : 'Archive all finished'}
                        </button>
                      </div>

                      {/* Archived Finished Tournaments List */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold uppercase text-muted">
                          <span>Separately archived finished tournaments ({tournamentArchives.length})</span>
                          <span>
                            {tournaments.filter((t) => t.status === 'completed').length} completed total
                          </span>
                        </div>

                        {tournamentArchives.length === 0 ? (
                          <div className="border border-rule bg-paper p-4 text-xs text-muted">
                            No snapshots saved yet. Click <strong className="text-ink">ARCHIVE ALL FINISHED</strong> above or finish any tournament to store a separate permanent snapshot.
                          </div>
                        ) : (
                          <div className="grid gap-3 sm:grid-cols-2">
                            {tournamentArchives.map((arch) => (
                              <div
                                key={arch.tournament_id}
                                className="flex items-center justify-between gap-3 border border-ink bg-paper p-4"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-sans text-sm font-bold text-ink">
                                    {arch.title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-muted">
                                    <strong className="text-brand-red">{arch.slots_filled || arch.registrations_snapshot?.length || 0}</strong> teams saved •{' '}
                                    <strong className="text-ink">{arch.top_3_teams?.length || 0}</strong> podium squads
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-muted">
                                    Synced: {new Date(arch.updated_at || arch.archived_at).toLocaleString()}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={archivingTourneyId === arch.tournament_id}
                                  onClick={() => handleArchiveTournament(arch.tournament_id, arch.title)}
                                  className="btn-secondary btn-sm shrink-0"
                                >
                                  {archivingTourneyId === arch.tournament_id ? 'Syncing...' : 'Sync snapshot'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Purge Non-Admin Users Control */}
                      <div className="flex flex-col gap-3 border border-ink border-l-4 border-l-brand-red bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-brand-red">
                            Delete all non-admin / dummy users (safe mode)
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Registered profiles: <strong className="text-ink">{userCleanupStats.totalProfiles}</strong> •{' '}
                            Admins preserved: <strong className="text-ink">{userCleanupStats.adminProfiles}</strong> •{' '}
                            Non-admin profiles: <strong className="text-brand-red">{userCleanupStats.nonAdminProfiles}</strong> •{' '}
                            Leftover Leaderboard honors: <strong className="text-brand-red">{userCleanupStats.staleHonors}</strong> •{' '}
                            Leftover player achievements: <strong className="text-brand-red">{userCleanupStats.staleAchievements}</strong>
                          </p>
                          <p className="mt-1 text-[11px] text-muted">
                            Note: Execute <code className="text-ink">supabase/archive_tournaments_and_cleanup_users.sql</code> in the Supabase SQL Editor to snapshot completed tournaments as static data and purge all non-admin profiles, auth accounts, honors, and player achievement cards.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={
                            purgingUsers ||
                            (userCleanupStats.nonAdminProfiles === 0 &&
                              userCleanupStats.staleHonors === 0 &&
                              userCleanupStats.staleAchievements === 0)
                          }
                          onClick={handlePurgeNonAdminUsers}
                          className="btn-danger shrink-0"
                        >
                          <Trash2 size={14} />
                          {purgingUsers ? 'Cleaning users...' : 'Archive & purge non-admin users'}
                        </button>
                      </div>

                      {/* Full Factory Reset Control */}
                      <div className="flex flex-col gap-3 border border-ink border-l-4 border-l-brand-red bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-brand-red">
                            Full factory reset (delete all data — keep admin login only)
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Deletes all tournaments, tournament results, archives, honors, achievements, guild members, giveaways, Q&amp;A, clips, announcements, uploaded images, and all non-admin users &amp; UIDs while keeping your Admin login.
                          </p>
                          <p className="mt-1 text-[11px] text-muted">
                            Note: Execute <code className="text-ink">supabase/full_data_reset.sql</code> in the Supabase SQL Editor once to register and run the clean-slate reset.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={resettingAllData}
                          onClick={handleFactoryReset}
                          className="btn-danger shrink-0"
                        >
                          <Trash2 size={14} />
                          {resettingAllData ? 'Resetting all data...' : 'Factory reset all data'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* 2.5 PLAYERS TAB (ADMIN CREDENTIALS & ACCOUNT MANAGEMENT) */}
                {/* ============================================================ */}
                {activeTab === 'PLAYERS' && (
                  <div className="space-y-6">
                    {/* Header Banner */}
                    <div className="border border-ink border-l-4 border-l-brand-red bg-surface p-4 sm:p-6">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <span className="grid h-11 w-11 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
                            <Users size={20} />
                          </span>
                          <div className="min-w-0">
                            <h4 className="truncate font-sans text-lg font-bold uppercase tracking-tight text-ink sm:text-2xl">
                              Players &amp; credentials management
                            </h4>
                            <p className="mt-0.5 max-w-2xl text-xs text-muted">
                              View all registered player names, Free Fire UIDs, emails, and passwords.
                              Admin can directly view, update, or reset passwords and credentials here.
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-auto">
                          <button
                            type="button"
                            onClick={() => setShowClearCredentialsModal(true)}
                            className="btn-danger btn-sm"
                            title="Clear forgotten credentials from non-admin accounts so players can re-claim their UIDs"
                          >
                            <Unlock size={13} />
                            Clear emails
                          </button>
                          <button
                            type="button"
                            onClick={loadPlayersData}
                            disabled={loadingPlayers}
                            className="btn-secondary btn-sm shrink-0"
                          >
                            <RefreshCw size={13} className={loadingPlayers ? 'animate-spin text-brand-red' : ''} />
                            {loadingPlayers ? 'Refreshing...' : 'Refresh'}
                          </button>
                        </div>
                      </div>

                      {/* Stats Bar */}
                      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="border border-ink bg-paper p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Total Players</p>
                          <p className="mt-1 font-sans text-2xl font-bold text-brand-red tabular-nums">{playersList.length}</p>
                        </div>
                        <div className="border border-ink bg-paper p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Regular Users</p>
                          <p className="mt-1 font-sans text-2xl font-bold text-ink tabular-nums">
                            {playersList.filter((p) => p.role !== 'admin').length}
                          </p>
                        </div>
                        <div className="border border-ink bg-paper p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Admins</p>
                          <p className="mt-1 font-sans text-2xl font-bold text-cobalt tabular-nums">
                            {playersList.filter((p) => p.role === 'admin').length}
                          </p>
                        </div>
                        <div className="border border-ink bg-paper p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Matching Filter</p>
                          <p className="mt-1 font-sans text-2xl font-bold text-ink tabular-nums">
                            {filteredPlayers.length}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Search & Filter Toolbar */}
                    <div className="flex flex-col gap-3 border border-ink bg-paper p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="relative max-w-md flex-1">
                        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                        <input
                          type="text"
                          value={accountSearchQuery}
                          onChange={(e) => setAccountSearchQuery(e.target.value)}
                          placeholder="Search player name, UID, email, real name..."
                          className="field pl-9 pr-9 text-xs"
                        />
                        {accountSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setAccountSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-muted">Role:</span>
                        {(['ALL', 'USER', 'ADMIN'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setPlayerRoleFilter(r)}
                            className={playerRoleFilter === r ? 'chip-active !min-h-8 !py-1 !text-xs' : 'chip !min-h-8 !py-1 !text-xs'}
                          >
                            {r === 'ALL' ? 'All' : r === 'USER' ? 'Players' : 'Admins'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Players Table / List */}
                    {loadingPlayers && playersList.length === 0 ? (
                      <div className="flex min-h-[220px] flex-col items-center justify-center border border-rule bg-surface p-8 text-center">
                        <RefreshCw size={24} className="animate-spin text-brand-red" />
                        <p className="mt-3 text-sm font-bold text-ink">Loading registered players...</p>
                      </div>
                    ) : filteredPlayers.length === 0 ? (
                      <div className="flex min-h-[220px] flex-col items-center justify-center border border-rule bg-surface p-8 text-center">
                        <Users size={28} className="text-muted" />
                        <p className="mt-3 text-sm font-bold text-ink">No players found</p>
                        <p className="mt-1 text-xs text-muted">
                          {accountSearchQuery
                            ? `No players matched "${accountSearchQuery}". Try clearing the search.`
                            : 'No player accounts currently registered in the database.'}
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* Mobile Compact Player Cards (< md) */}
                        <div className="space-y-2.5 md:hidden">
                          {filteredPlayers.map((player) => {
                            const isPwRevealed = Boolean(showPasswordMap[player.id])
                            const hasPw = Boolean(player.raw_password && player.raw_password.trim() !== '')

                            return (
                              <div key={player.id} className="space-y-2.5 border border-ink bg-paper p-3.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    {player.avatar_url ? (
                                      <img
                                        src={player.avatar_url}
                                        alt={player.ign}
                                        className="h-9 w-9 shrink-0 border border-ink object-cover"
                                      />
                                    ) : (
                                      <div className="grid h-9 w-9 shrink-0 place-items-center border border-ink bg-brand-red font-display text-xs text-paper">
                                        {(player.ign || 'P').slice(0, 2).toUpperCase()}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <strong className="truncate text-xs font-bold text-ink">{player.ign}</strong>
                                        <span className={`badge shrink-0 ${player.role === 'admin' ? 'badge-brand' : 'badge-ink'}`}>
                                          {player.role === 'admin' ? 'ADMIN' : 'PLAYER'}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 truncate text-[11px] text-muted">
                                        {player.player_id} • LVL {player.level || 1} ({player.total_xp?.toLocaleString() || 0} XP)
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditPlayer(player)}
                                      className="btn-secondary btn-sm !min-h-8 !px-2.5 !text-xs"
                                      title="Edit player credentials & details"
                                    >
                                      <Edit2 size={12} /> Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeletingPlayer(player)}
                                      className="btn-danger btn-icon !h-8 !w-8"
                                      title="Delete player account"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 gap-1.5 border border-rule bg-surface p-2.5 text-[11px]">
                                  <div className="flex min-w-0 items-center justify-between gap-2">
                                    <span className="shrink-0 text-muted">UID:</span>
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <span className="truncate font-mono font-bold text-cobalt">{player.free_fire_uid || 'N/A'}</span>
                                      {player.free_fire_uid && (
                                        <button
                                          type="button"
                                          onClick={() => handleCopyText(`uid_${player.id}`, player.free_fire_uid)}
                                          className="shrink-0 p-0.5 text-muted hover:text-ink"
                                        >
                                          {copiedKey === `uid_${player.id}` ? <Check size={12} className="text-cobalt" /> : <Copy size={12} />}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex min-w-0 items-center justify-between gap-2">
                                    <span className="shrink-0 text-muted">Email:</span>
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <span className="truncate text-ink">{player.email || 'No email bound'}</span>
                                      {player.email && (
                                        <button
                                          type="button"
                                          onClick={() => handleCopyText(`email_${player.id}`, player.email)}
                                          className="shrink-0 p-0.5 text-muted hover:text-ink"
                                        >
                                          {copiedKey === `email_${player.id}` ? <Check size={12} className="text-cobalt" /> : <Copy size={12} />}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex min-w-0 items-center justify-between gap-2">
                                    <span className="shrink-0 text-muted">Pass:</span>
                                    {hasPw ? (
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        <span className="truncate font-mono font-semibold text-ink">
                                          {isPwRevealed ? player.raw_password : '••••••••'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleShowPassword(player.id)}
                                          className="shrink-0 p-0.5 text-muted hover:text-ink"
                                        >
                                          {isPwRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleCopyText(`pw_${player.id}`, player.raw_password || '')}
                                          className="shrink-0 p-0.5 text-muted hover:text-ink"
                                        >
                                          {copiedKey === `pw_${player.id}` ? <Check size={12} className="text-cobalt" /> : <Copy size={12} />}
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditPlayer(player)}
                                        className="text-[11px] font-bold text-brand-red hover:underline"
                                      >
                                        Hashed · Set Pass
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>

                        {/* Desktop Table (>= md) */}
                        <div className="hidden overflow-x-auto border border-ink bg-paper md:block">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Player (IGN &amp; Name)</th>
                                <th>Free Fire UID</th>
                                <th>Registered Email</th>
                                <th>Password</th>
                                <th>Role</th>
                                <th>Level &amp; XP</th>
                                <th className="text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredPlayers.map((player) => {
                                const isPwRevealed = Boolean(showPasswordMap[player.id])
                                const hasPw = Boolean(player.raw_password && player.raw_password.trim() !== '')

                                return (
                                  <tr key={player.id}>
                                    <td>
                                      <div className="flex items-center gap-3">
                                        {player.avatar_url ? (
                                          <img
                                            src={player.avatar_url}
                                            alt={player.ign}
                                            className="h-9 w-9 shrink-0 border border-ink object-cover"
                                          />
                                        ) : (
                                          <div className="grid h-9 w-9 shrink-0 place-items-center border border-ink bg-brand-red font-display text-xs text-paper">
                                            {(player.ign || 'P').slice(0, 2).toUpperCase()}
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <strong className="max-w-[160px] truncate text-sm font-bold text-ink">
                                              {player.ign}
                                            </strong>
                                            <span className="border border-rule bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                                              {player.player_id}
                                            </span>
                                          </div>
                                          {player.full_name && (
                                            <p className="max-w-[180px] truncate text-[11px] text-muted">
                                              {player.full_name}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    </td>

                                    <td>
                                      <div className="flex items-center gap-1.5">
                                        <span className="border border-rule bg-surface px-2 py-1 font-mono text-xs font-bold text-cobalt">
                                          {player.free_fire_uid || 'N/A'}
                                        </span>
                                        {player.free_fire_uid && (
                                          <button
                                            type="button"
                                            onClick={() => handleCopyText(`uid_${player.id}`, player.free_fire_uid)}
                                            title="Copy UID"
                                            className="p-1 text-muted hover:text-ink"
                                          >
                                            {copiedKey === `uid_${player.id}` ? (
                                              <Check size={13} className="text-cobalt" />
                                            ) : (
                                              <Copy size={13} />
                                            )}
                                          </button>
                                        )}
                                      </div>
                                    </td>

                                    <td>
                                      <div className="flex max-w-[200px] items-center gap-1.5">
                                        <span className="truncate font-medium text-ink">
                                          {player.email || 'No email bound'}
                                        </span>
                                        {player.email && (
                                          <button
                                            type="button"
                                            onClick={() => handleCopyText(`email_${player.id}`, player.email)}
                                            title="Copy Email"
                                            className="shrink-0 p-1 text-muted hover:text-ink"
                                          >
                                            {copiedKey === `email_${player.id}` ? (
                                              <Check size={13} className="text-cobalt" />
                                            ) : (
                                              <Copy size={13} />
                                            )}
                                          </button>
                                        )}
                                      </div>
                                    </td>

                                    <td>
                                      {hasPw ? (
                                        <div className="flex items-center gap-1.5">
                                          <span className="select-all border border-rule bg-surface px-2 py-1 font-mono text-xs font-semibold text-ink">
                                            {isPwRevealed ? player.raw_password : '••••••••'}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => toggleShowPassword(player.id)}
                                            title={isPwRevealed ? 'Hide Password' : 'Show Password'}
                                            className="p-1 text-muted hover:text-ink"
                                          >
                                            {isPwRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleCopyText(`pw_${player.id}`, player.raw_password || '')}
                                            title="Copy Password"
                                            className="p-1 text-muted hover:text-ink"
                                          >
                                            {copiedKey === `pw_${player.id}` ? (
                                              <Check size={13} className="text-cobalt" />
                                            ) : (
                                              <Copy size={13} />
                                            )}
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-[11px] italic text-muted">•••••••• (Hashed)</span>
                                          <button
                                            type="button"
                                            onClick={() => handleStartEditPlayer(player)}
                                            className="text-[11px] font-bold text-brand-red hover:underline"
                                          >
                                            Set Pass
                                          </button>
                                        </div>
                                      )}
                                    </td>

                                    <td>
                                      <span className={`badge ${player.role === 'admin' ? 'badge-brand' : 'badge-ink'}`}>
                                        {player.role === 'admin' ? 'ADMIN' : 'PLAYER'}
                                      </span>
                                    </td>

                                    <td>
                                      <div>
                                        <span className="font-bold text-ink">LVL {player.level || 1}</span>
                                        <span className="block text-[11px] text-muted tabular-nums">
                                          {player.total_xp?.toLocaleString() || 0} XP &bull; {player.login_streak || 0}d streak
                                        </span>
                                      </div>
                                    </td>

                                    <td className="text-right">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleStartEditPlayer(player)}
                                          className="btn-secondary btn-sm !min-h-8 !px-2.5 !text-xs"
                                          title="Edit player credentials & details"
                                        >
                                          <Edit2 size={12} /> Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setDeletingPlayer(player)}
                                          className="btn-danger btn-icon !h-8 !w-8"
                                          title="Delete player account"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}

                    {/* Edit Player Modal */}
                    {editingPlayer && (
                      <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit player credentials">
                        <div className="modal-panel relative max-w-lg p-5 sm:p-6">
                          <button
                            type="button"
                            onClick={() => setEditingPlayer(null)}
                            className="btn-ghost btn-icon absolute right-4 top-4"
                            aria-label="Close"
                          >
                            <X size={18} />
                          </button>

                          <div className="flex items-center gap-3 border-b border-ink pb-3 pr-10">
                            <span className="grid h-9 w-9 place-items-center border border-ink bg-brand-red text-paper">
                              <Key size={17} />
                            </span>
                            <div>
                              <h4 className="font-sans text-lg font-bold uppercase text-ink">
                                Edit player &amp; login credentials
                              </h4>
                              <p className="text-xs text-muted">
                                ID: <span className="font-mono font-semibold text-cobalt">{editingPlayer.player_id}</span>
                              </p>
                            </div>
                          </div>

                          <div className="my-4 border border-ink border-l-4 border-l-brand-red bg-surface p-3 text-xs text-ink">
                            <strong>DIRECT DB &amp; AUTH SYNC:</strong> If you change the <strong>Email</strong> or{' '}
                            <strong>Password</strong>, the credentials are immediately updated in the database. The player must
                            log in using the new email &amp; password.
                          </div>

                          <form onSubmit={handleSavePlayer} className="space-y-4">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Player Name / IGN *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={editPlayerForm.ign}
                                  onChange={(e) => setEditPlayerForm({ ...editPlayerForm, ign: e.target.value })}
                                  placeholder="e.g. DEVA, RAJESH FF"
                                  className="field text-xs"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Free Fire UID *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={editPlayerForm.uid}
                                  onChange={(e) => setEditPlayerForm({ ...editPlayerForm, uid: e.target.value.replace(/\s+/g, '') })}
                                  placeholder="e.g. 5384021396"
                                  className="field font-mono text-xs"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Registered Email *
                                </label>
                                <input
                                  type="email"
                                  required
                                  value={editPlayerForm.email}
                                  onChange={(e) => setEditPlayerForm({ ...editPlayerForm, email: e.target.value })}
                                  placeholder="player@example.com"
                                  className="field text-xs"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Account Password *
                                </label>
                                <div className="relative">
                                  <input
                                    type={showEditPass ? 'text' : 'password'}
                                    required
                                    minLength={6}
                                    value={editPlayerForm.password}
                                    onChange={(e) => setEditPlayerForm({ ...editPlayerForm, password: e.target.value })}
                                    placeholder="••••••••"
                                    className="field pr-8 font-mono text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowEditPass(!showEditPass)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                                  >
                                    {showEditPass ? <EyeOff size={14} /> : <Eye size={14} />}
                                  </button>
                                </div>
                                <span className="mt-1 block text-[11px] text-muted">
                                  Min 6 chars. Encrypted directly in auth.users.
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Full Real Name
                                </label>
                                <input
                                  type="text"
                                  value={editPlayerForm.fullName}
                                  onChange={(e) => setEditPlayerForm({ ...editPlayerForm, fullName: e.target.value })}
                                  placeholder="Player's actual name"
                                  className="field text-xs"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  Account Role
                                </label>
                                <select
                                  value={editPlayerForm.role}
                                  onChange={(e) => setEditPlayerForm({ ...editPlayerForm, role: e.target.value as 'admin' | 'user' })}
                                  className="field text-xs"
                                >
                                  <option value="user">Regular Player (USER)</option>
                                  <option value="admin">Administrator (ADMIN)</option>
                                </select>
                              </div>
                            </div>

                            <div className="mt-4 flex items-center justify-end gap-2 border-t border-rule pt-4">
                              <button
                                type="button"
                                onClick={() => setEditingPlayer(null)}
                                className="btn-secondary btn-sm"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={savingPlayer}
                                className="btn-primary btn-sm"
                              >
                                <Save size={14} />
                                {savingPlayer ? 'Saving & updating...' : 'Save & update credentials'}
                              </button>
                            </div>
                          </form>
                        </div>
                      </div>
                    )}

                    {/* Delete Player Confirmation Dialog */}
                    {deletingPlayer && (
                      <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Delete player account">
                        <div className="modal-panel relative max-w-md space-y-4 p-5 sm:p-6">
                          <div className="flex items-center gap-2.5 text-brand-red">
                            <Trash2 size={20} />
                            <h4 className="font-sans text-lg font-bold uppercase text-ink">Delete player account</h4>
                          </div>

                          <p className="text-xs leading-relaxed text-ink">
                            Are you sure you want to permanently delete player{' '}
                            <strong className="text-brand-red">{deletingPlayer.ign}</strong>{' '}
                            (UID: <span className="font-mono font-bold">{deletingPlayer.free_fire_uid || 'N/A'}</span>)?
                          </p>

                          <p className="text-xs text-muted">
                            This will remove their profile, tournament registrations, guild memberships, and login credentials from the database.
                          </p>

                          <div className="flex items-center justify-end gap-2 border-t border-rule pt-3">
                            <button
                              type="button"
                              onClick={() => setDeletingPlayer(null)}
                              className="btn-secondary btn-sm"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleConfirmDeletePlayer}
                              disabled={isDeletingPlayer}
                              className="btn-danger btn-sm"
                            >
                              {isDeletingPlayer ? 'Deleting...' : 'Yes, permanently delete'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Clear Forgotten Credentials Confirmation Dialog */}
                    {showClearCredentialsModal && (
                      <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Clear forgotten emails">
                        <div className="modal-panel relative max-w-md space-y-4 p-5 sm:p-6">
                          <div className="flex items-center gap-2.5 text-cobalt">
                            <Unlock size={20} />
                            <h4 className="font-sans text-lg font-bold uppercase text-ink">Clear forgotten emails</h4>
                          </div>

                          <p className="text-xs leading-relaxed text-ink">
                            This will clear placeholder or forgotten email and password bindings from all non-admin player profiles.
                            When players register again with their Free Fire UID, their new Email and Password will automatically bind to their existing profile and stats.
                          </p>

                          <div className="border border-ink border-l-4 border-l-cobalt bg-surface p-3 text-xs text-ink">
                            <strong>Safe action:</strong> Admin accounts, player Free Fire UIDs, in-game names, tournament history, levels, and XP will <strong>NOT</strong> be deleted.
                          </div>

                          <div className="flex items-center justify-end gap-2 border-t border-rule pt-3">
                            <button
                              type="button"
                              onClick={() => setShowClearCredentialsModal(false)}
                              disabled={clearingStaleCredentials}
                              className="btn-secondary btn-sm"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleClearForgottenCredentials}
                              disabled={clearingStaleCredentials}
                              className="btn-cobalt btn-sm"
                            >
                              {clearingStaleCredentials ? (
                                <>
                                  <RefreshCw size={13} className="animate-spin" />
                                  Clearing...
                                </>
                              ) : (
                                'Yes, clear forgotten emails'
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ============================================================ */}
                {/* 3. LEADERBOARD TAB (GUN GODS & MOVEMENT GODS MANAGEMENT) */}
                {/* ============================================================ */}
                {activeTab === 'LEADERBOARD' && (
                  <div className="space-y-6">
                    <div className="border border-ink border-l-4 border-l-brand-red bg-surface p-5">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
                          <Trophy size={20} />
                        </span>
                        <div className="min-w-0">
                          <h4 className="truncate font-sans text-lg font-bold uppercase text-ink sm:text-2xl">
                            Gun Gods &amp; Movement Gods
                          </h4>
                          <p className="text-xs font-bold uppercase tracking-[0.1em] text-cobalt">
                            Assign specialist honors to players by game UID
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Form to Add Player Honor */}
                    <form onSubmit={handleAddPlayerHonor} className="space-y-4 border border-ink bg-paper p-5">
                      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-red">
                        <Plus size={14} /> Assign new player honor / title
                      </h4>

                      {/* Select Registered Player (Searchable by Name or UID) */}
                      {(() => {
                        const pool = getHonorPlayerPool()
                        const q = honorPlayerSearch.trim().toLowerCase()
                        const matchingPlayers = pool.filter((p) => {
                          if (!q) return true
                          return (
                            (p.ign && p.ign.toLowerCase().includes(q)) ||
                            (p.full_name && p.full_name.toLowerCase().includes(q)) ||
                            (p.player_id && p.player_id.toLowerCase().includes(q)) ||
                            (p.free_fire_uid && p.free_fire_uid.toLowerCase().includes(q))
                          )
                        })

                        return (
                          <div className="space-y-3 border border-rule bg-surface p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="text-xs font-bold uppercase tracking-wider text-ink">
                                Select registered player (search by name or UID)
                              </label>
                              <span className="text-xs font-medium text-muted">
                                Showing {matchingPlayers.length} of {pool.length} Players
                              </span>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="relative">
                                <Search
                                  size={14}
                                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                />
                                <input
                                  type="text"
                                  placeholder="Search player by Name (IGN) or UID..."
                                  value={honorPlayerSearch}
                                  onChange={(e) => setHonorPlayerSearch(e.target.value)}
                                  className="field pl-8 pr-8 text-xs"
                                />
                                {honorPlayerSearch && (
                                  <button
                                    type="button"
                                    onClick={() => setHonorPlayerSearch('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                                    aria-label="Clear player search"
                                  >
                                    <X size={13} />
                                  </button>
                                )}
                              </div>

                              <select
                                value={selectedHonorPlayerId}
                                onChange={(e) => handleSelectHonorPlayer(e.target.value)}
                                className="field text-xs font-semibold"
                              >
                                <option value="">
                                  {matchingPlayers.length === 0
                                    ? '-- No matching registered players --'
                                    : `-- Choose Registered Player (${matchingPlayers.length}) --`}
                                </option>
                                {matchingPlayers.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.ign}{p.full_name && p.full_name !== p.ign ? ` (${p.full_name})` : ''} • UID: {p.free_fire_uid || 'N/A'} • {p.player_id || 'ID N/A'}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {q && matchingPlayers.length > 0 && (
                              <div className="max-h-36 divide-y divide-rule overflow-y-auto border border-ink bg-paper">
                                {matchingPlayers.slice(0, 8).map((p) => {
                                  const isSelected = selectedHonorPlayerId === p.id
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => handleSelectHonorPlayer(p.id)}
                                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${isSelected ? 'bg-ink text-paper' : 'text-ink hover:bg-surface'
                                        }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <UserAvatar
                                          src={p.avatar_url || (p.free_fire_uid ? avatarMap.get(p.free_fire_uid.trim().toLowerCase()) : undefined)}
                                          name={p.ign}
                                          size="sm"
                                          className="shrink-0"
                                        />
                                        <span className="truncate font-bold">{p.ign}</span>
                                        {p.full_name && p.full_name !== p.ign && (
                                          <span className={`hidden truncate text-[11px] sm:inline ${isSelected ? 'text-paper/75' : 'text-muted'}`}>
                                            ({p.full_name})
                                          </span>
                                        )}
                                      </div>
                                      <span className={`shrink-0 font-mono text-[11px] font-bold ${isSelected ? 'text-paper' : 'text-cobalt'}`}>
                                        UID: {p.free_fire_uid || 'N/A'}
                                      </span>
                                    </button>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Category *
                          </label>
                          <select
                            value={honorCategory}
                            onChange={(e) => setHonorCategory(e.target.value as any)}
                            className="field text-xs"
                          >
                            <option value="gun_gods">1. GUN GODS (Weapon Mastery)</option>
                            <option value="movement_gods">2. MOVEMENT GODS (Reflex &amp; Speed)</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-brand-red">
                            Player game UID *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. 1928374650"
                            value={honorPlayerUid}
                            onChange={(e) => handleUidSearch(e.target.value)}
                            className="field font-mono text-xs font-bold text-cobalt"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Player name (IGN)
                          </label>
                          <input
                            type="text"
                            placeholder={searchingUid ? 'Searching UID...' : 'e.g. PlayerName'}
                            value={honorPlayerName}
                            onChange={(e) => setHonorPlayerName(e.target.value)}
                            className="field"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            {honorCategory === 'gun_gods' ? 'Gun name / title *' : 'Movement style / title *'}
                          </label>
                          <input
                            type="text"
                            required
                            placeholder={honorCategory === 'gun_gods' ? 'e.g. M1887 One-Tap King' : 'e.g. 360 Gloo Wall Fast Dash'}
                            value={honorTitleName}
                            onChange={(e) => setHonorTitleName(e.target.value)}
                            className="field"
                          />
                        </div>
                      </div>

                      {honorPlayerName && (
                        <div className="flex items-center gap-3 border border-ink border-l-4 border-l-cobalt bg-surface p-3">
                          <UserAvatar
                            src={honorPlayerAvatar || avatarMap.get(honorPlayerUid.trim().toLowerCase())}
                            name={honorPlayerName}
                            size="md"
                          />
                          <div>
                            <p className="text-xs font-bold text-ink">
                              Player detected: <span className="text-cobalt">{honorPlayerName}</span>
                            </p>
                            <p className="font-mono text-xs text-muted">UID: {honorPlayerUid}</p>
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                          Description / playstyle details
                        </label>
                        <textarea
                          rows={2}
                          placeholder="e.g. Unstoppable close-range headshot accuracy in 1v1 custom rooms."
                          value={honorDescription}
                          onChange={(e) => setHonorDescription(e.target.value)}
                          className="field min-h-[72px] py-2 text-xs"
                        />
                      </div>

                      <button type="submit" className="btn-primary">
                        Add to {honorCategory === 'gun_gods' ? 'Gun Gods' : 'Movement Gods'}
                      </button>
                    </form>

                    {/* Gun Gods List */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-brand-red">
                        Gun Gods leaderboard honors ({gunGodsList.length})
                      </h4>
                      <div className="divide-y divide-rule border border-ink bg-paper">
                        {gunGodsList.map((h, idx) => (
                          <div key={h.id || idx} className="flex items-center justify-between gap-3 border-l-4 border-l-brand-red p-3.5 sm:p-4">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <span className="shrink-0 font-display text-sm text-brand-red">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <UserAvatar
                                src={h.avatar_url || avatarMap.get((h.player_uid || '').trim().toLowerCase())}
                                name={h.player_name}
                                size="sm"
                                className="shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="max-w-[160px] truncate text-sm font-bold text-ink sm:max-w-none">
                                    {h.player_name}
                                  </span>
                                  <span className="font-mono text-xs font-semibold text-cobalt">
                                    UID: {h.player_uid}
                                  </span>
                                  <span className="badge badge-brand max-w-[180px] truncate sm:max-w-none">
                                    {h.title_name}
                                  </span>
                                </div>
                                {h.description && (
                                  <p className="mt-1 line-clamp-1 font-mono text-xs italic text-muted">
                                    &ldquo;{h.description}&rdquo;
                                  </p>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeletePlayerHonor(h.id)}
                              className="btn-danger btn-icon !h-8 !w-8 shrink-0"
                              title="Remove Title"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Movement Gods List */}
                    <div className="space-y-3 border-t border-rule pt-4">
                      <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-cobalt">
                        Movement Gods leaderboard honors ({movementGodsList.length})
                      </h4>
                      <div className="divide-y divide-rule border border-ink bg-paper">
                        {movementGodsList.map((h, idx) => (
                          <div key={h.id || idx} className="flex items-center justify-between gap-3 border-l-4 border-l-cobalt p-3.5 sm:p-4">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <span className="shrink-0 font-display text-sm text-cobalt">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <UserAvatar
                                src={h.avatar_url || avatarMap.get((h.player_uid || '').trim().toLowerCase())}
                                name={h.player_name}
                                size="sm"
                                className="shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="max-w-[160px] truncate text-sm font-bold text-ink sm:max-w-none">
                                    {h.player_name}
                                  </span>
                                  <span className="font-mono text-xs font-semibold text-cobalt">
                                    UID: {h.player_uid}
                                  </span>
                                  <span className="badge badge-ink max-w-[180px] truncate sm:max-w-none">
                                    {h.title_name}
                                  </span>
                                </div>
                                {h.description && (
                                  <p className="mt-1 line-clamp-1 font-mono text-xs italic text-muted">
                                    &ldquo;{h.description}&rdquo;
                                  </p>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeletePlayerHonor(h.id)}
                              className="btn-danger btn-icon !h-8 !w-8 shrink-0"
                              title="Remove Title"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* 4. MULTI-GUILD MANAGEMENT TAB */}
                {/* ============================================================ */}
                {activeTab === 'GUILD' && (
                  <div className="space-y-6">
                    {/* Sub-tab Switcher: Guilds & Roster vs Guild Test & Spin Wheel */}
                    <div className="flex flex-wrap items-center gap-2 border border-ink bg-paper p-2">
                      <button
                        type="button"
                        onClick={() => setGuildAdminView('ROSTER')}
                        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${guildAdminView === 'ROSTER'
                          ? 'bg-ink text-paper'
                          : 'bg-surface text-ink hover:bg-[#FDF5F5]'
                          }`}
                      >
                        <ShieldCheck size={15} />
                        <span>Guilds &amp; Roster</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGuildAdminView('GUILD_TEST')}
                        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${guildAdminView === 'GUILD_TEST'
                          ? 'bg-brand-red text-paper'
                          : 'bg-surface text-ink hover:bg-[#FDF5F5]'
                          }`}
                      >
                        <Dices size={15} />
                        <span>Guild Test &amp; Spin Wheel</span>
                      </button>
                    </div>

                    {guildAdminView === 'GUILD_TEST' ? (
                      <GuildTestManager guilds={allGuilds} onNotify={showNotification} />
                    ) : (
                      <>
                        {/* 1. DIRECT INLINE FORM: CREATE A NEW GUILD */}
                        <div className="space-y-4 border border-ink bg-surface p-5">
                          <div className="flex flex-col justify-between gap-3 border-b border-rule pb-3 sm:flex-row sm:items-center">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="grid h-9 w-9 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
                                <ShieldCheck size={18} />
                              </span>
                              <div className="min-w-0">
                                <h4 className="truncate font-sans text-lg font-bold uppercase tracking-tight text-ink">
                                  Create a new guild
                                </h4>
                                <p className="text-xs text-muted">
                                  Register a new official competitive guild. Once created, you can insert players into this guild below.
                                </p>
                              </div>
                            </div>
                            <span className="badge badge-brand self-start sm:self-auto">
                              Admin squad setup
                            </span>
                          </div>

                          <form onSubmit={handleCreateGuild} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-3">
                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                                  1. Guild name *
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="e.g. ELITE TITANS"
                                  value={newGuildName}
                                  onChange={(e) => setNewGuildName(e.target.value)}
                                  className="field font-bold"
                                />
                                <span className="mt-1 block text-[11px] text-muted">Unique squad title</span>
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  2. Initial glory points
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="0"
                                  value={newGuildGlory}
                                  onChange={(e) => setNewGuildGlory(e.target.value)}
                                  className="field font-mono"
                                />
                                <span className="mt-1 block text-[11px] text-muted">Starting squad glory</span>
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                  3. Description (optional)
                                </label>
                                <input
                                  type="text"
                                  placeholder="Official tournament squad..."
                                  value={newGuildDesc}
                                  onChange={(e) => setNewGuildDesc(e.target.value)}
                                  className="field"
                                />
                                <span className="mt-1 block text-[11px] text-muted">Guild overview or bio</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 pt-1">
                              <button
                                type="submit"
                                disabled={creatingGuild}
                                className="btn-primary"
                              >
                                <Plus size={16} />
                                {creatingGuild ? 'Creating guild...' : 'Create new guild now'}
                              </button>
                              {newGuildName && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewGuildName('')
                                    setNewGuildDesc('')
                                    setNewGuildGlory('0')
                                  }}
                                  className="btn-secondary btn-sm"
                                >
                                  Clear Form
                                </button>
                              )}
                            </div>
                          </form>
                        </div>

                        {/* 2. SELECT & MANAGE EXISTING GUILDS */}
                        <div className="space-y-4 border border-ink border-l-4 border-l-brand-red bg-surface p-5">
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                            <div className="flex items-center gap-3">
                              <ShieldCheck className="shrink-0 text-brand-red" size={22} />
                              <div className="min-w-0">
                                <h4 className="truncate font-sans text-lg font-bold uppercase text-ink">
                                  Active squad management
                                </h4>
                                <p className="truncate text-xs font-bold uppercase tracking-[0.1em] text-cobalt">
                                  Manage Hall of Fame &amp; roster ({allGuilds.length} guilds)
                                </p>
                              </div>
                            </div>

                            {/* Actions & Guild Visibility */}
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setShowCreateGuildModal(true)}
                                className="btn-primary btn-sm"
                              >
                                <Plus size={14} /> Create guild
                              </button>

                              {guildInfo && (
                                <>
                                  <button
                                    type="button"
                                    onClick={handleOpenEditGuild}
                                    className="btn-secondary btn-sm"
                                  >
                                    <Edit2 size={13} /> Edit active guild
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteGuild(guildInfo.id, guildInfo.name)}
                                    className="btn-danger btn-sm"
                                    title="Delete active guild"
                                  >
                                    <Trash2 size={13} /> Delete guild
                                  </button>
                                </>
                              )}

                              <div className="flex items-center gap-2 border border-ink bg-paper px-3 py-1.5">
                                <span className={`text-xs font-bold uppercase tracking-wider ${showGuildSection ? 'text-cobalt' : 'text-brand-red'}`}>
                                  {showGuildSection ? 'Visible' : 'Hidden'}
                                </span>
                                <button
                                  type="button"
                                  onClick={handleToggleGuildSection}
                                  className="border border-ink bg-surface px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink transition-colors hover:bg-ink hover:text-paper"
                                >
                                  {showGuildSection ? 'Hide' : 'Show'}
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Guild Selector Bar */}
                          <div className="flex flex-col justify-between gap-3 border-t border-rule pt-3 sm:flex-row sm:items-center">
                            <div className="flex flex-1 items-center gap-3">
                              <label className="shrink-0 text-xs font-bold uppercase tracking-wider text-brand-red">
                                Active guild:
                              </label>
                              <select
                                value={selectedGuildId}
                                onChange={(e) => handleSelectGuild(e.target.value)}
                                className="field text-xs font-bold sm:max-w-md"
                              >
                                {allGuilds.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.name} ({g.member_count || 0} members • {(g.glory_points || 0).toLocaleString()} GP)
                                  </option>
                                ))}
                              </select>
                            </div>
                            <span className="text-xs text-muted">
                              Total Guilds: <strong className="text-ink">{allGuilds.length}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Active Guild Info Banner */}
                        {guildInfo && (
                          <div className="flex flex-col justify-between gap-4 border border-ink bg-paper p-5 md:flex-row md:items-center">
                            <div className="flex min-w-0 items-center gap-3.5">
                              <div className="grid h-12 w-12 shrink-0 place-items-center border border-ink bg-brand-red font-display text-lg text-paper">
                                {guildInfo.name ? guildInfo.name.substring(0, 2).toUpperCase() : 'GD'}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="truncate font-sans text-xl font-bold text-ink">{guildInfo.name}</h3>
                                  <span className="badge badge-cobalt">Selected</span>
                                </div>
                                <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                                  {guildInfo.description || 'Official squad roster and ranking ladder.'}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4 border-t border-rule pt-3 text-center md:border-l md:border-t-0 md:pl-6 md:pt-0">
                              <div>
                                <p className="text-[10px] font-bold uppercase text-muted">Members</p>
                                <p className="text-base font-bold text-ink tabular-nums">{guildMembers.length}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold uppercase text-muted">Kills</p>
                                <p className="text-base font-bold text-brand-red tabular-nums">
                                  {guildMembers.reduce((acc, m) => acc + (m.kills || 0), 0).toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold uppercase text-muted">Glory</p>
                                <p className="text-base font-bold text-ink tabular-nums">
                                  {(guildInfo.glory_points || 0).toLocaleString()}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* RANKING PRIORITY & HIERARCHY REFERENCE */}
                        <div className="space-y-3 border border-ink bg-surface p-4 sm:p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <Trophy className="shrink-0 text-brand-red" size={16} />
                              <span className="truncate text-xs font-bold uppercase tracking-wider text-ink">
                                Ranking priority ({guildInfo?.name || 'Current guild'})
                              </span>
                            </div>
                            <span className="badge badge-ink">8-Tier Priority</span>
                          </div>

                          {/* 8 Priority Tiers */}
                          <div className="grid grid-cols-2 gap-2 xs:grid-cols-4 lg:grid-cols-8">
                            {GUILD_RANK_TIERS.map((tier) => (
                              <div
                                key={tier.rank}
                                className="flex flex-col items-center justify-center border border-ink bg-paper p-2 text-center"
                              >
                                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-red">
                                  #{tier.rank} Priority
                                </span>
                                <span className="mt-0.5 w-full truncate text-xs font-bold text-ink" title={tier.fullRole}>
                                  {tier.fullRole}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Add Guild Member to Selected Guild */}
                        <form onSubmit={handleAddGuildPlayer} className="space-y-4 border border-ink bg-paper p-5">
                          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                            <Plus size={14} className="text-brand-red" /> Add player to {guildInfo?.name || 'selected guild'}
                          </h4>

                          {/* Registered Player Quick Select + Direct UID & Player Name Fields */}
                          <div className="space-y-3 border border-rule bg-surface p-4">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                              <label className="text-xs font-bold uppercase tracking-wider text-ink">
                                1. Select registered player (optional) or enter UID &amp; name below
                              </label>
                              <span className="text-xs font-medium text-muted">
                                Total Registered: {registeredPlayers.length} Players
                              </span>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <input
                                type="text"
                                placeholder="Search registered player by IGN, UID, or ID..."
                                value={playerSearchQuery}
                                onChange={(e) => setPlayerSearchQuery(e.target.value)}
                                className="field text-xs"
                              />

                              <select
                                value={selectedPlayerId}
                                onChange={(e) => handleSelectRegisteredPlayer(e.target.value)}
                                className="field text-xs"
                              >
                                <option value="">-- Choose Registered Player (Optional) --</option>
                                {registeredPlayers
                                  .filter((p) => {
                                    if (!playerSearchQuery.trim()) return true
                                    const q = playerSearchQuery.toLowerCase()
                                    return (
                                      (p.ign && p.ign.toLowerCase().includes(q)) ||
                                      (p.username && p.username.toLowerCase().includes(q)) ||
                                      (p.player_id && p.player_id.toLowerCase().includes(q)) ||
                                      (p.free_fire_uid && p.free_fire_uid.toLowerCase().includes(q))
                                    )
                                  })
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.ign || p.username} ({p.player_id || 'ID N/A'} • UID: {p.free_fire_uid || 'N/A'})
                                    </option>
                                  ))}
                              </select>
                            </div>

                            {/* Direct UID & Name of the Player Inputs */}
                            <div className="grid gap-3 border-t border-rule pt-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                                  Free Fire UID {!selectedPlayerId ? '*' : ''}
                                </label>
                                <input
                                  type="text"
                                  required={!selectedPlayerId}
                                  placeholder="e.g. 1928374650"
                                  value={newMemberUid}
                                  onChange={(e) => handleGuildUidChange(e.target.value)}
                                  className="field font-mono text-xs"
                                />
                                <span className="mt-1 block text-[11px] text-muted">
                                  If not registered yet, this UID will be registered automatically
                                </span>
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                                  Name of the player *
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="Enter player name (shown in Guild section)..."
                                  value={newMemberName}
                                  onChange={(e) => setNewMemberName(e.target.value)}
                                  className="field text-xs font-semibold"
                                />
                                <span className="mt-1 block text-[11px] text-muted">
                                  Target Guild: <strong>{guildInfo?.name || 'Selected Guild'}</strong>
                                </span>
                              </div>
                            </div>

                            {/* Match / Auto-Register Status Preview */}
                            {(() => {
                              const sel = selectedPlayerId
                                ? registeredPlayers.find((p) => p.id === selectedPlayerId)
                                : newMemberUid.trim()
                                  ? registeredPlayers.find((p) => p.free_fire_uid?.trim() === newMemberUid.trim())
                                  : null

                              if (sel) {
                                return (
                                  <div className="mt-1 flex items-center gap-3 border-t border-rule pt-3">
                                    <UserAvatar src={sel.avatar_url} name={newMemberName || sel.ign || sel.username} size="sm" />
                                    <div>
                                      <p className="text-xs font-bold text-ink">
                                        ✓ Registered Player Found: {sel.ign || sel.username}
                                      </p>
                                      <p className="text-xs text-muted">
                                        ID: {sel.player_id || 'N/A'} • Free Fire UID: {sel.free_fire_uid || newMemberUid || 'N/A'} • Level: {sel.level || 1}
                                      </p>
                                    </div>
                                  </div>
                                )
                              }

                              if (newMemberUid.trim()) {
                                return (
                                  <div className="mt-1 border-t border-rule pt-3">
                                    <p className="text-xs font-semibold text-cobalt">
                                      New Player UID ({newMemberUid.trim()}) — will be automatically registered to the application and added to {guildInfo?.name || 'the guild'} as &ldquo;{newMemberName.trim() || 'Player'}&rdquo;.
                                    </p>
                                  </div>
                                )
                              }

                              return null
                            })()}
                          </div>

                          <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                                2. Assign ranking *
                              </label>
                              <input
                                type="number"
                                min="1"
                                required
                                placeholder="e.g. 1"
                                value={newMemberRanking}
                                onChange={(e) => setNewMemberRanking(e.target.value)}
                                className="field font-bold text-brand-red"
                              />
                              <span className="mt-1 block text-[11px] text-muted">Roster position (#1, #2...)</span>
                            </div>

                            <div>
                              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                3. Initial glory points *
                              </label>
                              <input
                                type="number"
                                required
                                value={newMemberGlory}
                                onChange={(e) => setNewMemberGlory(e.target.value)}
                                className="field"
                              />
                              <span className="mt-1 block text-[11px] text-muted">Guild glory points</span>
                            </div>

                            <div>
                              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                                4. Guild role
                              </label>
                              <select
                                value={newMemberRank}
                                onChange={(e) => setNewMemberRank(e.target.value)}
                                className="field text-xs"
                              >
                                {GUILD_ROLES.map((r) => (
                                  <option key={r.rank} value={r.name}>
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                              <span className="mt-1 block text-[11px] text-muted">Member squad rank</span>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={addingGuildMember}
                            className="btn-primary"
                          >
                            {addingGuildMember ? 'Registering & adding...' : `Add player to ${guildInfo?.name || 'guild'}`}
                          </button>
                        </form>

                        {/* Members List */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-ink">
                              {guildInfo?.name || 'Guild'} roster (ordered by assigned ranking)
                            </h4>
                            <span className="badge badge-ink">{guildMembers.length} active</span>
                          </div>

                          <div className="divide-y divide-rule border border-ink bg-paper">
                            {guildMembers.length === 0 ? (
                              <div className="p-8 text-center text-xs text-muted">
                                No members added to {guildInfo?.name || 'this guild'} yet. Use the form above to add registered players!
                              </div>
                            ) : (
                              guildMembers.map((m, idx) => {
                                const assignedRank = m.ranking || idx + 1
                                const roleRank = getGuildRoleRank(m.guild_role)
                                const tierTheme = getGuildTierTheme(roleRank, assignedRank)
                                return (
                                  <div
                                    key={m.id || idx}
                                    className={`flex flex-row items-center justify-between gap-2 px-3 py-2.5 transition-colors sm:px-4 sm:py-3 ${tierTheme.adminCardClass}`}
                                  >
                                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                      <span className={tierTheme.rankPillClass}>
                                        #{String(assignedRank).padStart(2, '0')}
                                      </span>
                                      <UserAvatar
                                        src={m.profiles?.avatar_url}
                                        name={m.player_name || m.profiles?.ign}
                                        size="sm"
                                        className={`shrink-0 ${tierTheme.avatarRingClass}`}
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <p className="min-w-0 truncate text-xs font-bold leading-tight text-ink sm:text-sm">
                                            {m.player_name || m.profiles?.ign || 'ELITE_PLAYER'}
                                          </p>
                                          <span
                                            className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider leading-none sm:px-2 sm:text-[10px] ${tierTheme.badgeClass}`}
                                          >
                                            {normalizeGuildRole(m.guild_role)}
                                          </span>
                                        </div>
                                        <div className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-semibold text-muted sm:text-xs">
                                          <span className="hidden sm:inline">ID: {m.profiles?.player_id || 'N/A'} •</span>
                                          <span>UID: {m.profiles?.free_fire_uid || m.free_fire_uid || 'N/A'}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                                      <div className="flex flex-col items-end text-right sm:flex-row sm:items-center sm:gap-3">
                                        <span className="order-2 inline-flex items-center gap-1 text-[10px] font-bold text-brand-red tabular-nums sm:order-1 sm:border sm:border-rule sm:bg-surface sm:px-2 sm:py-0.5 sm:text-xs">
                                          <Swords size={10} /> {(m.kills || 0).toLocaleString()}
                                          <span className="hidden sm:inline">KILLS</span>
                                        </span>
                                        <span className="order-1 text-xs font-bold text-ink tabular-nums sm:order-2 sm:min-w-[4.5rem]">
                                          {(m.glory_contributed ?? 0).toLocaleString()} GP
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => setEditingMember(m)}
                                          className="grid h-8 w-8 place-items-center border border-transparent text-muted transition-colors hover:border-ink hover:bg-surface hover:text-ink"
                                          title="Edit Member Ranking, Kills & Role"
                                        >
                                          <Edit2 size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteGuildPlayer(m.id, m.user_id)}
                                          className="grid h-8 w-8 place-items-center border border-transparent text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                                          title="Remove Player from Guild"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )
                              })
                            )}
                          </div>
                        </div>

                      </>
                    )}
                  </div>
                )}

                {/* ============================================================ */}
                {/* 5. ACHIEVEMENTS TAB */}
                {/* ============================================================ */}
                {activeTab === 'ACHIEVEMENTS' && (
                  <div className="space-y-6">
                    {/* ELITE HALL OF FAME Management (Managed in Achievements Section) */}
                    {allGuilds.length > 0 && (
                      <div className="space-y-3">
                        {allGuilds.length > 1 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border border-ink bg-surface px-4 py-3">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-ink">
                              Select Guild for Hall of Fame
                            </span>
                            <select
                              value={guildInfo?.id || selectedGuildId}
                              onChange={(e) => handleSelectGuild(e.target.value)}
                              className="field w-auto min-w-[220px] text-xs font-bold"
                              aria-label="Select guild for Hall of Fame"
                            >
                              {allGuilds.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        {guildInfo && (
                          <GuildHallOfFameManager
                            variant="inline"
                            guildId={guildInfo.id}
                            guildName={guildInfo.name}
                            members={guildMembers}
                            entries={guildHallOfFame}
                            onUpdated={async () => {
                              const list = await fetchGuildHallOfFame(guildInfo.id)
                              setGuildHallOfFame(list)
                            }}
                            notify={showNotification}
                          />
                        )}
                      </div>
                    )}
                    <form onSubmit={handleAddAchievement} className="space-y-4 border border-ink bg-surface p-5">
                      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                        <Plus size={14} className="text-brand-red" /> Add new achievement card
                      </h4>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Achievement title *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. SQUAD SLAYER"
                            value={achTitle}
                            onChange={(e) => setAchTitle(e.target.value)}
                            className="field"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Player name / IGN
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. PlayerName"
                            value={achPlayerName}
                            onChange={(e) => setAchPlayerName(e.target.value)}
                            className="field"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-brand-red">
                            Player Free Fire UID
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 9876543210"
                            value={achPlayerUid}
                            onChange={(e) => setAchPlayerUid(e.target.value)}
                            className="field font-mono text-cobalt"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Description
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Wipe an entire enemy squad solo"
                            value={achDesc}
                            onChange={(e) => setAchDesc(e.target.value)}
                            className="field"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            Image / badge icon URL
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. https://..."
                            value={achBadge}
                            onChange={(e) => setAchBadge(e.target.value)}
                            className="field"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-muted">
                            XP reward
                          </label>
                          <input
                            type="number"
                            value={achXp}
                            onChange={(e) => setAchXp(e.target.value)}
                            className="field"
                          />
                        </div>
                      </div>
                      <button type="submit" className="btn-primary">
                        Save achievement card
                      </button>
                    </form>

                    {/* Achievements Grid with Edit Button */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                        Existing achievements ({achievements.length})
                      </h4>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {achievements.map((a) => (
                          <div key={a.id} className="flex items-start justify-between gap-3 border border-ink bg-paper p-5">
                            <div className="flex min-w-0 items-start gap-3">
                              <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-surface">
                                {a.icon_url ? (
                                  <img src={a.icon_url} alt={a.name} className="h-7 w-7 object-contain" />
                                ) : (
                                  <Award size={20} className="text-brand-red" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <h5 className="truncate font-sans text-base font-bold text-ink">{a.name}</h5>
                                {(a.player_name || a.player_uid) && (
                                  <p className="mt-0.5 truncate text-xs font-bold text-cobalt">
                                    {a.player_name || 'N/A'} {a.player_uid ? `(UID: ${a.player_uid})` : ''}
                                  </p>
                                )}
                                <p className="mt-1 text-xs text-muted">{a.description}</p>
                                <p className="mt-2 text-xs font-bold text-brand-red">+{a.xp_reward} XP REWARD</p>
                              </div>
                            </div>
                            <div className="flex shrink-0 gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingAch(a)}
                                className="grid h-8 w-8 place-items-center border border-rule text-muted transition-colors hover:border-ink hover:bg-surface hover:text-ink"
                                title="Edit Card"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAchievement(a.id)}
                                className="grid h-8 w-8 place-items-center border border-rule text-muted transition-colors hover:border-brand-red hover:bg-brand-red hover:text-paper"
                                title="Delete Card"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* 6. ANNOUNCEMENTS — SEASON DRAW & RESULTS */}
                {/* ============================================================ */}
                {activeTab === 'ANNOUNCEMENTS' && <AnnouncementsTab showNotification={showNotification} />}

                {/* ============================================================ */}
                {/* 7. COMMUNITY CLIPS MODERATION TAB */}
                {/* ============================================================ */}
                {activeTab === 'CLIPS' && (
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                      Pending community clips moderation
                    </h4>
                    {pendingClips.length === 0 ? (
                      <div className="border border-rule bg-surface p-8 text-center text-sm text-muted">
                        No pending clips moderation right now. All clear!
                      </div>
                    ) : (
                      <div className="divide-y divide-rule border border-ink bg-paper">
                        {pendingClips.map((clip) => (
                          <div
                            key={clip.id}
                            className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5"
                          >
                            <div className="min-w-0">
                              <h5 className="truncate font-sans text-base font-bold text-ink sm:text-lg">{clip.title}</h5>
                              <p className="mt-0.5 truncate text-xs text-muted">
                                By: <strong className="text-ink">{clip.player_name}</strong> • {clip.category}
                              </p>
                              <a
                                href={clip.video_url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-cobalt underline"
                              >
                                <Eye size={12} /> Watch video clip
                              </a>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleModerateClip(clip.id, 'approved')}
                                className="btn-primary btn-sm flex-1 sm:flex-initial"
                              >
                                <Check size={13} /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleModerateClip(clip.id, 'rejected')}
                                className="btn-danger btn-sm flex-1 sm:flex-initial"
                              >
                                <X size={13} /> Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </main>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MODAL OVERLAYS (RULES, REGISTRATION CARDS, EDIT MODALS) */}
      {/* ============================================================ */}

      {/* 1. Admin See Rules Modal */}
      {rulesModalTourney && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Tournament rules">
          <div className="modal-panel relative max-w-lg space-y-4 p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setRulesModalTourney(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="border-b border-ink pb-3 pr-10">
              <h3 className="font-sans text-lg font-bold uppercase text-brand-red">Tournament rules</h3>
              <p className="text-xs text-muted">{rulesModalTourney.title}</p>
            </div>
            <div className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap border border-rule bg-surface p-4 text-xs leading-relaxed text-ink">
              {rulesModalTourney.rules || 'No custom rules specified for this tournament.'}
            </div>
          </div>
        </div>
      )}

      {/* 2. View Registrations Modal */}
      {showRegModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Registered teams">
          <div className="modal-panel relative flex max-h-[92vh] max-w-4xl flex-col space-y-4 p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setShowRegModal(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="flex flex-col justify-between gap-3 border-b border-ink pb-3 pr-10 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-sans text-lg font-bold uppercase text-ink sm:text-xl">
                  Registered teams: {selectedTourneyTitle}
                </h3>
                <p className="text-xs text-muted">
                  Total registered: <strong className="text-brand-red">{selectedTourneyRegs.length} TEAMS / PLAYERS</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (selectedTourneyId) {
                    setAdminRegTourneyId(selectedTourneyId)
                  } else {
                    const tourney = tournaments.find((t) => t.title === selectedTourneyTitle || t.id === selectedTourneyRegs[0]?.tournament_id)
                    if (tourney) setAdminRegTourneyId(tourney.id)
                  }
                  setAdminAddRegModalOpen(true)
                }}
                className="btn-primary btn-sm shrink-0"
              >
                <Plus size={14} /> Admin register team
              </button>
            </div>

            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="text"
                value={regModalSearch}
                onChange={(e) => setRegModalSearch(e.target.value)}
                placeholder="Search registered team, player IGN or Free Fire UID..."
                className="field pl-9 pr-9 text-xs"
              />
              {regModalSearch && (
                <button
                  type="button"
                  onClick={() => setRegModalSearch('')}
                  className="btn-ghost btn-icon absolute right-2 top-1/2 -translate-y-1/2 !h-7 !w-7"
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              {selectedTourneyRegs.length === 0 ? (
                <div className="border border-rule bg-surface p-8 text-center text-xs text-muted">
                  No registered teams found for this tournament yet.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {selectedTourneyRegs
                    .map((r, originalIdx) => ({ r, originalIdx }))
                    .filter(({ r }) => {
                      const q = regModalSearch.trim().toLowerCase()
                      if (!q) return true
                      return (
                        (r.team_name && r.team_name.toLowerCase().includes(q)) ||
                        (r.captain_name && r.captain_name.toLowerCase().includes(q)) ||
                        (r.captain_free_fire_uid && r.captain_free_fire_uid.toLowerCase().includes(q)) ||
                        (Array.isArray(r.teammate_names) &&
                          r.teammate_names.some((n) => n && n.toLowerCase().includes(q))) ||
                        (Array.isArray(r.teammate_uids) &&
                          r.teammate_uids.some((u) => u && u.toLowerCase().includes(q)))
                      )
                    })
                    .map(({ r, originalIdx: i }) => {
                      const isElim = Boolean(r.is_eliminated)
                      return (
                        <div
                          key={r.id || i}
                          className={`space-y-3 border p-4 ${isElim
                            ? 'border-2 border-brand-red bg-red-50/90'
                            : 'border-ink bg-paper'
                            }`}
                        >
                          <div
                            className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2 ${isElim ? 'border-brand-red/30' : 'border-rule'
                              }`}
                          >
                            <span
                              className={`min-w-0 truncate font-sans text-base font-bold ${isElim ? 'text-brand-red line-through' : 'text-ink'
                                }`}
                            >
                              #{i + 1} {r.team_name || r.captain_name}
                            </span>
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              {isElim ? (
                                <span className="bg-brand-red px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                                  Eliminated
                                </span>
                              ) : (
                                <span className="badge badge-brand">
                                  {r.registration_status || 'CONFIRMED'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleToggleEliminateReg(r, selectedTourneyId)}
                                className={`btn-sm !min-h-7 !px-2 !text-[10px] ${isElim ? 'btn-secondary' : 'btn-danger'
                                  }`}
                                title={
                                  isElim
                                    ? 'Restore team to active competition'
                                    : 'Eliminate team for rule violation (re-arranges points table)'
                                }
                              >
                                {isElim ? (
                                  <>
                                    <RotateCcw size={11} /> Restore
                                  </>
                                ) : (
                                  <>
                                    <Ban size={11} /> Eliminate
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditReg(r)}
                                className="btn-secondary btn-sm !min-h-7 !px-2 !text-[10px]"
                                title="Edit Team Name, Players & UIDs"
                              >
                                <Edit2 size={11} /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteReg(r.id, r.tournament_id)}
                                className="btn-danger btn-sm !min-h-7 !px-2 !text-[10px]"
                                title="Delete Registered Team"
                              >
                                <Trash2 size={11} /> Delete
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5 border border-rule bg-surface p-3 text-xs">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-brand-red">1. Leader: <strong className="text-ink">{r.captain_name}</strong></span>
                              <span className="font-mono text-xs text-cobalt">UID: {r.captain_free_fire_uid || 'N/A'}</span>
                            </div>
                            <div className="flex items-center justify-between border-t border-rule pt-1 text-xs">
                              <span className="text-ink">2. 2nd Player: <strong>{r.teammate_names?.[0] || 'N/A'}</strong></span>
                              <span className="font-mono text-xs text-cobalt">UID: {r.teammate_uids?.[0] || 'N/A'}</span>
                            </div>
                            <div className="flex items-center justify-between border-t border-rule pt-1 text-xs">
                              <span className="text-ink">3. 3rd Player: <strong>{r.teammate_names?.[1] || 'N/A'}</strong></span>
                              <span className="font-mono text-xs text-cobalt">UID: {r.teammate_uids?.[1] || 'N/A'}</span>
                            </div>
                            <div className="flex items-center justify-between border-t border-rule pt-1 text-xs">
                              <span className="text-ink">4. 4th Player: <strong>{r.teammate_names?.[2] || 'N/A'}</strong></span>
                              <span className="font-mono text-xs text-cobalt">UID: {r.teammate_uids?.[2] || 'N/A'}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between border-t border-rule pt-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-muted">PLACE:</span>
                              <input
                                type="number"
                                placeholder="#"
                                defaultValue={r.placement || ''}
                                onBlur={(e) => handleSaveResults(r.id, Number(e.target.value), r.kills || 0)}
                                className="field w-16 !px-2 !py-1 text-center text-xs font-bold"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-muted">KILLS:</span>
                              <input
                                type="number"
                                placeholder="Kills"
                                defaultValue={r.kills || 0}
                                onBlur={(e) => handleSaveResults(r.id, r.placement || 0, Number(e.target.value))}
                                className="field w-16 !px-2 !py-1 text-center text-xs font-bold text-brand-red"
                              />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Finish / Edit Tournament Results & Top 3 Teams Modal */}
      {finishingTourney && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Manage tournament results and Top 3 teams">
          <div className="modal-panel relative flex max-h-[92vh] w-full max-w-4xl flex-col space-y-4 p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => {
                if (adminAudioElement) {
                  adminAudioElement.pause()
                  setAdminAudioElement(null)
                  setAdminAudioTesting(false)
                }
                setFinishingTourney(null)
              }}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="flex flex-col justify-between gap-3 border-b border-ink pb-3 pr-10 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center border border-ink bg-brand-red text-paper">
                  <Trophy size={22} />
                </span>
                <div>
                  <h3 className="font-sans text-lg font-bold uppercase text-ink sm:text-xl">
                    Manage results &amp; top 3 teams
                  </h3>
                  <p className="text-xs font-bold text-cobalt">{finishingTourney.title}</p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleViewRegistrations(finishingTourney)}
                  className="btn-secondary btn-sm"
                >
                  <Edit2 size={13} /> Edit regs ({finishRegs.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminRegTourneyId(finishingTourney.id)
                    setAdminAddRegModalOpen(true)
                  }}
                  className="btn-primary btn-sm"
                >
                  <Plus size={14} /> Admin register team
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmitFinishTournament} className="flex-1 space-y-6 overflow-y-auto pr-1">
              {/* HIDDEN FILE INPUTS FOR DEVICE ATTACHMENTS */}
              <input
                ref={finishImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageFileChange}
              />
              <input
                ref={finishAudioInputRef}
                type="file"
                accept="audio/*,video/mp4,.mp3,.mp4,.m4a,.wav,.ogg,.aac"
                className="hidden"
                onChange={handleAudioFileChange}
              />

              {/* MEDIA ATTACHMENTS: CHAMPIONS IMAGE & VICTORY SONG */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* 1. CHAMPIONS ARTWORK / BANNER IMAGE */}
                <div className="space-y-3 border border-ink bg-surface p-4">
                  <div className="flex items-center justify-between border-b border-rule pb-2">
                    <div className="flex items-center gap-2">
                      <ImageIcon size={16} className="text-brand-red" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                        Champions artwork / banner
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-muted">Top of results</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => finishImageInputRef.current?.click()}
                      disabled={uploadingImage}
                      className="btn-primary btn-sm"
                    >
                      <Upload size={13} />
                      {uploadingImage ? 'Processing...' : 'Attach image from device'}
                    </button>
                    {imageFileName && (
                      <span className="badge badge-cobalt max-w-[200px] truncate font-mono">
                        {imageFileName}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold uppercase text-muted">
                      Or select preset / enter URL
                    </label>
                    <select
                      value={finishChampionsImageUrl}
                      onChange={(e) => setFinishChampionsImageUrl(e.target.value)}
                      className="field text-xs"
                    >
                      <option value="">-- Custom URL or Device Upload below --</option>
                      {PRESET_CHAMPION_IMAGES.map((img, i) => (
                        <option key={i} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      placeholder="Paste Image URL (e.g. /images/... or https://...)"
                      value={finishChampionsImageUrl}
                      onChange={(e) => setFinishChampionsImageUrl(e.target.value)}
                      className="field text-xs"
                    />
                  </div>

                  {/* Image Preview */}
                  {finishChampionsImageUrl && (
                    <div className="relative mx-auto mt-2 aspect-square w-full max-w-[180px] overflow-hidden border border-ink bg-ink">
                      <img
                        src={finishChampionsImageUrl}
                        alt="Champions Preview"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          ; (e.target as HTMLElement).style.display = 'none'
                        }}
                      />
                      <div className="absolute bottom-1.5 right-1.5 z-10 flex items-center gap-1">
                        <span className="bg-ink px-1.5 py-0.5 text-[9px] font-bold text-paper">
                          1:1
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFinishChampionsImageUrl('')
                            setImageFileName('')
                          }}
                          className="border border-ink bg-brand-red px-2 py-0.5 text-[9px] font-bold text-paper hover:bg-ink"
                          title="Remove attached image"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. VICTORY SONG / ANTHEM AUDIO */}
                <div className="space-y-3 border border-ink bg-surface p-4">
                  <div className="flex items-center justify-between border-b border-rule pb-2">
                    <div className="flex items-center gap-2">
                      <Music size={16} className="text-cobalt" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                        Victory song / anthem (MP3 / MP4)
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-muted">Autoplays in results</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => finishAudioInputRef.current?.click()}
                      disabled={uploadingAudio}
                      className="btn-cobalt btn-sm"
                    >
                      <Upload size={13} />
                      {uploadingAudio ? 'Processing...' : 'Attach song from device (MP3 / MP4)'}
                    </button>
                    {audioFileName && (
                      <span className="badge badge-ink max-w-[200px] truncate font-mono">
                        {audioFileName}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-muted">
                    Supports <strong className="text-ink">MP3</strong> and <strong className="text-ink">MP4</strong> media files directly from your computer or phone.
                  </p>

                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold uppercase text-muted">
                      Or select preset / enter audio URL
                    </label>
                    <select
                      value={finishResultsBgmUrl}
                      onChange={(e) => {
                        if (adminAudioElement) {
                          adminAudioElement.pause()
                          setAdminAudioTesting(false)
                        }
                        setFinishResultsBgmUrl(e.target.value)
                      }}
                      className="field text-xs"
                    >
                      <option value="">-- No Victory Song / Custom URL below --</option>
                      {PRESET_BGMS.map((bgm) => (
                        <option key={bgm.id} value={bgm.url}>
                          {bgm.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      placeholder="Paste Audio URL (e.g. /audio/bgm/... or https://...)"
                      value={finishResultsBgmUrl}
                      onChange={(e) => {
                        if (adminAudioElement) {
                          adminAudioElement.pause()
                          setAdminAudioTesting(false)
                        }
                        setFinishResultsBgmUrl(e.target.value)
                      }}
                      className="field text-xs"
                    />
                  </div>

                  {/* Audio Test Player Bar */}
                  {finishResultsBgmUrl ? (
                    <div className="flex items-center justify-between gap-2 border border-ink bg-paper p-2.5">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate text-xs font-bold text-ink">
                          <Volume2 size={13} className="text-cobalt" />
                          {audioFileName ? `Attached: ${audioFileName}` : finishResultsBgmUrl.split('/').pop() || 'Victory Song Attached'}
                        </p>
                        <p className="text-[10px] text-muted">Autoplays when user opens results</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={toggleAdminAudioTest}
                          className="btn-primary btn-sm !min-h-7 !px-2.5 !text-[11px]"
                        >
                          {adminAudioTesting ? (
                            <>
                              <Pause size={12} /> Pause
                            </>
                          ) : (
                            <>
                              <Play size={12} /> Test
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (adminAudioElement) {
                              adminAudioElement.pause()
                              setAdminAudioTesting(false)
                            }
                            setFinishResultsBgmUrl('')
                            setAudioFileName('')
                          }}
                          className="btn-danger btn-sm !min-h-7 !px-2.5 !text-[11px]"
                          title="Remove attached song"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] italic text-muted">
                      No song attached. Attach an audio file from your device or pick a preset anthem.
                    </p>
                  )}
                </div>
              </div>

              {/* TOP 3 PODIUM SECTION: 1ST, 2ND & 3RD PLACE */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-rule pb-2">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-red">
                    <Award size={16} /> Top 3 winning squads (team names, player names &amp; UIDs)
                  </h4>
                  <span className="text-[11px] font-bold text-muted">4 Players per Team</span>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                  {/* 1st Place */}
                  <div className="space-y-3 border border-ink border-t-4 border-t-brand-red bg-surface p-4">
                    <div className="flex items-center justify-between border-b border-rule pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-red">
                        1st Place (Winner)
                      </span>
                      {finishRegs.length > 0 && (
                        <select
                          onChange={(e) => {
                            const reg = finishRegs.find((r) => r.id === e.target.value)
                            if (reg) {
                              const names = extractPlayerNames(reg)
                              const uids = extractPlayerUids(reg)
                              setTop1Team({
                                rank: 1,
                                team_name: reg.team_name || reg.captain_name || '',
                                captain_name: names[0] || reg.captain_name || '',
                                captain_uid: uids[0] || reg.captain_free_fire_uid || '',
                                kills: reg.kills || 0,
                                points: 35,
                                prize: '₹5,000',
                                player_names: names,
                                player_uids: uids,
                              })
                            }
                          }}
                          className="border border-ink bg-paper px-1.5 py-0.5 text-xs font-semibold text-ink"
                        >
                          <option value="">-- Autofill from Regs --</option>
                          {finishRegs.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.team_name || r.captain_name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted">Team / squad name</label>
                      <input
                        type="text"
                        required
                        value={top1Team.team_name}
                        onChange={(e) => setTop1Team({ ...top1Team, team_name: e.target.value })}
                        className="field text-xs font-bold"
                        placeholder="Winner Team Name"
                      />
                    </div>

                    <div className="space-y-2 border-t border-rule pt-2.5">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-brand-red">
                        4 Squad players (name &amp; FF UID)
                      </label>
                      <div className="space-y-2">
                        {[0, 1, 2, 3].map((idx) => {
                          const isLeader = idx === 0
                          const currentName = top1Team.player_names?.[idx] ?? (isLeader ? top1Team.captain_name : '')
                          const currentUid = top1Team.player_uids?.[idx] ?? (isLeader ? top1Team.captain_uid || '' : '')

                          return (
                            <div key={idx} className="space-y-1 border border-rule bg-paper p-2">
                              <span className="block text-[10px] font-bold text-ink">
                                {isLeader ? 'Player 1 (Captain / Leader)' : `Player ${idx + 1}`}
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  placeholder={isLeader ? 'Captain Name' : `Player ${idx + 1} Name`}
                                  value={currentName}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    const names = [...(top1Team.player_names || ['', '', '', ''])]
                                    while (names.length < 4) names.push('')
                                    names[idx] = val
                                    setTop1Team({
                                      ...top1Team,
                                      player_names: names,
                                      ...(isLeader ? { captain_name: val } : {}),
                                    })
                                  }}
                                  className="field !min-h-8 !px-2 !py-1 text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="Free Fire UID"
                                  value={currentUid}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '')
                                    const uids = [...(top1Team.player_uids || ['', '', '', ''])]
                                    while (uids.length < 4) uids.push('')
                                    uids[idx] = val
                                    setTop1Team({
                                      ...top1Team,
                                      player_uids: uids,
                                      ...(isLeader ? { captain_uid: val } : {}),
                                    })
                                  }}
                                  className="field !min-h-8 !px-2 !py-1 font-mono text-xs"
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-rule pt-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-muted">Kills</label>
                        <input
                          type="number"
                          value={top1Team.kills}
                          onChange={(e) => setTop1Team({ ...top1Team, kills: parseInt(e.target.value) || 0 })}
                          className="field !min-h-8 !px-2 !py-1 text-xs font-bold text-brand-red"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-muted">Points</label>
                        <input
                          type="number"
                          value={top1Team.points || 0}
                          onChange={(e) => setTop1Team({ ...top1Team, points: parseInt(e.target.value) || 0 })}
                          className="field !min-h-8 !px-2 !py-1 text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-brand-red">Prize won</label>
                      <input
                        type="text"
                        value={top1Team.prize || ''}
                        onChange={(e) => setTop1Team({ ...top1Team, prize: e.target.value })}
                        className="field text-xs font-bold"
                        placeholder="e.g. ₹5,000"
                      />
                    </div>
                  </div>

                  {/* 2nd Place */}
                  <div className="space-y-3 border border-ink border-t-4 border-t-cobalt bg-paper p-4">
                    <div className="flex items-center justify-between border-b border-rule pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-cobalt">
                        2nd Place (Runner Up)
                      </span>
                      {finishRegs.length > 0 && (
                        <select
                          onChange={(e) => {
                            const reg = finishRegs.find((r) => r.id === e.target.value)
                            if (reg) {
                              const names = extractPlayerNames(reg)
                              const uids = extractPlayerUids(reg)
                              setTop2Team({
                                rank: 2,
                                team_name: reg.team_name || reg.captain_name || '',
                                captain_name: names[0] || reg.captain_name || '',
                                captain_uid: uids[0] || reg.captain_free_fire_uid || '',
                                kills: reg.kills || 0,
                                points: 25,
                                prize: '₹3,000',
                                player_names: names,
                                player_uids: uids,
                              })
                            }
                          }}
                          className="border border-ink bg-surface px-1.5 py-0.5 text-xs font-semibold text-ink"
                        >
                          <option value="">-- Autofill from Regs --</option>
                          {finishRegs.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.team_name || r.captain_name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted">Team / squad name</label>
                      <input
                        type="text"
                        value={top2Team.team_name}
                        onChange={(e) => setTop2Team({ ...top2Team, team_name: e.target.value })}
                        className="field text-xs font-bold"
                        placeholder="2nd Team Name"
                      />
                    </div>

                    <div className="space-y-2 border-t border-rule pt-2.5">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-cobalt">
                        4 Squad players (name &amp; FF UID)
                      </label>
                      <div className="space-y-2">
                        {[0, 1, 2, 3].map((idx) => {
                          const isLeader = idx === 0
                          const currentName = top2Team.player_names?.[idx] ?? (isLeader ? top2Team.captain_name : '')
                          const currentUid = top2Team.player_uids?.[idx] ?? (isLeader ? top2Team.captain_uid || '' : '')

                          return (
                            <div key={idx} className="space-y-1 border border-rule bg-surface p-2">
                              <span className="block text-[10px] font-bold text-ink">
                                {isLeader ? 'Player 1 (Captain / Leader)' : `Player ${idx + 1}`}
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  placeholder={isLeader ? 'Captain Name' : `Player ${idx + 1} Name`}
                                  value={currentName}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    const names = [...(top2Team.player_names || ['', '', '', ''])]
                                    while (names.length < 4) names.push('')
                                    names[idx] = val
                                    setTop2Team({
                                      ...top2Team,
                                      player_names: names,
                                      ...(isLeader ? { captain_name: val } : {}),
                                    })
                                  }}
                                  className="field !min-h-8 !px-2 !py-1 text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="Free Fire UID"
                                  value={currentUid}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '')
                                    const uids = [...(top2Team.player_uids || ['', '', '', ''])]
                                    while (uids.length < 4) uids.push('')
                                    uids[idx] = val
                                    setTop2Team({
                                      ...top2Team,
                                      player_uids: uids,
                                      ...(isLeader ? { captain_uid: val } : {}),
                                    })
                                  }}
                                  className="field !min-h-8 !px-2 !py-1 font-mono text-xs"
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-rule pt-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-muted">Kills</label>
                        <input
                          type="number"
                          value={top2Team.kills}
                          onChange={(e) => setTop2Team({ ...top2Team, kills: parseInt(e.target.value) || 0 })}
                          className="field !min-h-8 !px-2 !py-1 text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-muted">Points</label>
                        <input
                          type="number"
                          value={top2Team.points || 0}
                          onChange={(e) => setTop2Team({ ...top2Team, points: parseInt(e.target.value) || 0 })}
                          className="field !min-h-8 !px-2 !py-1 text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted">Prize won</label>
                      <input
                        type="text"
                        value={top2Team.prize || ''}
                        onChange={(e) => setTop2Team({ ...top2Team, prize: e.target.value })}
                        className="field text-xs font-bold"
                        placeholder="e.g. ₹3,000"
                      />
                    </div>
                  </div>

                  {/* 3rd Place */}
                  <div className="space-y-3 border border-ink border-t-4 border-t-ink bg-paper p-4">
                    <div className="flex items-center justify-between border-b border-rule pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink">
                        3rd Place (2nd Runner Up)
                      </span>
                      {finishRegs.length > 0 && (
                        <select
                          onChange={(e) => {
                            const reg = finishRegs.find((r) => r.id === e.target.value)
                            if (reg) {
                              const names = extractPlayerNames(reg)
                              const uids = extractPlayerUids(reg)
                              setTop3Team({
                                rank: 3,
                                team_name: reg.team_name || reg.captain_name || '',
                                captain_name: names[0] || reg.captain_name || '',
                                captain_uid: uids[0] || reg.captain_free_fire_uid || '',
                                kills: reg.kills || 0,
                                points: 18,
                                prize: '₹2,000',
                                player_names: names,
                                player_uids: uids,
                              })
                            }
                          }}
                          className="border border-ink bg-surface px-1.5 py-0.5 text-xs font-semibold text-ink"
                        >
                          <option value="">-- Autofill from Regs --</option>
                          {finishRegs.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.team_name || r.captain_name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted">Team / squad name</label>
                      <input
                        type="text"
                        value={top3Team.team_name}
                        onChange={(e) => setTop3Team({ ...top3Team, team_name: e.target.value })}
                        className="field text-xs font-bold"
                        placeholder="3rd Team Name"
                      />
                    </div>

                    <div className="space-y-2 border-t border-rule pt-2.5">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-ink">
                        4 Squad players (name &amp; FF UID)
                      </label>
                      <div className="space-y-2">
                        {[0, 1, 2, 3].map((idx) => {
                          const isLeader = idx === 0
                          const currentName = top3Team.player_names?.[idx] ?? (isLeader ? top3Team.captain_name : '')
                          const currentUid = top3Team.player_uids?.[idx] ?? (isLeader ? top3Team.captain_uid || '' : '')

                          return (
                            <div key={idx} className="space-y-1 border border-rule bg-surface p-2">
                              <span className="block text-[10px] font-bold text-ink">
                                {isLeader ? 'Player 1 (Captain / Leader)' : `Player ${idx + 1}`}
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  placeholder={isLeader ? 'Captain Name' : `Player ${idx + 1} Name`}
                                  value={currentName}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    const names = [...(top3Team.player_names || ['', '', '', ''])]
                                    while (names.length < 4) names.push('')
                                    names[idx] = val
                                    setTop3Team({
                                      ...top3Team,
                                      player_names: names,
                                      ...(isLeader ? { captain_name: val } : {}),
                                    })
                                  }}
                                  className="field !min-h-8 !px-2 !py-1 text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="Free Fire UID"
                                  value={currentUid}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '')
                                    const uids = [...(top3Team.player_uids || ['', '', '', ''])]
                                    while (uids.length < 4) uids.push('')
                                    uids[idx] = val
                                    setTop3Team({
                                      ...top3Team,
                                      player_uids: uids,
                                      ...(isLeader ? { captain_uid: val } : {}),
                                    })
                                  }}
                                  className="field !min-h-8 !px-2 !py-1 font-mono text-xs"
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-rule pt-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-muted">Kills</label>
                        <input
                          type="number"
                          value={top3Team.kills}
                          onChange={(e) => setTop3Team({ ...top3Team, kills: parseInt(e.target.value) || 0 })}
                          className="field !min-h-8 !px-2 !py-1 text-xs font-bold text-brand-red"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-muted">Points</label>
                        <input
                          type="number"
                          value={top3Team.points || 0}
                          onChange={(e) => setTop3Team({ ...top3Team, points: parseInt(e.target.value) || 0 })}
                          className="field !min-h-8 !px-2 !py-1 text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-muted">Prize won</label>
                      <input
                        type="text"
                        value={top3Team.prize || ''}
                        onChange={(e) => setTop3Team({ ...top3Team, prize: e.target.value })}
                        className="field text-xs font-bold"
                        placeholder="e.g. ₹2,000"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* REGISTERED TEAMS SCORES & PLACEMENT QUICK EDIT */}
              {finishRegs.length > 0 && (
                <div className="space-y-3 border-t border-rule pt-4">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-ink">
                    <Users size={15} className="text-cobalt" /> All registered teams ({finishRegs.length}) — Edit placements &amp; kills
                  </h4>
                  <div className="max-h-60 divide-y divide-rule overflow-y-auto border border-ink bg-paper">
                    {finishRegs.map((r, i) => (
                      <div key={r.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                        <div>
                          <p className="font-bold text-ink">{r.team_name || r.captain_name}</p>
                          <p className="text-xs text-muted">
                            Captain: {r.captain_name} (FF UID: {r.captain_free_fire_uid})
                          </p>
                          {r.teammate_names && r.teammate_names.length > 0 && (
                            <p className="text-xs text-cobalt">
                              Teammates: {r.teammate_names.join(', ')}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-muted">RANK:</span>
                            <input
                              type="number"
                              placeholder="#"
                              defaultValue={r.placement || i + 1}
                              onBlur={(e) => handleSaveResults(r.id, Number(e.target.value), r.kills || 0)}
                              className="field w-14 !min-h-8 !px-2 !py-1 text-center text-xs font-bold"
                            />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-muted">KILLS:</span>
                            <input
                              type="number"
                              placeholder="Kills"
                              defaultValue={r.kills || 0}
                              onBlur={(e) => handleSaveResults(r.id, r.placement || (i + 1), Number(e.target.value))}
                              className="field w-14 !min-h-8 !px-2 !py-1 text-center text-xs font-bold text-brand-red"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenEditReg(r)}
                            className="btn-secondary btn-sm !min-h-8 !px-2.5 !text-[11px]"
                            title="Edit Team Name, Players & UIDs"
                          >
                            <Edit2 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReg(r.id, r.tournament_id)}
                            className="btn-danger btn-icon !h-8 !w-8"
                            title="Delete Registered Team"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-rule pt-4">
                <button type="submit" className="btn-primary btn-lg w-full">
                  Save &amp; publish tournament results &amp; top 3 teams
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Edit Tournament Card Modal */}
      {editingTourney && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit tournament card">
          <div className="modal-panel relative max-h-[92vh] max-w-lg space-y-4 overflow-y-auto p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setEditingTourney(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h3 className="border-b border-ink pb-3 pr-10 font-sans text-lg font-bold uppercase text-brand-red">
              Edit tournament card
            </h3>

            {editingTourney.status === 'completed' ? (
              <div className="space-y-2 border border-ink border-l-4 border-l-brand-red bg-surface p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-brand-red">
                  <Trophy size={16} />
                  <span>FINISHED TOURNAMENT RESULTS</span>
                </div>
                <p className="text-xs leading-relaxed text-ink">
                  Edit the Top 3 podium squads, player names, player UIDs, or attach images and victory songs from your device.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const t = editingTourney
                    setEditingTourney(null)
                    handleOpenFinishModal(t)
                  }}
                  className="btn-primary btn-sm w-full"
                >
                  <Trophy size={13} /> Edit top 3 squads, UIDs &amp; media
                </button>
              </div>
            ) : (
              <div className="space-y-2 border border-ink border-l-4 border-l-cobalt bg-surface p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-cobalt">
                  <Users size={15} />
                  <span>REGISTERED TEAMS &amp; PLAYERS</span>
                </div>
                <p className="text-xs leading-relaxed text-ink">
                  Edit registered squad names, leader/teammate IGNs, and Free Fire UIDs (automatically updates Points Table &amp; Announcements).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const t = editingTourney
                    setEditingTourney(null)
                    handleViewRegistrations(t)
                  }}
                  className="btn-cobalt btn-sm w-full"
                >
                  <Edit2 size={13} /> View &amp; edit registered teams ({editingTourney.slots_filled || 0})
                </button>
              </div>
            )}

            <form onSubmit={handleSaveEditedTournament} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Tournament title
                </label>
                <input
                  type="text"
                  value={editingTourney.title || ''}
                  onChange={(e) => setEditingTourney({ ...editingTourney, title: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Game mode
                </label>
                <select
                  value={editingTourney.game_mode}
                  onChange={(e) => setEditingTourney({ ...editingTourney, game_mode: e.target.value })}
                  className="field text-xs"
                >
                  <option value="CS SQUAD BATTLE">1. CS SQUAD BATTLE (Clash Squad)</option>
                  <option value="BR SQUAD BATTLE">2. BR SQUAD BATTLE (Battle Royale)</option>
                  <option value="BR SOLO">BR SOLO</option>
                  <option value="DUO DEATHMATCH">DUO DEATHMATCH</option>
                  <option value="GUILD VS GUILD">GUILD VS GUILD</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Prize pool / offers
                </label>
                <input
                  type="text"
                  value={editingTourney.prize_pool || ''}
                  onChange={(e) => setEditingTourney({ ...editingTourney, prize_pool: e.target.value })}
                  className="field"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-bold text-brand-red">
                      REGISTRATION CLOSE DATE &amp; TIME
                    </label>
                    {editRegCloseDate && (
                      <button
                        type="button"
                        onClick={() => setEditRegCloseDate('')}
                        className="text-[10px] font-bold uppercase text-muted hover:text-brand-red"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    value={editRegCloseDate}
                    onChange={(e) => setEditRegCloseDate(e.target.value)}
                    className="field text-xs"
                  />
                  <span className="mt-1 block text-[10px] text-muted">
                    Leave empty for &ldquo;Open until full&rdquo;
                  </span>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink">
                    TOURNAMENT START DATE &amp; TIME *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={editTourneyStartDate}
                    onChange={(e) => setEditTourneyStartDate(e.target.value)}
                    className="field text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Tournament card image
                </label>
                <div className="flex flex-col gap-2.5 border border-rule bg-surface p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-secondary btn-sm cursor-pointer">
                      <Upload size={13} />
                      <span>{uploadingTourneyBanner ? 'Uploading...' : 'Upload image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingTourneyBanner}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) handleTournamentBannerUpload(file, 'edit')
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {editingTourney.banner_url && (
                      <button
                        type="button"
                        onClick={() => setEditingTourney({ ...editingTourney, banner_url: '' })}
                        className="btn-danger btn-sm"
                      >
                        <X size={13} /> Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Image URL (optional)"
                    value={editingTourney.banner_url || ''}
                    onChange={(e) => setEditingTourney({ ...editingTourney, banner_url: e.target.value })}
                    className="field text-xs"
                  />
                  {editingTourney.banner_url && (
                    <img
                      src={editingTourney.banner_url}
                      alt="Tournament card preview"
                      className="aspect-video w-full border border-ink object-cover"
                    />
                  )}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Rules
                </label>
                <textarea
                  rows={3}
                  value={editingTourney.rules || ''}
                  onChange={(e) => setEditingTourney({ ...editingTourney, rules: e.target.value })}
                  className="field min-h-[84px] py-2 text-xs"
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                Update database
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. Admin Manual Team Registration Modal */}
      {adminAddRegModalOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Admin manual team registration">
          <div className="modal-panel relative max-h-[92vh] max-w-xl space-y-4 overflow-y-auto p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setAdminAddRegModalOpen(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="border-b border-ink pb-3 pr-10">
              <h3 className="flex items-center gap-2 font-sans text-lg font-bold uppercase text-brand-red">
                <Plus size={18} /> Admin manual team registration
              </h3>
              <p className="mt-1 text-xs text-muted">
                Register any team (Solo or 4-Player Squad) into any tournament directly.{' '}
                <strong className="text-ink">
                  Admin Override Active: You can register teams even if registrations are closed, full, or completed.
                </strong>
              </p>
            </div>

            <form onSubmit={handleAdminRegisterTeamSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
                  Select tournament *
                </label>
                <select
                  required
                  value={adminRegTourneyId}
                  onChange={(e) => setAdminRegTourneyId(e.target.value)}
                  className="field text-xs"
                >
                  <option value="">-- Choose Tournament --</option>
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.game_mode}) — {t.status === 'registration_open' ? 'REG OPEN' : `${t.status.toUpperCase()} [Admin Allowed]`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
                    Team / squad name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ELITE TITANS"
                    value={adminRegTeamName}
                    onChange={(e) => setAdminRegTeamName(e.target.value)}
                    className="field text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
                    Contact phone number
                  </label>
                  <input
                    type="text"
                    placeholder="+91 9876543210"
                    value={adminRegPhone}
                    onChange={(e) => setAdminRegPhone(e.target.value)}
                    className="field text-xs"
                  />
                </div>
              </div>

              {/* Player 1 - Captain */}
              <div className="space-y-2 border border-ink border-l-4 border-l-brand-red bg-surface p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-brand-red">
                  <User size={13} /> Player 1 (Captain) *
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Captain Name / IGN *"
                    value={adminRegCaptainName}
                    onChange={(e) => setAdminRegCaptainName(e.target.value)}
                    className="field !min-h-9 !px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Captain Free Fire UID *"
                    value={adminRegCaptainUid}
                    onChange={(e) => setAdminRegCaptainUid(e.target.value)}
                    className="field !min-h-9 !px-2.5 font-mono text-xs text-cobalt"
                  />
                </div>
              </div>

              {/* Player 2 */}
              <div className="space-y-2 border border-rule bg-surface p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Player 2 (Teammate 1)</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Player 2 Name"
                    value={adminRegP2Name}
                    onChange={(e) => setAdminRegP2Name(e.target.value)}
                    className="field !min-h-9 !px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Player 2 FF UID"
                    value={adminRegP2Uid}
                    onChange={(e) => setAdminRegP2Uid(e.target.value)}
                    className="field !min-h-9 !px-2.5 font-mono text-xs text-cobalt"
                  />
                </div>
              </div>

              {/* Player 3 */}
              <div className="space-y-2 border border-rule bg-surface p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Player 3 (Teammate 2)</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Player 3 Name"
                    value={adminRegP3Name}
                    onChange={(e) => setAdminRegP3Name(e.target.value)}
                    className="field !min-h-9 !px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Player 3 FF UID"
                    value={adminRegP3Uid}
                    onChange={(e) => setAdminRegP3Uid(e.target.value)}
                    className="field !min-h-9 !px-2.5 font-mono text-xs text-cobalt"
                  />
                </div>
              </div>

              {/* Player 4 */}
              <div className="space-y-2 border border-rule bg-surface p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Player 4 (Teammate 3)</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Player 4 Name"
                    value={adminRegP4Name}
                    onChange={(e) => setAdminRegP4Name(e.target.value)}
                    className="field !min-h-9 !px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Player 4 FF UID"
                    value={adminRegP4Uid}
                    onChange={(e) => setAdminRegP4Uid(e.target.value)}
                    className="field !min-h-9 !px-2.5 font-mono text-xs text-cobalt"
                  />
                </div>
              </div>

              <button type="submit" className="btn-primary w-full">
                Confirm &amp; register team as admin
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 6. Edit Registered Team & Players Modal */}
      <EditRegistrationModal
        registration={editingReg}
        tournamentIdFallback={selectedTourneyId || finishingTourney?.id || ''}
        onClose={() => setEditingReg(null)}
        notify={showNotification}
        onSaved={handleEditedRegSaved}
      />

      {/* 7. Edit Guild Member Modal */}
      {editingMember && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit guild member">
          <div className="modal-panel relative max-h-[92vh] max-w-md space-y-4 overflow-y-auto p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="border-b border-ink pb-3 pr-10">
              <h3 className="font-sans text-lg font-bold uppercase text-brand-red">
                Edit guild member
              </h3>
              <p className="text-xs font-semibold text-muted">
                {editingMember.player_name || editingMember.profiles?.ign || 'ELITE PLAYER'}
              </p>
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
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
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
                    className="field font-bold"
                  />
                  <span className="mt-1 block text-[11px] text-muted">Total kills</span>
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
                    className="field text-xs"
                  >
                    {GUILD_ROLES.map((r) => (
                      <option key={r.rank} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button type="submit" className="btn-primary w-full">
                Save member details
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Guild Modal */}
      {showCreateGuildModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Create new guild">
          <div className="modal-panel relative max-w-md space-y-4 p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setShowCreateGuildModal(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="border-b border-ink pb-3 pr-10">
              <h3 className="font-sans text-lg font-bold uppercase text-brand-red">
                Create new guild
              </h3>
              <p className="mt-1 text-xs text-muted">
                Add a new official guild. You can then insert players specifically into this guild.
              </p>
            </div>
            <form onSubmit={handleCreateGuild} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Guild name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ELITE TITANS"
                  value={newGuildName}
                  onChange={(e) => setNewGuildName(e.target.value)}
                  className="field font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Official competitive secondary squad..."
                  value={newGuildDesc}
                  onChange={(e) => setNewGuildDesc(e.target.value)}
                  className="field min-h-[72px] py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Initial guild glory points
                </label>
                <input
                  type="number"
                  min="0"
                  value={newGuildGlory}
                  onChange={(e) => setNewGuildGlory(e.target.value)}
                  className="field"
                />
              </div>
              <button type="submit" disabled={creatingGuild} className="btn-primary w-full">
                {creatingGuild ? 'Creating guild...' : 'Create guild'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Guild Modal */}
      {showEditGuildModal && guildInfo && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit guild details">
          <div className="modal-panel relative max-w-md space-y-4 p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setShowEditGuildModal(false)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="border-b border-ink pb-3 pr-10">
              <h3 className="font-sans text-lg font-bold uppercase text-brand-red">
                Edit guild details
              </h3>
              <p className="mt-1 text-xs text-muted">
                Update guild name, description, and glory points for &ldquo;{guildInfo.name}&rdquo;.
              </p>
            </div>
            <form onSubmit={handleSaveGuildDetails} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Guild name *
                </label>
                <input
                  type="text"
                  required
                  value={editGuildName}
                  onChange={(e) => setEditGuildName(e.target.value)}
                  className="field font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editGuildDesc}
                  onChange={(e) => setEditGuildDesc(e.target.value)}
                  className="field min-h-[72px] py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Guild glory points
                </label>
                <input
                  type="number"
                  min="0"
                  value={editGuildGlory}
                  onChange={(e) => setEditGuildGlory(e.target.value)}
                  className="field"
                />
              </div>
              <button type="submit" disabled={savingGuild} className="btn-primary w-full">
                {savingGuild ? 'Saving changes...' : 'Save guild details'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Achievement Modal */}
      {editingAch && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit achievement card">
          <div className="modal-panel relative max-w-md space-y-4 p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setEditingAch(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h3 className="border-b border-ink pb-3 pr-10 font-sans text-lg font-bold uppercase text-brand-red">
              Edit achievement card
            </h3>
            <form onSubmit={handleSaveEditedAchievement} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Card title
                </label>
                <input
                  type="text"
                  value={editingAch.name || ''}
                  onChange={(e) => setEditingAch({ ...editingAch, name: e.target.value })}
                  className="field"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                    Player name
                  </label>
                  <input
                    type="text"
                    value={editingAch.player_name || ''}
                    onChange={(e) => setEditingAch({ ...editingAch, player_name: e.target.value })}
                    className="field"
                    placeholder="e.g. PlayerName"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-brand-red">
                    Player FF UID
                  </label>
                  <input
                    type="text"
                    value={editingAch.player_uid || ''}
                    onChange={(e) => setEditingAch({ ...editingAch, player_uid: e.target.value })}
                    className="field font-mono text-cobalt"
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingAch.description || ''}
                  onChange={(e) => setEditingAch({ ...editingAch, description: e.target.value })}
                  className="field min-h-[72px] py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Image / badge URL
                </label>
                <input
                  type="text"
                  value={editingAch.icon_url || ''}
                  onChange={(e) => setEditingAch({ ...editingAch, icon_url: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  XP reward
                </label>
                <input
                  type="number"
                  value={editingAch.xp_reward || 500}
                  onChange={(e) => setEditingAch({ ...editingAch, xp_reward: parseInt(e.target.value) || 0 })}
                  className="field"
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                Update achievement card
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Home Card Modal */}
      {editingHomeCard && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Edit home card">
          <div className="modal-panel relative max-w-md space-y-4 p-5 text-ink sm:p-6">
            <button
              type="button"
              onClick={() => setEditingHomeCard(null)}
              className="btn-ghost btn-icon absolute right-4 top-4"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h3 className="border-b border-ink pb-3 pr-10 font-sans text-lg font-bold uppercase text-brand-red">
              Edit home card / stat
            </h3>
            <form onSubmit={handleSaveEditedHomeCard} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Title / name
                </label>
                <input
                  type="text"
                  value={editingHomeCard.title || ''}
                  onChange={(e) => setEditingHomeCard({ ...editingHomeCard, title: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Stat number / value
                </label>
                <input
                  type="text"
                  value={editingHomeCard.stat_number || ''}
                  onChange={(e) => setEditingHomeCard({ ...editingHomeCard, stat_number: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-muted">
                  Subtitle / stat label
                </label>
                <input
                  type="text"
                  value={editingHomeCard.stat_label || editingHomeCard.subtitle || ''}
                  onChange={(e) =>
                    setEditingHomeCard({ ...editingHomeCard, stat_label: e.target.value, subtitle: e.target.value })
                  }
                  className="field"
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                Save home card
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
