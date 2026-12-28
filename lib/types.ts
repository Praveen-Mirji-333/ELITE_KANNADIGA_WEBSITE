// TypeScript Interfaces for ELITE ಕನ್ನಡಿಗ Gaming Platform

export interface Profile {
  id: string
  player_id: string
  username: string
  ign: string
  email?: string
  free_fire_uid?: string
  raw_password?: string
  full_name?: string
  phone?: string
  location?: string
  instagram?: string
  discord?: string
  avatar_url?: string
  banner_url?: string
  bio?: string
  guild_id?: string
  total_xp: number
  level: number
  login_streak: number
  longest_login_streak: number
  last_login_date?: string
  is_public: boolean
  created_at: string
  updated_at?: string
  role?: 'user' | 'moderator' | 'admin'
}

export interface AdminPlayerRecord {
  id: string
  player_id: string
  ign: string
  username: string
  full_name?: string
  free_fire_uid: string
  email: string
  raw_password?: string
  role: 'admin' | 'user'
  total_xp: number
  level: number
  login_streak: number
  longest_login_streak?: number
  last_login_date?: string
  created_at?: string
  avatar_url?: string | null
}

export interface HomeCard {
  id: string
  section: 'HERO_STATS' | 'ARENA_HIGHLIGHTS' | 'COMMUNITY_FEATURES' | 'COMMUNITY_STATS'
  title: string
  subtitle?: string
  stat_number?: string
  stat_label?: string
  image_url?: string
  link_url?: string
  display_order: number
  is_active: boolean
  show_on_mobile?: boolean
  show_on_desktop?: boolean
  created_at?: string
}

export interface HomeBanner {
  id: string
  title: string
  subtitle?: string
  badge_text?: string
  image_url: string
  mobile_image_url?: string
  image_width?: number | null
  image_height?: number | null
  link_url?: string
  cta_label?: string
  show_caption_bar?: boolean
  display_order: number
  is_active: boolean
  show_on_mobile?: boolean
  show_on_desktop?: boolean
  created_at?: string
  updated_at?: string
}

export interface HeroShowcaseSlide {
  id: string
  title: string
  image_url: string
  image_width?: number | null
  image_height?: number | null
  display_order: number
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface LeaderboardSection {
  id: string
  name: string
  slug: string
  icon_name: string
  description?: string
  display_order: number
  is_active: boolean
}

export interface TopTeamDetail {
  rank: 1 | 2 | 3
  team_name: string
  captain_name: string
  captain_uid?: string
  kills: number
  points?: number
  prize?: string
  player_names?: string[]
  player_uids?: string[]
  team_logo_url?: string
  champions_image_url?: string
  results_bgm_url?: string
}

export interface Tournament {
  id: string
  title: string
  slug: string
  description?: string
  banner_url?: string
  game_mode: string
  map: string
  tournament_type: string
  entry_type: 'SOLO' | 'SQUAD' | 'GUILD'
  prize_pool: string
  max_slots: number
  slots_filled?: number
  registration_start: string
  registration_end?: string | null
  tournament_start: string
  status: 'draft' | 'upcoming' | 'registration_open' | 'full' | 'live' | 'completed' | 'cancelled'
  rules?: string
  created_by?: string
  created_at: string
  top_3_teams?: TopTeamDetail[]
  champions_image_url?: string
  results_bgm_url?: string
}

export interface BGMOption {
  id: string
  label: string
  url: string
}

export const PRESET_BGMS: BGMOption[] = [
  { id: 'kgf-entry', label: '🔥 KGF Entry Theme (MP4 Audio)', url: '/audio/bgm/kgf-entry.mp4' },
  { id: 'champions-anthem', label: '🏆 Champions Victory Anthem', url: '/audio/bgm/champions-anthem.wav' },
  { id: 'booyah-glory', label: '🔥 Booyah Glory Esports', url: '/audio/bgm/booyah-glory.wav' },
  { id: 'epic-arena', label: '⚡ Epic Arena Celebration', url: '/audio/bgm/epic-arena.wav' },
  { id: 'kannada-warriors', label: '👑 Kannada Warriors Theme', url: '/audio/bgm/kannada-warriors.wav' },
]

export const PRESET_CHAMPION_IMAGES = [
  { label: '👑 Elite Kannadiga (Throne & Trophy)', url: '/images/carousel-elite-kannadiga.jpg' },
  { label: '🦁 Elite Army Squad (Golden Lion Crest)', url: '/images/carousel-elite-army.jpg' },
]

export interface TournamentRegistration {
  id: string
  tournament_id: string
  user_id: string | null
  team_name?: string
  captain_name?: string
  captain_free_fire_uid?: string
  phone_number?: string
  teammate_uids?: string[]
  teammate_names?: string[]
  registration_status: 'confirmed' | 'waitlist' | 'cancelled'
  registered_at: string
  checked_in_at?: string
  placement?: number
  kills?: number
  result_verified: boolean
  is_eliminated?: boolean
  elimination_reason?: string
  eliminated_at?: string
  tournaments?: Tournament
}

export interface ArchivedTournamentTeamSnapshot {
  id: string
  tournament_id: string
  team_name?: string
  captain_name?: string
  captain_free_fire_uid?: string
  teammate_uids?: string[]
  teammate_names?: string[]
  registration_status: 'confirmed' | 'waitlist' | 'cancelled'
  registered_at: string
  placement?: number | null
  kills?: number
  result_verified: boolean
  is_eliminated?: boolean
  elimination_reason?: string
  eliminated_at?: string
  captain_avatar_url?: string | null
  teammate_avatar_urls?: (string | null)[]
}

export interface TournamentArchive {
  id: string
  tournament_id: string
  title: string
  slug?: string
  description?: string
  banner_url?: string
  game_mode: string
  map: string
  tournament_type?: string
  entry_type?: 'SOLO' | 'SQUAD' | 'GUILD' | string
  prize_pool: string
  max_slots: number
  slots_filled: number
  tournament_start: string
  status: string
  rules?: string
  champions_image_url?: string
  results_bgm_url?: string
  top_3_teams?: TopTeamDetail[]
  registrations_snapshot: ArchivedTournamentTeamSnapshot[]
  player_avatars?: Record<string, string>
  league_snapshot?: Record<string, any> | null
  playoff_snapshot?: Record<string, any> | null
  archived_at: string
  updated_at?: string
}

export interface Guild {
  id: string
  name: string
  slug: string
  description?: string
  logo_url?: string
  banner_url?: string
  leader_id?: string
  glory_points: number
  member_count?: number
  total_kills?: number
  created_at: string
}

export type GuildRole =
  | '👑 Leader'
  | '🎖️ Co-Leader'
  | '⭐⭐⭐ Commander'
  | '⭐⭐ Senior Officer'
  | '⭐ Officer'
  | '🔰 Junior Officer'
  | '🛡️ Elder'
  | '👤 Member'
  | string

export interface GuildMember {
  id: string
  guild_id: string
  user_id: string
  guild_role: GuildRole
  glory_contributed: number
  joined_at: string
  status: 'pending' | 'active' | 'declined'
  profile?: Profile
  profiles?: Profile
  player_name?: string
  free_fire_uid?: string
  ranking?: number
  kills?: number
}

export type GuildChallengeStatus =
  | 'pending'
  | 'accepted'
  | 'challenger_won'
  | 'defender_won'
  | 'declined'

export interface GuildChallenge {
  id: string
  guild_id: string
  challenger_member_id: string
  challenger_user_id: string
  challenger_name: string
  challenger_uid?: string
  challenger_role: string
  challenger_glory: number
  defender_member_id: string
  defender_user_id: string
  defender_name: string
  defender_uid?: string
  defender_role: string
  defender_glory: number
  status: GuildChallengeStatus
  note?: string
  created_at: string
  updated_at?: string
}

export interface GuildHallOfFameEntry {
  id: string
  guild_id: string
  member_id?: string | null
  user_id?: string | null
  ign: string
  tag: string
  image_url?: string | null
  free_fire_uid?: string | null
  display_order: number
  created_at?: string
  updated_at?: string
}

export interface GuildHallOfFameApplication {
  id: string
  guild_id: string
  cycle_key: string
  member_id?: string | null
  user_id?: string | null
  ign: string
  tag: string
  image_url: string
  free_fire_uid?: string | null
  note?: string | null
  status: 'pending' | 'inducted' | 'rejected'
  created_at: string
}

export interface GuildHallOfFameCycleVotes {
  voter_keys: string[]
  tallies: Record<string, number>
  window_override?: boolean
}

export interface GuildTest {
  id: string
  title: string
  test_date: string
  weekday: string
  time_slot: string
  guild_id?: string | null
  notes?: string
  is_registration_open: boolean
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export type GuildTestRegistrationStatus =
  | 'registered'
  | 'selected'
  | 'tested'
  | 'rejected'

export interface GuildTestRegistration {
  id: string
  guild_test_id: string
  user_id?: string | null
  player_name: string
  free_fire_uid: string
  status: GuildTestRegistrationStatus
  selected_at?: string | null
  selection_order?: number | null
  created_at: string
}

export interface XPTransaction {
  id: string
  user_id: string
  amount: number
  source_type: 'daily_login' | 'qna_quiz' | 'tournament_participation' | 'tournament_win' | 'achievement_unlock' | 'clip_approved' | 'guild_event' | 'admin_adjustment'
  source_id?: string
  description: string
  created_at: string
}

export interface Achievement {
  id: string
  name: string
  slug: string
  description: string
  icon_url?: string
  achievement_type: string
  requirement_config?: Record<string, any>
  xp_reward: number
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'
  is_active: boolean
  player_name?: string
  player_uid?: string
  avatar_url?: string
  unlocked?: boolean
}

export interface QnAQuestion {
  id: string
  question: string
  category: string
  options: string[]
  explanation?: string
  xp_reward: number
  is_active: boolean
}

export interface QnAAttempt {
  id: string
  user_id: string
  question_id: string
  selected_answer: number
  is_correct: boolean
  xp_earned: number
  attempted_at: string
}

export interface Giveaway {
  id: string
  title: string
  description: string
  prize_description: string
  banner_url?: string
  start_at: string
  end_at: string
  status: 'draft' | 'active' | 'ended' | 'drawn' | 'cancelled'
}

export interface CommunityClip {
  id: string
  user_id: string
  title: string
  video_url: string
  thumbnail_url?: string
  category: string
  moderation_status: 'pending' | 'approved' | 'rejected'
  created_at: string
  player_name?: string
}

export interface Announcement {
  id: string
  title: string
  slug: string
  content: string
  category: string
  thumbnail_url?: string
  published: boolean
  published_at: string
}

export interface NotificationItem {
  id: string
  user_id: string
  title: string
  message: string
  notification_type: string
  link?: string
  read_at?: string
  created_at: string
}

export interface AuditLog {
  id: string
  actor_id?: string
  action: string
  entity_type: string
  entity_id?: string
  metadata?: Record<string, any>
  created_at: string
}

// ==========================================
// LEAGUE / SEASON SYSTEM
// ==========================================

export type LeagueSeasonStatus = 'draft' | 'active' | 'completed' | 'archived'
export type LeagueTeamStatus = 'active' | 'excluded' | 'withdrawn'
export type LeaguePairingStatus = 'scheduled' | 'locked' | 'completed' | 'cancelled'

export interface LeagueSeason {
  id: string
  tournament_id: string
  season_number: number
  name: string
  matches_per_team: number
  win_points: number
  current_round: number
  status: LeagueSeasonStatus
  created_at: string
  updated_at?: string
}

export interface LeagueSeasonTeam {
  id: string
  season_id: string
  registration_id: string
  status: LeagueTeamStatus
  team_name: string
  captain_name?: string | null
  is_eliminated?: boolean
  elimination_reason?: string
  created_at?: string
}

export interface LeaguePairing {
  id: string
  season_id: string
  round_number: number
  match_number: number
  team_a_id: string
  team_b_id: string
  status: LeaguePairingStatus
  label?: string | null
  locked_at?: string | null
  created_at?: string
  updated_at?: string
}

export interface LeagueMatchResult {
  id: string
  pairing_id: string
  season_id: string
  team_a_score: number
  team_b_score: number
  team_a_rounds_lost?: number
  team_b_rounds_lost?: number
  winner_id: string
  created_at?: string
  updated_at?: string
}

export interface LeagueStanding {
  teamId: string
  teamName: string
  played: number
  wins: number
  losses: number
  points: number
  roundsLost: number
  scoreFor: number
  scoreAgainst: number
  diff: number
  rank: number
  isEliminated?: boolean
  eliminationReason?: string
}

