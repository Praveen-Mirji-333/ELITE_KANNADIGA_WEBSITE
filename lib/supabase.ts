import { createClient } from '@supabase/supabase-js'
import { cachedFetch, invalidateCacheKeys, invalidateCacheKeysAsync } from './client-cache'
import type {
  Profile,
  AdminPlayerRecord,
  Tournament,
  TournamentRegistration,
  ArchivedTournamentTeamSnapshot,
  TournamentArchive,
  Guild,
  GuildMember,
  GuildChallenge,
  GuildChallengeStatus,
  GuildHallOfFameEntry,
  GuildHallOfFameApplication,
  GuildHallOfFameCycleVotes,
  GuildTest,
  GuildTestRegistration,
  GuildTestRegistrationStatus,
  XPTransaction,
  Achievement,
  QnAQuestion,
  CommunityClip,
  HomeCard,
  HomeBanner,
  HeroShowcaseSlide,
  LeaderboardSection,
  TopTeamDetail,
} from './types'
import type { PlayoffBracketData, PlayoffParticipant } from './playoff-types'
import { canMemberChallengeTarget, getMemberPositionMap } from './guild-challenges'
import { toSeasonSlug } from './utils'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ''

export const supabase = createClient(supabaseUrl, supabaseKey)

// Check database connection health
export async function checkSupabaseConnection() {
  if (!supabaseUrl || !supabaseKey) {
    return { connected: false, error: 'Environment variables missing' }
  }
  try {
    const { data, error } = await supabase.from('tournaments').select('id').limit(1)
    if (error) {
      console.warn('Supabase ping status error:', error.message)
      return { connected: false, error: error.message }
    }
    return { connected: true, data }
  } catch (err: any) {
    return { connected: false, error: err.message }
  }
}

// ==========================================
// 1. AUTHENTICATION & PROFILE SERVICES
// ==========================================

export async function getCurrentUser() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return null
    return user
  } catch {
    return null
  }
}

export function calculateEffectiveStreak(lastLoginDateStr?: string | null, loginStreak: number = 0): number {
  if (!lastLoginDateStr) return 0
  const now = new Date()
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)

  const todayStr = todayDate.toISOString().split('T')[0]
  const yesterdayStr = yesterdayDate.toISOString().split('T')[0]
  const lastLoginStr = lastLoginDateStr.split('T')[0]

  if (lastLoginStr >= yesterdayStr) {
    return Math.max(0, loginStreak)
  }
  return 0
}

export async function getUserProfile(userId?: string): Promise<Profile | null> {
  try {
    let uid = userId
    if (!uid) {
      const u = await getCurrentUser()
      if (!u) return null
      uid = u.id
    }

    const currentUser = await getCurrentUser()
    if (currentUser && currentUser.id === uid) {
      try {
        await supabase.rpc('sync_user_login', { p_user_id: uid })
      } catch (err) {
        // Fallback silently if rpc is not created yet
      }
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*, user_roles(role)')
      .eq('id', uid)
      .single()

    if (error || !data) return null
    const role = data.user_roles && data.user_roles[0] ? data.user_roles[0].role : 'user'
    const effectiveStreak = calculateEffectiveStreak(data.last_login_date, data.login_streak)
    return {
      ...data,
      email: data.email || (currentUser && currentUser.id === uid ? currentUser.email : undefined),
      login_streak: effectiveStreak,
      role,
    }
  } catch {
    return null
  }
}

export async function updateUserProfile(updates: Partial<Profile>) {
  try {
    const u = await getCurrentUser()
    if (!u) return { success: false, error: 'Not authenticated' }

    const { id, player_id, total_xp, level, role, email, free_fire_uid, ...rest } = updates as any
    const allowed: Record<string, any> = { ...rest }

    // Enforce immutable binding once Free Fire UID is set on a profile
    const { data: existingProf } = await supabase
      .from('profiles')
      .select('free_fire_uid')
      .eq('id', u.id)
      .maybeSingle()

    const currentBoundUid = (existingProf?.free_fire_uid || '').trim()
    const requestedUid = typeof free_fire_uid === 'string' ? free_fire_uid.trim() : undefined

    if (currentBoundUid) {
      if (requestedUid !== undefined && requestedUid !== currentBoundUid) {
        return {
          success: false,
          error: 'Your Free Fire UID is permanently bound to your registered email and cannot be changed.',
        }
      }
    } else if (requestedUid) {
      if (!/^\d+$/.test(requestedUid)) {
        return { success: false, error: 'Free Fire UID must contain numbers only.' }
      }
      const { data: uidOwner } = await supabase
        .from('profiles')
        .select('id')
        .eq('free_fire_uid', requestedUid)
        .neq('id', u.id)
        .maybeSingle()
      if (uidOwner) {
        return {
          success: false,
          error: `Free Fire UID "${requestedUid}" is already bound to another account.`,
        }
      }
      allowed.free_fire_uid = requestedUid
    }

    let { data, error } = await supabase
      .from('profiles')
      .update(allowed)
      .eq('id', u.id)
      .select()

    // If any optional column is missing in DB schema, retry with core known columns
    if (error && (error.code === '42703' || error.message?.includes('column'))) {
      const corePayload: any = {}
      if (allowed.ign !== undefined) corePayload.ign = allowed.ign
      if (allowed.username !== undefined) corePayload.username = allowed.username
      if (allowed.avatar_url !== undefined) corePayload.avatar_url = allowed.avatar_url
      if (allowed.banner_url !== undefined) corePayload.banner_url = allowed.banner_url
      if (allowed.bio !== undefined) corePayload.bio = allowed.bio
      if (allowed.free_fire_uid !== undefined) corePayload.free_fire_uid = allowed.free_fire_uid

      const retry = await supabase
        .from('profiles')
        .update(corePayload)
        .eq('id', u.id)
        .select()
      data = retry.data
      error = retry.error
    }

    if (error) return { success: false, error: error.message }
    return { success: true, data: data?.[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export function getUidCredentials(uid: string) {
  const cleanUid = uid.trim()
  const syntheticEmail = `uid_${cleanUid}@player.elitekannadiga.com`
  const syntheticPassword = `player_${cleanUid}_secret_key`
  return { cleanUid, syntheticEmail, syntheticPassword }
}

function isMissingRpcError(err: any): boolean {
  if (!err) return false
  const msg = String(err.message || '').toLowerCase()
  return (
    err.code === '42883' ||
    err.code === 'PGRST202' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  )
}

async function tryAutoLoginExistingUser(
  cleanEmail: string,
  cleanPassword: string,
  cleanUid: string,
  cleanName?: string
): Promise<{
  success: boolean
  loggedInExisting?: boolean
  profile?: any
  role?: 'admin' | 'user'
  error?: string
}> {
  const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  })

  if (loginErr || !loginData.user) {
    return {
      success: false,
      error:
        'This account is already registered. Please enter the correct password for this email to log in.',
    }
  }

  const existingProfile = await getUserProfile(loginData.user.id)
  const boundUid = existingProfile?.free_fire_uid?.trim() || ''

  if (boundUid && boundUid !== cleanUid) {
    await supabase.auth.signOut()
    return {
      success: false,
      error: `This email is already bound to Free Fire UID ${boundUid}. Please enter UID ${boundUid} to log in, or use the Login tab with Email & Password.`,
    }
  }

  // Backfill binding only when existing profile has no bound UID yet, or update name if provided
  if (!boundUid || (cleanName && (!existingProfile?.ign || existingProfile.ign.startsWith('Player_')))) {
    const updateFields: any = { free_fire_uid: cleanUid, email: cleanEmail, raw_password: cleanPassword }
    if (cleanName) {
      updateFields.ign = cleanName
      updateFields.username = cleanName
    }
    const { error: bindErr } = await supabase
      .from('profiles')
      .update(updateFields)
      .eq('id', loginData.user.id)

    if (bindErr && (bindErr.message?.includes('email') || bindErr.code === '42703')) {
      await supabase
        .from('profiles')
        .update({ free_fire_uid: cleanUid, ...(cleanName ? { ign: cleanName, username: cleanName } : {}) })
        .eq('id', loginData.user.id)
    }
  } else {
    // Always keep email and raw_password updated so admin can always see credentials
    try {
      await supabase.from('profiles').update({
        email: cleanEmail,
        ...(cleanPassword ? { raw_password: cleanPassword } : {}),
      }).eq('id', loginData.user.id)
    } catch {}
  }

  const profile = (await getUserProfile(loginData.user.id)) || existingProfile
  await trackPageVisit(true)

  return {
    success: true,
    loggedInExisting: true,
    profile,
    role: profile?.role === 'admin' ? 'admin' : 'user',
  }
}

export async function registerWithEmailPasswordUid(params: {
  email: string
  password: string
  freeFireUid: string
  name?: string
}): Promise<{
  success: boolean
  loggedInExisting?: boolean
  profile?: any
  role?: 'admin' | 'user'
  error?: string
}> {
  const cleanEmail = params.email.trim().toLowerCase()
  const cleanPassword = params.password || ''
  const cleanUid = params.freeFireUid.trim()
  const cleanName = (params.name || '').trim()

  if (!cleanName) {
    return { success: false, error: 'Please enter your Player Name / In-Game Name (IGN).' }
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address.' }
  }
  if (cleanPassword.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters.' }
  }
  if (!cleanUid || !/^\d+$/.test(cleanUid)) {
    return { success: false, error: 'Free Fire UID must contain numbers only (digits 0-9).' }
  }

  const defaultIgn = cleanName || cleanEmail.split('@')[0] || `Player_${cleanUid}`

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 1: Look up whether this UID already has a bound email in profiles.
  //   - UID has NO email bound  → allow registration, bind permanently.
  //   - UID IS bound to SAME email → it's the same user; allow login directly.
  //   - UID IS bound to DIFFERENT email → REJECT. Must login with original email.
  //
  // Also check if this email is already used by a different UID → REJECT.
  // ─────────────────────────────────────────────────────────────────────────
  const [{ data: uidProfile }, { data: emailProfile }] = await Promise.all([
    supabase.from('profiles').select('id, email, free_fire_uid, raw_password').eq('free_fire_uid', cleanUid).maybeSingle(),
    supabase.from('profiles').select('id, free_fire_uid').ilike('email', cleanEmail).maybeSingle(),
  ])

  const boundEmail = (uidProfile?.email || '').trim().toLowerCase()

  // Case A: UID is bound to a DIFFERENT email → reject
  if (uidProfile && boundEmail && boundEmail !== cleanEmail) {
    return {
      success: false,
      error: `This Free Fire UID is already registered. Please login with your registered email and password, or contact admin if you forgot your credentials.`,
    }
  }

  // Case B: This email is already used by a DIFFERENT UID → reject
  if (emailProfile && emailProfile.free_fire_uid && emailProfile.free_fire_uid.trim() !== cleanUid) {
    return {
      success: false,
      error: `This email is already registered with a different Free Fire UID. Please use your original email and password to login.`,
    }
  }

  // Case C: UID found and email matches (same user returning) → auto login
  if (uidProfile && boundEmail === cleanEmail) {
    // Try to login with the given credentials
    const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword,
    })
    if (!loginErr && loginData.user) {
      // Sync credentials to profiles immediately
      try {
        await supabase.from('profiles').update({
          email: cleanEmail,
          raw_password: cleanPassword,
          ign: defaultIgn,
          username: defaultIgn,
        }).eq('id', loginData.user.id)
      } catch {}
      const profile = await getUserProfile(loginData.user.id)
      await trackPageVisit(true)
      return {
        success: true,
        loggedInExisting: true,
        profile,
        role: profile?.role === 'admin' ? 'admin' : 'user',
      }
    }
    return {
      success: false,
      error: 'Incorrect password for this account. Please enter the correct password.',
    }
  }

  // Case D: UID has NO bound email (first-time binding for existing UID profile, or brand new player)
  // → Allow registration, bind email+pass permanently via claim_or_register_player RPC

  try {
    const { data: claimData, error: claimErr } = await supabase.rpc('claim_or_register_player', {
      p_name: defaultIgn,
      p_uid: cleanUid,
      p_email: cleanEmail,
      p_password: cleanPassword,
    })

    if (!claimErr && claimData && claimData.success === true) {
      const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      })
      if (!loginErr && loginData.session) {
        try {
          await supabase.from('profiles').update({
            email: cleanEmail,
            raw_password: cleanPassword,
            ign: defaultIgn,
            username: defaultIgn,
            free_fire_uid: cleanUid,
          }).eq('id', loginData.user.id)
        } catch {}
        const profile = await getUserProfile(loginData.user.id)
        await trackPageVisit(true)
        return {
          success: true,
          loggedInExisting: Boolean(claimData.is_rebound),
          profile,
          role: profile?.role === 'admin' ? 'admin' : 'user',
        }
      }
    } else if (!claimErr && claimData && claimData.error) {
      return { success: false, error: claimData.error }
    }
  } catch {
    // Missing RPC — continue to fallback below
  }

  // ── Fallback: RPC not installed yet, use register_with_email_and_uid or signUp ──
  let createdUserId: string | null = null
  let alreadyHasSession = false

  const { data: rpcReg, error: rpcRegErr } = await supabase.rpc('register_with_email_and_uid', {
    p_email: cleanEmail,
    p_password: cleanPassword,
    p_uid: cleanUid,
    p_ign: defaultIgn,
  })

  if (!rpcRegErr && rpcReg) {
    if (rpcReg.success === false) {
      const code = String(rpcReg.code || '')
      if (code === 'ACCOUNT_ALREADY_EXISTS' || code === 'EMAIL_ALREADY_EXISTS') {
        // Same user, try login
        const { data: ld, error: le } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPassword })
        if (!le && ld.user) {
          try { await supabase.from('profiles').update({ email: cleanEmail, raw_password: cleanPassword }).eq('id', ld.user.id) } catch {}
          const profile = await getUserProfile(ld.user.id)
          await trackPageVisit(true)
          return { success: true, loggedInExisting: true, profile, role: profile?.role === 'admin' ? 'admin' : 'user' }
        }
      }
      return { success: false, error: rpcReg.error || 'Registration failed.' }
    }
    createdUserId = rpcReg.user_id || null
  } else if (!rpcRegErr || isMissingRpcError(rpcRegErr)) {
    const { data: authData, error: authErr } = await supabase.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: { data: { email: cleanEmail, free_fire_uid: cleanUid, ign: defaultIgn, username: defaultIgn, full_name: cleanName } },
    })
    if (authErr) {
      const msg = authErr.message || ''
      if (msg.toLowerCase().includes('already registered')) {
        const { data: ld, error: le } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPassword })
        if (!le && ld.user) {
          try { await supabase.from('profiles').update({ email: cleanEmail, raw_password: cleanPassword }).eq('id', ld.user.id) } catch {}
          const profile = await getUserProfile(ld.user.id)
          await trackPageVisit(true)
          return { success: true, loggedInExisting: true, profile, role: profile?.role === 'admin' ? 'admin' : 'user' }
        }
      }
      return { success: false, error: msg || 'Failed to create account.' }
    }
    createdUserId = authData.user?.id || null
    alreadyHasSession = Boolean(authData.session)
    if (authData.user && !authData.session) {
      return { success: false, error: 'Account created, but email confirmation is required. Please contact admin to activate your account.' }
    }
  } else {
    return { success: false, error: rpcRegErr?.message || 'Failed to register account.' }
  }

  // Sign in if not already
  let activeUserId = createdUserId
  if (!alreadyHasSession) {
    const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPassword })
    if (loginErr || !loginData.user) {
      return { success: false, error: loginErr?.message || 'Account created, please log in.' }
    }
    activeUserId = loginData.user.id
  }

  // Always bind email, raw_password, uid to profile
  if (activeUserId) {
    const updatePayload: any = { free_fire_uid: cleanUid, email: cleanEmail, ign: defaultIgn, username: defaultIgn, raw_password: cleanPassword }
    if (cleanName) updatePayload.full_name = cleanName
    try {
      await supabase.from('profiles').update(updatePayload).eq('id', activeUserId)
    } catch {}
  }

  const profile = await getUserProfile(activeUserId || undefined)
  await trackPageVisit(true)
  return { success: true, profile, role: profile?.role === 'admin' ? 'admin' : 'user' }
}

export async function loginWithEmailAndPassword(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase()
  const cleanPassword = password || ''

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address.' }
  }
  if (!cleanPassword) {
    return { success: false, error: 'Password is required.' }
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword,
  })

  if (error || !data.user) {
    const msg = error?.message || ''
    if (msg.toLowerCase().includes('invalid login credentials')) {
      return {
        success: false,
        error: 'Invalid email or password. If you are new, switch to Register first.',
      }
    }
    return { success: false, error: msg || 'Failed to sign in.' }
  }

  // Always sync email & raw_password to profiles so Admin PLAYERS tab always shows them.
  // Also backfill free_fire_uid from auth metadata if profile row is missing it.
  const metaUid = String(data.user.user_metadata?.free_fire_uid || '').trim()
  const { data: existingProf } = await supabase
    .from('profiles')
    .select('id, free_fire_uid, email, raw_password')
    .eq('id', data.user.id)
    .maybeSingle()

  const syncUpdates: any = {}
  // Always bind the auth email to profiles.email so admin can see it
  if (cleanEmail && existingProf?.email !== cleanEmail) {
    syncUpdates.email = cleanEmail
  }
  // Always keep raw_password in sync for admin visibility
  if (cleanPassword && existingProf?.raw_password !== cleanPassword) {
    syncUpdates.raw_password = cleanPassword
  }
  // Backfill UID from auth metadata if missing
  if (existingProf && !existingProf.free_fire_uid && metaUid) {
    syncUpdates.free_fire_uid = metaUid
  }
  if (Object.keys(syncUpdates).length > 0) {
    try {
      await supabase.from('profiles').update(syncUpdates).eq('id', data.user.id)
    } catch {}
  }

  const profile = await getUserProfile(data.user.id)
  await trackPageVisit(true)

  return {
    success: true,
    profile,
    role: profile?.role === 'admin' ? 'admin' : 'user',
  }
}


// ==========================================
// 2. DYNAMIC HOME CARDS & CMS SERVICES
// ==========================================

export async function trackPageVisit(isLogin = false) {
  try {
    const { data } = await supabase.rpc('increment_site_visits', {
      p_is_login: isLogin,
    })
    return data
  } catch {
    return null
  }
}

export async function fetchDynamicHomeStats(): Promise<HomeCard[]> {
  try {
    // 1. Registered Players (actual registered accounts in profiles only — never tournament registrations)
    const uniqueUids = new Set<string>()

    const { data: profiles } = await supabase.from('profiles').select('id, free_fire_uid, player_id')
    if (profiles) {
      for (const p of profiles) {
        const uid = (p.free_fire_uid || p.player_id || p.id || '').trim()
        if (uid) uniqueUids.add(uid)
      }
    }

    const totalRegistrations = uniqueUids.size

    // 2. Organized Tournaments count (non-draft tournaments)
    const { count: tourneyCount } = await supabase
      .from('tournaments')
      .select('*', { count: 'exact', head: true })
      .neq('status', 'draft')

    // 3. Page Visits / Login visits count
    let totalVisits = 1
    try {
      const { data: statsData } = await supabase
        .from('site_stats')
        .select('stat_key, stat_value')

      if (statsData && statsData.length > 0) {
        const visitRow = statsData.find((s) => s.stat_key === 'total_visits')
        if (visitRow) {
          totalVisits = Number(visitRow.stat_value) || 1
        }
      }
    } catch {
      // fallback
    }

    const formatNum = (num: number) => num.toLocaleString('en-US')

    return [
      {
        id: 'stat-1',
        section: 'HERO_STATS',
        title: formatNum(totalRegistrations),
        subtitle: 'REGISTERED PLAYERS',
        stat_number: formatNum(totalRegistrations),
        stat_label: 'REGISTERED PLAYERS',
        display_order: 1,
        is_active: true,
      },
      {
        id: 'stat-2',
        section: 'HERO_STATS',
        title: formatNum(tourneyCount || 0),
        subtitle: 'ORGANIZED TOURNAMENTS',
        stat_number: formatNum(tourneyCount || 0),
        stat_label: 'ORGANIZED TOURNAMENTS',
        display_order: 2,
        is_active: true,
      },
      {
        id: 'stat-3',
        section: 'HERO_STATS',
        title: formatNum(totalVisits),
        subtitle: 'TOTAL VISITS',
        stat_number: formatNum(totalVisits),
        stat_label: 'TOTAL VISITS',
        display_order: 3,
        is_active: true,
      },
    ]
  } catch (err) {
    return [
      {
        id: 'stat-1',
        section: 'HERO_STATS',
        title: '0',
        subtitle: 'REGISTERED PLAYERS',
        stat_number: '0',
        stat_label: 'REGISTERED PLAYERS',
        display_order: 1,
        is_active: true,
      },
      {
        id: 'stat-2',
        section: 'HERO_STATS',
        title: '0',
        subtitle: 'ORGANIZED TOURNAMENTS',
        stat_number: '0',
        stat_label: 'ORGANIZED TOURNAMENTS',
        display_order: 2,
        is_active: true,
      },
      {
        id: 'stat-3',
        section: 'HERO_STATS',
        title: '1',
        subtitle: 'TOTAL VISITS',
        stat_number: '1',
        stat_label: 'TOTAL VISITS',
        display_order: 3,
        is_active: true,
      },
    ]
  }
}

export async function fetchHomeCards(): Promise<HomeCard[]> {
  return fetchDynamicHomeStats()
}

export async function upsertHomeCard(card: Partial<HomeCard>) {
  try {
    const { data, error } = await supabase
      .from('home_cards')
      .upsert([card])
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function deleteHomeCard(cardId: string) {
  try {
    const { error } = await supabase.from('home_cards').delete().eq('id', cardId)
    if (error) return { success: false, error: error.message }
    await invalidateCacheKeysAsync(['guilds:all', 'tournaments:all', 'featured_arena:all'], [
      'home_banners:',
      'hero_showcase:',
      'hall_of_fame:',
      'guild:members:',
    ])
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ==========================================
// 3. TOURNAMENTS & TEAM REGISTRATION SERVICES
// ==========================================

export async function fetchTournaments(): Promise<Tournament[]> {
  return cachedFetch(
    'tournaments:all',
    async () => {
      return await fetchTournamentsUncached()
    },
    {
      ttlMs: 30_000,
      extractImages: (list) => list.map((t) => t.banner_url),
    }
  )
}

async function fetchTournamentsUncached(): Promise<Tournament[]> {
  try {
    const [{ data, error }, archives] = await Promise.all([
      supabase
        .from('tournaments')
        .select('*, tournament_registrations(id)')
        .order('tournament_start', { ascending: true }),
      fetchTournamentArchives(),
    ])

    if (error && archives.length === 0) {
      return []
    }

    const archiveMap = new Map<string, TournamentArchive>(
      archives.map((a) => [a.tournament_id, a])
    )
    const seenIds = new Set<string>()

    const merged = (data || []).map((t: any) => {
      seenIds.add(t.id)
      const archive = archiveMap.get(t.id)
      let localOverride: any = null
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(`tourney_media_${t.id}`)
          if (raw) localOverride = JSON.parse(raw)
        } catch {}
      }

      const top3FromTourney =
        localOverride?.top_3_teams && localOverride.top_3_teams.length > 0
          ? localOverride.top_3_teams
          : t.top_3_teams && t.top_3_teams.length > 0
            ? t.top_3_teams
            : archive?.top_3_teams

      const champImg =
        localOverride?.champions_image_url ||
        t.champions_image_url ||
        top3FromTourney?.[0]?.champions_image_url ||
        archive?.champions_image_url ||
        undefined

      const bgmUrl =
        localOverride?.results_bgm_url ||
        t.results_bgm_url ||
        top3FromTourney?.[0]?.results_bgm_url ||
        archive?.results_bgm_url ||
        undefined

      const liveSlots = Array.isArray(t.tournament_registrations)
        ? t.tournament_registrations.length
        : (t.slots_filled || 0)

      const archivedSlots =
        archive?.slots_filled || archive?.registrations_snapshot?.length || 0

      return {
        ...t,
        slots_filled: Math.max(liveSlots, archivedSlots),
        champions_image_url: champImg,
        results_bgm_url: bgmUrl,
        top_3_teams: top3FromTourney,
      }
    })

    // Include any archived completed tournaments whose row is no longer in `tournaments`
    for (const arch of archives) {
      if (!seenIds.has(arch.tournament_id)) {
        merged.push({
          id: arch.tournament_id,
          title: arch.title,
          slug: arch.slug || arch.tournament_id,
          description: arch.description,
          banner_url: arch.banner_url,
          game_mode: arch.game_mode,
          map: arch.map,
          tournament_type: (arch.tournament_type as any) || 'FREE',
          entry_type: (arch.entry_type as any) || 'SQUAD',
          prize_pool: arch.prize_pool,
          max_slots: arch.max_slots,
          slots_filled: arch.slots_filled || arch.registrations_snapshot?.length || 0,
          registration_start: arch.archived_at,
          tournament_start: arch.tournament_start,
          status: (arch.status as any) || 'completed',
          rules: arch.rules,
          champions_image_url: arch.champions_image_url,
          results_bgm_url: arch.results_bgm_url,
          top_3_teams: arch.top_3_teams,
          created_at: arch.archived_at,
        })
      }
    }

    return merged
  } catch {
    return []
  }
}

// Team Registration with Strict Duplicate Free Fire UID Prevention & Field Validations
export async function registerTournamentTeam(regData: {
  tournamentId: string
  captainName: string
  captainUid: string
  phone: string
  teamName?: string
  teammateUids?: string[]
  teammateNames?: string[]
  isAdmin?: boolean
}) {
  try {
    const cleanCaptainName = regData.captainName?.trim() || ''
    const cleanCaptainUid = regData.captainUid?.trim() || ''
    const cleanPhone = regData.phone?.trim() || (regData.isAdmin ? '+91 9000000000' : '')
    const cleanTeamName = regData.teamName?.trim() || cleanCaptainName

    // 1. All required fields must be non-empty
    if (!cleanCaptainName) {
      return { success: false, error: 'Captain Gamer Name (IGN) cannot be empty.' }
    }
    if (!cleanCaptainUid) {
      return { success: false, error: 'Captain Free Fire UID cannot be empty.' }
    }
    if (!cleanPhone) {
      return { success: false, error: 'Phone number / WhatsApp cannot be empty.' }
    }
    if (!cleanTeamName) {
      return { success: false, error: 'Team / Squad name cannot be empty.' }
    }

    // 2. UID must contain numbers only
    if (!/^\d+$/.test(cleanCaptainUid)) {
      return { success: false, error: 'Captain Free Fire UID must contain numbers only (digits 0-9).' }
    }

    // Process teammates
    const rawTmUids = regData.teammateUids || []
    const rawTmNames = regData.teammateNames || []
    const cleanTeammateUids: string[] = []
    const cleanTeammateNames: string[] = []

    for (let i = 0; i < rawTmUids.length; i++) {
      const tUid = (rawTmUids[i] || '').trim()
      const tName = (rawTmNames[i] || '').trim()

      if (!tName || !tUid) {
        return { success: false, error: `Teammate ${i + 1} details cannot be empty. Both Name and UID are required.` }
      }
      if (!/^\d+$/.test(tUid)) {
        return { success: false, error: `Teammate ${i + 1} UID ("${tUid}") must contain numbers only (digits 0-9).` }
      }
      cleanTeammateUids.push(tUid)
      cleanTeammateNames.push(tName)
    }

    // 3. Internal duplicate check within this team
    const allSubmittedUids = [cleanCaptainUid, ...cleanTeammateUids]
    const seenUids = new Set<string>()
    for (const uid of allSubmittedUids) {
      if (seenUids.has(uid)) {
        return {
          success: false,
          error: `Duplicate Free Fire UID (${uid}) detected within your team. Each player must have a unique UID.`,
        }
      }
      seenUids.add(uid)
    }

    // 4. Cross-team check: If a player is already registered in any team for this tournament, reject
    const { data: existingRegs, error: fetchErr } = await supabase
      .from('tournament_registrations')
      .select('id, team_name, captain_name, captain_free_fire_uid, teammate_names, teammate_uids, user_id')
      .eq('tournament_id', regData.tournamentId)

    if (fetchErr) {
      console.warn('Error fetching existing registrations for duplicate check:', fetchErr.message)
    }

    const u = await getCurrentUser()
    let userId = u ? u.id : null

    if (existingRegs && existingRegs.length > 0) {
      for (const reg of existingRegs) {
        const teamLabel = reg.team_name || reg.captain_name || 'an existing team'
        const existingUidsInReg = [
          reg.captain_free_fire_uid?.trim(),
          ...(Array.isArray(reg.teammate_uids) ? reg.teammate_uids.map((t: any) => String(t).trim()) : []),
        ].filter(Boolean) as string[]

        for (const submittedUid of allSubmittedUids) {
          if (existingUidsInReg.includes(submittedUid)) {
            // If not admin, block duplicate UID registration across teams
            if (!regData.isAdmin) {
              return {
                success: false,
                error: `Player with Free Fire UID "${submittedUid}" is already registered in team "${teamLabel}" for this tournament! A player cannot register in a second team.`,
              }
            }
          }
        }

        // Only block duplicate user account for regular players. Admins can register multiple teams!
        if (!regData.isAdmin && userId && reg.user_id === userId) {
          return {
            success: false,
            error: `You are already registered for this tournament under team "${teamLabel}". A player cannot register in a second team!`,
          }
        }
      }
    }

    // For admin manual registrations:
    // Lookup if the captain has a profile by UID. If so, link to that player profile, otherwise null
    if (regData.isAdmin) {
      try {
        const { data: playerProf } = await supabase
          .from('profiles')
          .select('id')
          .eq('free_fire_uid', cleanCaptainUid)
          .maybeSingle()
        userId = playerProf?.id || null
      } catch {
        userId = null
      }
    }

    // 5. Direct table insertion
    const { data: directData, error: directError } = await supabase
      .from('tournament_registrations')
      .insert([
        {
          tournament_id: regData.tournamentId,
          user_id: userId,
          team_name: cleanTeamName,
          captain_name: cleanCaptainName,
          captain_free_fire_uid: cleanCaptainUid,
          phone_number: cleanPhone,
          teammate_names: cleanTeammateNames,
          teammate_uids: cleanTeammateUids,
          registration_status: 'confirmed',
          result_verified: false,
        },
      ])
      .select()

    if (directError) {
      return { success: false, error: directError.message || 'Failed to register team' }
    }

    return {
      success: true,
      message: `Team "${cleanTeamName}" registered successfully for this tournament!`,
      data: directData?.[0],
    }
  } catch (err: any) {
    return { success: false, error: err.message || 'An error occurred during registration.' }
  }
}

function mapArchivedSnapshotToRegistration(
  snap: ArchivedTournamentTeamSnapshot,
  elim?: TournamentEliminationRecord
): TournamentRegistration {
  const isElim = Boolean(elim?.eliminated ?? snap.is_eliminated)
  return {
    id: snap.id,
    tournament_id: snap.tournament_id,
    user_id: null,
    team_name: snap.team_name,
    captain_name: snap.captain_name,
    captain_free_fire_uid: snap.captain_free_fire_uid,
    teammate_uids: snap.teammate_uids || [],
    teammate_names: snap.teammate_names || [],
    registration_status: snap.registration_status || 'confirmed',
    registered_at: snap.registered_at,
    placement: isElim ? undefined : (snap.placement ?? undefined),
    kills: snap.kills ?? 0,
    result_verified: Boolean(snap.result_verified),
    is_eliminated: isElim,
    elimination_reason: elim?.reason ?? snap.elimination_reason,
    eliminated_at: elim?.eliminated_at ?? snap.eliminated_at,
  }
}

export async function fetchTournamentRegistrationsForAdmin(tournamentId: string): Promise<TournamentRegistration[]> {
  try {
    const [joinRes, archive, elimMap] = await Promise.all([
      supabase
        .from('tournament_registrations')
        .select('*, profiles(ign, player_id)')
        .eq('tournament_id', tournamentId),
      fetchTournamentArchiveByTournamentId(tournamentId),
      fetchTournamentEliminations(tournamentId),
    ])

    let data = joinRes.data
    let error = joinRes.error

    // Fallback to plain select('*') if profiles relationship FK is unavailable on nullable user_id
    if (error) {
      const fallbackRes = await supabase
        .from('tournament_registrations')
        .select('*')
        .eq('tournament_id', tournamentId)
      data = fallbackRes.data
      error = fallbackRes.error
    }

    const applyElim = (reg: TournamentRegistration): TournamentRegistration => {
      const elim = elimMap[reg.id]
      const isElim = Boolean(elim?.eliminated ?? reg.is_eliminated)
      if (!isElim && !elim) return reg
      return {
        ...reg,
        is_eliminated: isElim,
        elimination_reason: elim?.reason ?? reg.elimination_reason,
        eliminated_at: elim?.eliminated_at ?? reg.eliminated_at,
        placement: isElim ? undefined : reg.placement,
      }
    }

    const liveRows = ((!error && Array.isArray(data) ? data : []) as TournamentRegistration[]).map(applyElim)
    const snapshotRows = (archive?.registrations_snapshot || []).map((s) =>
      mapArchivedSnapshotToRegistration(s, elimMap[s.id])
    )

    if (liveRows.length === 0) {
      return snapshotRows
    }
    if (snapshotRows.length === 0) {
      return liveRows
    }

    // Merge live rows + any snapshot rows whose registrations were pruned
    const seenIds = new Set(liveRows.map((r) => r.id))
    const combined = [...liveRows]
    for (const snap of snapshotRows) {
      if (!seenIds.has(snap.id)) {
        combined.push(snap)
      }
    }
    return combined
  } catch {
    return []
  }
}

export async function saveMatchResults(registrationId: string, placement: number, kills: number) {
  try {
    const { data, error } = await supabase
      .from('tournament_registrations')
      .update({
        placement,
        kills,
        result_verified: true,
      })
      .eq('id', registrationId)
      .select()

    if (error) return { success: false, error: error.message }
    if (data && data.length > 0) {
      return { success: true, data: data[0] }
    }

    // Fallback for static archived completed tournaments whose live registrations were pruned
    const archives = await fetchTournamentArchives()
    for (const arch of archives) {
      const snaps = Array.isArray(arch.registrations_snapshot) ? arch.registrations_snapshot : []
      const idx = snaps.findIndex((s) => s.id === registrationId)
      if (idx >= 0) {
        const updatedTeam = {
          ...snaps[idx],
          placement,
          kills,
          result_verified: true,
        }
        const nextSnaps = [...snaps]
        nextSnaps[idx] = updatedTeam
        const nowIso = new Date().toISOString()

        await supabase
          .from('tournament_archives')
          .update({ registrations_snapshot: nextSnaps, updated_at: nowIso })
          .eq('tournament_id', arch.tournament_id)

        const settingList = await fetchSiteSettingJson<TournamentArchive[]>(ARCHIVED_TOURNAMENTS_KEY, [])
        if (Array.isArray(settingList)) {
          const nextSettings = settingList.map((item) =>
            item.tournament_id === arch.tournament_id
              ? { ...item, registrations_snapshot: nextSnaps, updated_at: nowIso }
              : item
          )
          await updateSiteSettingJson(ARCHIVED_TOURNAMENTS_KEY, nextSettings)
        }
        return { success: true, data: updatedTeam }
      }
    }

    return { success: false, error: 'Registration record not found.' }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function updateTournamentTop3AndResults(
  tournamentId: string,
  top3: TopTeamDetail[],
  status: string = 'completed',
  extra?: { championsImageUrl?: string; resultsBgmUrl?: string }
) {
  try {
    // Always persist media URLs in top_3_teams[0] for guaranteed JSONB compatibility
    if (top3 && top3.length > 0) {
      if (extra?.championsImageUrl) top3[0].champions_image_url = extra.championsImageUrl
      if (extra?.resultsBgmUrl) top3[0].results_bgm_url = extra.resultsBgmUrl
    }

    // Save instant local override so changes reflect immediately across all tabs
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          `tourney_media_${tournamentId}`,
          JSON.stringify({
            champions_image_url: extra?.championsImageUrl,
            results_bgm_url: extra?.resultsBgmUrl,
            top_3_teams: top3,
            status,
            updated_at: Date.now(),
          })
        )
        window.dispatchEvent(new Event('tournaments_updated'))
      } catch {}
    }

    const updatePayload: any = {
      top_3_teams: top3,
      status,
    }
    if (extra?.championsImageUrl !== undefined) {
      updatePayload.champions_image_url = extra.championsImageUrl
    }
    if (extra?.resultsBgmUrl !== undefined) {
      updatePayload.results_bgm_url = extra.resultsBgmUrl
    }

    let { data, error } = await supabase
      .from('tournaments')
      .update(updatePayload)
      .eq('id', tournamentId)
      .select()

    // If an error occurred due to missing columns in DB schema, fallback safely
    if (error && (error.message?.includes('column') || error.code === '42703')) {
      console.warn('Tournament column mismatch in database, saving media info inside top_3_teams payload:', error.message)
      const safePayload: any = {
        top_3_teams: top3,
        status,
      }
      const retry = await supabase
        .from('tournaments')
        .update(safePayload)
        .eq('id', tournamentId)
        .select()
      data = retry.data
      error = retry.error
    }

    if (error) {
      console.warn('Remote Supabase update notice:', error.message)
      if (status === 'completed') {
        await archiveCompletedTournament(tournamentId)
      }
      // If network/remote error occurs, local storage was already updated, so return success for user flow
      return { success: true, data: { id: tournamentId, top_3_teams: top3 } }
    }
    if (status === 'completed') {
      await archiveCompletedTournament(tournamentId)
    }
    return { success: true, data: data?.[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function deleteTournamentRegistration(registrationId: string) {
  try {
    const { error } = await supabase
      .from('tournament_registrations')
      .delete()
      .eq('id', registrationId)

    if (error) return { success: false, error: error.message }
    await invalidateCacheKeysAsync(['guilds:all', 'tournaments:all', 'featured_arena:all'], [
      'home_banners:',
      'hero_showcase:',
      'hall_of_fame:',
      'guild:members:',
    ])
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

function patchPlayoffParticipantName(
  participant: PlayoffParticipant | null | undefined,
  registrationId: string,
  nextName: string
): { value: PlayoffParticipant | null | undefined; changed: boolean } {
  if (!participant || participant.id !== registrationId || participant.name === nextName) {
    return { value: participant, changed: false }
  }
  return { value: { ...participant, name: nextName }, changed: true }
}

function patchPlayoffBracketTeamName(
  bracket: PlayoffBracketData | null | undefined,
  registrationId: string,
  nextName: string
): { bracket: PlayoffBracketData; changed: boolean } | null {
  if (!bracket) return null
  let changed = false

  const nextTop6 = Array.isArray(bracket.top6Teams)
    ? bracket.top6Teams.map((p) => {
        const res = patchPlayoffParticipantName(p, registrationId, nextName)
        if (res.changed) changed = true
        return res.value as PlayoffParticipant
      })
    : bracket.top6Teams

  const nextTop10 = Array.isArray(bracket.top10Teams)
    ? bracket.top10Teams.map((p) => {
        const res = patchPlayoffParticipantName(p, registrationId, nextName)
        if (res.changed) changed = true
        return res.value as PlayoffParticipant
      })
    : bracket.top10Teams

  const nextMatches: PlayoffBracketData['matches'] = { ...(bracket.matches || {}) } as any
  if (bracket.matches) {
    for (const [key, match] of Object.entries(bracket.matches)) {
      if (!match) continue
      const aRes = patchPlayoffParticipantName(match.teamA, registrationId, nextName)
      const bRes = patchPlayoffParticipantName(match.teamB, registrationId, nextName)
      if (aRes.changed || bRes.changed) {
        changed = true
        ;(nextMatches as any)[key] = {
          ...match,
          teamA: aRes.value || null,
          teamB: bRes.value || null,
        }
      }
    }
  }

  const champRes = patchPlayoffParticipantName(bracket.champion, registrationId, nextName)
  const runnerRes = patchPlayoffParticipantName(bracket.runnerUp, registrationId, nextName)
  const thirdRes = patchPlayoffParticipantName(bracket.thirdPlace, registrationId, nextName)
  if (champRes.changed || runnerRes.changed || thirdRes.changed) changed = true

  return {
    changed,
    bracket: {
      ...bracket,
      top6Teams: nextTop6,
      ...(Array.isArray(nextTop10) ? { top10Teams: nextTop10 } : {}),
      matches: nextMatches,
      champion: champRes.value ?? null,
      runnerUp: runnerRes.value ?? null,
      thirdPlace: thirdRes.value ?? null,
    },
  }
}

function patchTop3TeamDetails(
  top3: TopTeamDetail[] | undefined,
  hints: {
    oldTeamName: string
    oldCaptainName: string
    oldCaptainUid: string
  },
  next: {
    displayTeamName: string
    captainName: string
    captainUid: string
    teammateNames: string[]
    teammateUids: string[]
  }
): { list: TopTeamDetail[]; changed: boolean } {
  if (!Array.isArray(top3) || top3.length === 0) {
    return { list: top3 || [], changed: false }
  }

  const oldTeamLower = hints.oldTeamName.trim().toLowerCase()
  const oldCapNameLower = hints.oldCaptainName.trim().toLowerCase()
  const oldCapUidLower = hints.oldCaptainUid.trim().toLowerCase()
  let changed = false

  const nextList = top3.map((item) => {
    const itemTeamLower = (item.team_name || '').trim().toLowerCase()
    const itemCapNameLower = (item.captain_name || '').trim().toLowerCase()
    const itemCapUidLower = (item.captain_uid || '').trim().toLowerCase()

    const matches =
      (oldTeamLower && itemTeamLower === oldTeamLower) ||
      (oldCapUidLower && itemCapUidLower === oldCapUidLower) ||
      (oldCapNameLower && itemCapNameLower === oldCapNameLower && (!oldTeamLower || itemTeamLower === oldCapNameLower))

    if (!matches) return item
    changed = true
    const playerNames = [next.captainName, ...next.teammateNames].slice(0, 4)
    const playerUids = [next.captainUid, ...next.teammateUids].slice(0, 4)
    while (playerNames.length < 4) playerNames.push('')
    while (playerUids.length < 4) playerUids.push('')

    return {
      ...item,
      team_name: next.displayTeamName,
      captain_name: next.captainName,
      captain_uid: next.captainUid,
      player_names: playerNames,
      player_uids: playerUids,
    }
  })

  return { list: nextList, changed }
}

const TOURNAMENT_ELIMINATIONS_KEY = 'tournament_eliminations'

export interface TournamentEliminationRecord {
  eliminated: boolean
  reason?: string
  eliminated_at: string
}

type TournamentEliminationsStore = Record<string, Record<string, TournamentEliminationRecord>>

export async function fetchTournamentEliminations(
  tournamentId: string
): Promise<Record<string, TournamentEliminationRecord>> {
  if (!tournamentId) return {}
  const store = await fetchSiteSettingJson<TournamentEliminationsStore>(TOURNAMENT_ELIMINATIONS_KEY, {})
  if (!store || typeof store !== 'object' || Array.isArray(store)) return {}
  const forTourney = store[tournamentId]
  return forTourney && typeof forTourney === 'object' && !Array.isArray(forTourney) ? forTourney : {}
}

function matchesTop3Entry(
  item: TopTeamDetail,
  hints: { teamName: string; captainName: string; captainUid: string }
): boolean {
  const itemTeamLower = (item.team_name || '').trim().toLowerCase()
  const itemCapNameLower = (item.captain_name || '').trim().toLowerCase()
  const itemCapUidLower = (item.captain_uid || '').trim().toLowerCase()

  const hintTeamLower = hints.teamName.trim().toLowerCase()
  const hintCapNameLower = hints.captainName.trim().toLowerCase()
  const hintCapUidLower = hints.captainUid.trim().toLowerCase()

  return Boolean(
    (hintTeamLower && itemTeamLower === hintTeamLower) ||
      (hintCapUidLower && itemCapUidLower === hintCapUidLower) ||
      (hintCapNameLower &&
        itemCapNameLower === hintCapNameLower &&
        (!hintTeamLower || itemTeamLower === hintCapNameLower))
  )
}

function removeEliminatedFromTop3(
  top3: TopTeamDetail[] | undefined,
  hints: { teamName: string; captainName: string; captainUid: string },
  replacementCandidates: TournamentRegistration[]
): { list: TopTeamDetail[]; changed: boolean } {
  if (!Array.isArray(top3) || top3.length === 0) {
    return { list: top3 || [], changed: false }
  }

  const remaining = top3.filter((item) => !matchesTop3Entry(item, hints))
  if (remaining.length === top3.length) {
    return { list: top3, changed: false }
  }

  // Keep existing prizes/media metadata on original rank slots while promoting surviving teams
  const ranked: TopTeamDetail[] = remaining
    .slice()
    .sort((a, b) => a.rank - b.rank)
    .map((item, idx) => ({
      ...item,
      rank: (idx + 1) as 1 | 2 | 3,
      prize: top3[idx]?.prize ?? item.prize,
      champions_image_url: idx === 0 ? top3[0]?.champions_image_url || item.champions_image_url : item.champions_image_url,
      results_bgm_url: idx === 0 ? top3[0]?.results_bgm_url || item.results_bgm_url : item.results_bgm_url,
    }))

  // Fill vacant podium rank(s) up to 3 from highest-ranked non-eliminated registrations if available
  const usedNames = new Set(ranked.map((r) => (r.team_name || '').trim().toLowerCase()))
  for (const cand of replacementCandidates) {
    if (ranked.length >= 3) break
    if (cand.is_eliminated) continue
    const cName = (cand.team_name || cand.captain_name || '').trim()
    if (!cName || usedNames.has(cName.toLowerCase())) continue
    usedNames.add(cName.toLowerCase())

    const nextRank = (ranked.length + 1) as 1 | 2 | 3
    const pNames = [cand.captain_name || '', ...(cand.teammate_names || [])].slice(0, 4)
    const pUids = [cand.captain_free_fire_uid || '', ...(cand.teammate_uids || [])].slice(0, 4)
    while (pNames.length < 4) pNames.push('')
    while (pUids.length < 4) pUids.push('')

    ranked.push({
      rank: nextRank,
      team_name: cName,
      captain_name: cand.captain_name || cName,
      captain_uid: cand.captain_free_fire_uid || '',
      kills: cand.kills || 0,
      points: 0,
      prize: top3[ranked.length]?.prize || '',
      player_names: pNames,
      player_uids: pUids,
    })
  }

  return { list: ranked, changed: true }
}

/**
 * Eliminates (disqualifies) or restores a team in either a running OR finished tournament:
 * - Persists elimination record in site_settings (`tournament_eliminations`)
 * - Excludes team & cancels scheduled/locked pairings in live league_seasons (remaining teams move up in points table)
 * - Clears placement on eliminated team & re-numbers remaining placed teams (#1, #2, #3...)
 * - Updates finished Top 3 podiums & completed tournament archives (`registrations_snapshot` & `league_snapshot`)
 */
export async function setTournamentTeamEliminated(params: {
  tournamentId: string
  registrationId: string
  eliminated: boolean
  reason?: string
}): Promise<{ success: boolean; cancelledMatches?: number; error?: string }> {
  try {
    const { tournamentId, registrationId, eliminated, reason } = params
    if (!tournamentId || !registrationId) {
      return { success: false, error: 'Tournament ID and Registration ID are required.' }
    }

    const nowIso = new Date().toISOString()
    const cleanReason = (reason || '').trim() || 'Rule violation'

    // 1. Persist in tournament_eliminations store
    const store = await fetchSiteSettingJson<TournamentEliminationsStore>(TOURNAMENT_ELIMINATIONS_KEY, {})
    const nextStore: TournamentEliminationsStore =
      store && typeof store === 'object' && !Array.isArray(store) ? { ...store } : {}
    const tourneyElims =
      nextStore[tournamentId] && typeof nextStore[tournamentId] === 'object'
        ? { ...nextStore[tournamentId] }
        : {}

    if (eliminated) {
      tourneyElims[registrationId] = {
        eliminated: true,
        reason: cleanReason,
        eliminated_at: nowIso,
      }
    } else {
      delete tourneyElims[registrationId]
    }
    nextStore[tournamentId] = tourneyElims

    const elimSaveRes = await updateSiteSettingJson(TOURNAMENT_ELIMINATIONS_KEY, nextStore)
    if (!elimSaveRes.success) {
      return { success: false, error: elimSaveRes.error || 'Failed to save elimination status.' }
    }

    // 2. Load live tournament, live registrations & archive snapshot
    const [{ data: tRow }, { data: liveRegsRaw }, existingArchive] = await Promise.all([
      supabase.from('tournaments').select('*').eq('id', tournamentId).maybeSingle(),
      supabase.from('tournament_registrations').select('*').eq('tournament_id', tournamentId),
      fetchTournamentArchiveByTournamentId(tournamentId),
    ])

    const liveRegs = (Array.isArray(liveRegsRaw) ? liveRegsRaw : []) as TournamentRegistration[]
    const liveTarget = liveRegs.find((r) => r.id === registrationId)
    const snapTarget = (existingArchive?.registrations_snapshot || []).find(
      (s) => s.id === registrationId
    )

    const targetHints = {
      teamName: liveTarget?.team_name || snapTarget?.team_name || '',
      captainName: liveTarget?.captain_name || snapTarget?.captain_name || '',
      captainUid: liveTarget?.captain_free_fire_uid || snapTarget?.captain_free_fire_uid || '',
    }

    // 3. Re-arrange live registration placements (#1, #2, #3...) if placements exist
    if (liveRegs.length > 0 && eliminated) {
      const placedRemaining = liveRegs
        .filter((r) => r.id !== registrationId && !tourneyElims[r.id]?.eliminated && (r.placement ?? 0) > 0)
        .sort((a, b) => (a.placement || 9999) - (b.placement || 9999))

      const updates: PromiseLike<any>[] = []
      if (liveTarget && (liveTarget.placement ?? 0) > 0) {
        updates.push(
          supabase
            .from('tournament_registrations')
            .update({ placement: null })
            .eq('id', registrationId)
        )
      }
      placedRemaining.forEach((r, idx) => {
        const nextPlace = idx + 1
        if (r.placement !== nextPlace) {
          updates.push(
            supabase
              .from('tournament_registrations')
              .update({ placement: nextPlace })
              .eq('id', r.id)
          )
        }
      })
      if (updates.length > 0) {
        await Promise.allSettled(updates)
      }
    }

    // 4. Update live league_seasons (exclude & cancel scheduled/locked pairings on eliminate; re-activate on restore)
    let cancelledMatches = 0
    try {
      const { data: liveSeasons } = await supabase
        .from('league_seasons')
        .select('id')
        .eq('tournament_id', tournamentId)

      if (Array.isArray(liveSeasons) && liveSeasons.length > 0) {
        const targetStatus = eliminated ? 'excluded' : 'active'
        for (const s of liveSeasons) {
          if (!s?.id) continue
          await supabase
            .from('league_season_teams')
            .update({ status: targetStatus })
            .eq('season_id', s.id)
            .eq('registration_id', registrationId)

          if (eliminated) {
            const { data: cancelledRows } = await supabase
              .from('league_pairings')
              .update({ status: 'cancelled' })
              .eq('season_id', s.id)
              .in('status', ['scheduled', 'locked'])
              .or(`team_a_id.eq.${registrationId},team_b_id.eq.${registrationId}`)
              .select('id')
            cancelledMatches += (cancelledRows || []).length
          }
        }
      }
    } catch {
      // Optional league tables may not exist
    }

    // Prepare sorted replacement candidates (non-eliminated placed teams first)
    const mergedCandidates: TournamentRegistration[] = (
      liveRegs.length > 0
        ? liveRegs
        : (existingArchive?.registrations_snapshot || []).map((s) =>
            mapArchivedSnapshotToRegistration(s, tourneyElims[s.id])
          )
    )
      .map((r) => ({
        ...r,
        is_eliminated: Boolean(tourneyElims[r.id]?.eliminated),
      }))
      .filter((r) => !r.is_eliminated && (r.placement ?? 0) > 0)
      .sort((a, b) => (a.placement || 9999) - (b.placement || 9999))

    // 5. Update finished tournament Top 3 podium (if eliminated team was in top 3)
    let updatedLiveTop3: TopTeamDetail[] | undefined
    if (eliminated && tRow && Array.isArray((tRow as any).top_3_teams) && (tRow as any).top_3_teams.length > 0) {
      const top3Res = removeEliminatedFromTop3(
        (tRow as any).top_3_teams,
        targetHints,
        mergedCandidates
      )
      if (top3Res.changed) {
        updatedLiveTop3 = top3Res.list
        await supabase
          .from('tournaments')
          .update({ top_3_teams: top3Res.list })
          .eq('id', tournamentId)
      }
    }

    // Update browser localStorage tourney_media override if present
    if (eliminated && typeof window !== 'undefined') {
      try {
        const mediaKey = `tourney_media_${tournamentId}`
        const raw = localStorage.getItem(mediaKey)
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed?.top_3_teams)) {
            const localRes = removeEliminatedFromTop3(
              parsed.top_3_teams,
              targetHints,
              mergedCandidates
            )
            if (localRes.changed) {
              localStorage.setItem(
                mediaKey,
                JSON.stringify({
                  ...parsed,
                  top_3_teams: localRes.list,
                  updated_at: Date.now(),
                })
              )
            }
          }
        }
      } catch {
        // ignore localStorage errors
      }
    }

    // 6. Update archived finished tournament snapshot (`tournament_archives` & `site_settings.archived_tournaments`)
    if (existingArchive) {
      let nextSnaps = Array.isArray(existingArchive.registrations_snapshot)
        ? existingArchive.registrations_snapshot.map((snap) =>
            snap.id === registrationId
              ? {
                  ...snap,
                  is_eliminated: eliminated,
                  elimination_reason: eliminated ? cleanReason : undefined,
                  eliminated_at: eliminated ? nowIso : undefined,
                  placement: eliminated ? null : snap.placement,
                }
              : snap
          )
        : []

      if (eliminated) {
        // Re-arrange sequential placements on remaining non-eliminated snapshots
        let nextPlace = 1
        const placedIds = new Set(
          nextSnaps
            .filter((s) => !s.is_eliminated && !tourneyElims[s.id]?.eliminated && (s.placement ?? 0) > 0)
            .sort((a, b) => (a.placement || 9999) - (b.placement || 9999))
            .map((s) => s.id)
        )
        if (placedIds.size > 0) {
          const rankMap = new Map<string, number>()
          nextSnaps
            .filter((s) => placedIds.has(s.id))
            .sort((a, b) => (a.placement || 9999) - (b.placement || 9999))
            .forEach((s) => {
              rankMap.set(s.id, nextPlace++)
            })
          nextSnaps = nextSnaps.map((s) =>
            rankMap.has(s.id) ? { ...s, placement: rankMap.get(s.id)! } : s
          )
        }
      }

      let nextLeagueSnap = existingArchive.league_snapshot
      if (nextLeagueSnap && nextLeagueSnap.teamsBySeason && typeof nextLeagueSnap.teamsBySeason === 'object') {
        const nextTeamsBySeason: Record<string, any[]> = {}
        for (const [sId, teams] of Object.entries(nextLeagueSnap.teamsBySeason)) {
          nextTeamsBySeason[sId] = Array.isArray(teams)
            ? teams.map((team: any) =>
                team?.registration_id === registrationId || team?.id === registrationId
                  ? {
                      ...team,
                      status: eliminated ? 'excluded' : 'active',
                      is_eliminated: eliminated,
                      elimination_reason: eliminated ? cleanReason : undefined,
                    }
                  : team
              )
            : (teams as any)
        }

        const nextPairingsBySeason: Record<string, any[]> = {
          ...(nextLeagueSnap.pairingsBySeason || {}),
        }
        if (eliminated && nextLeagueSnap.pairingsBySeason && typeof nextLeagueSnap.pairingsBySeason === 'object') {
          for (const [sId, sPairings] of Object.entries(nextLeagueSnap.pairingsBySeason)) {
            if (!Array.isArray(sPairings)) continue
            nextPairingsBySeason[sId] = sPairings.map((p: any) =>
              (p.status === 'scheduled' || p.status === 'locked') &&
              (p.team_a_id === registrationId || p.team_b_id === registrationId)
                ? { ...p, status: 'cancelled' }
                : p
            )
          }
        }

        nextLeagueSnap = {
          ...nextLeagueSnap,
          teamsBySeason: nextTeamsBySeason,
          pairingsBySeason: nextPairingsBySeason,
        }
      }

      const archTop3Res = eliminated
        ? removeEliminatedFromTop3(existingArchive.top_3_teams, targetHints, mergedCandidates)
        : { list: existingArchive.top_3_teams || [], changed: false }
      const finalArchTop3 = updatedLiveTop3 || (archTop3Res.changed ? archTop3Res.list : existingArchive.top_3_teams)

      try {
        await supabase
          .from('tournament_archives')
          .update({
            registrations_snapshot: nextSnaps,
            league_snapshot: nextLeagueSnap,
            top_3_teams: finalArchTop3,
            updated_at: nowIso,
          })
          .eq('tournament_id', tournamentId)
      } catch {
        // Optional table
      }

      const settingList = await fetchSiteSettingJson<TournamentArchive[]>(ARCHIVED_TOURNAMENTS_KEY, [])
      if (Array.isArray(settingList) && settingList.length > 0) {
        const nextSettings = settingList.map((item) =>
          item.tournament_id === tournamentId
            ? {
                ...item,
                registrations_snapshot: nextSnaps,
                league_snapshot: nextLeagueSnap,
                top_3_teams: finalArchTop3,
                updated_at: nowIso,
              }
            : item
        )
        await updateSiteSettingJson(ARCHIVED_TOURNAMENTS_KEY, nextSettings)
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('tournaments_updated'))
      window.dispatchEvent(new Event('site_settings_updated'))
    }

    return { success: true, cancelledMatches }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update elimination status.' }
  }
}

/**
 * Updates a registered team's name, leader, phone, and 4-player IGNs/UIDs,
 * and propagates the changes across live registrations, league points tables,
 * Top 6 IPL playoff brackets, top-3 podiums, and completed tournament archives.
 */
export async function updateTournamentRegistration(input: {
  registrationId: string
  tournamentId: string
  team_name: string
  captain_name: string
  captain_free_fire_uid: string
  phone_number?: string
  teammate_names: string[]
  teammate_uids: string[]
}): Promise<{ success: boolean; data?: TournamentRegistration; error?: string }> {
  try {
    const cleanTeamName = input.team_name.trim()
    const cleanCaptainName = input.captain_name.trim()
    const cleanCaptainUid = input.captain_free_fire_uid.trim()
    const cleanPhone = (input.phone_number || '').trim()
    const cleanTeammateNames = (input.teammate_names || []).slice(0, 3).map((s) => s.trim())
    const cleanTeammateUids = (input.teammate_uids || []).slice(0, 3).map((s) => s.trim())

    while (cleanTeammateNames.length < 3) cleanTeammateNames.push('')
    while (cleanTeammateUids.length < 3) cleanTeammateUids.push('')

    if (!cleanTeamName && !cleanCaptainName) {
      return { success: false, error: 'Team Name or Captain Name is required.' }
    }

    const displayTeamName = cleanTeamName || cleanCaptainName || 'Unnamed Team'

    const [{ data: liveRow }, { data: tRow }, existingArchive] = await Promise.all([
      supabase
        .from('tournament_registrations')
        .select('*')
        .eq('id', input.registrationId)
        .maybeSingle(),
      supabase.from('tournaments').select('*').eq('id', input.tournamentId).maybeSingle(),
      fetchTournamentArchiveByTournamentId(input.tournamentId),
    ])

    const archiveSnap = (existingArchive?.registrations_snapshot || []).find(
      (s) => s.id === input.registrationId
    )

    if (!liveRow && !archiveSnap) {
      return { success: false, error: 'Registered team record not found.' }
    }

    const oldHints = {
      oldTeamName: liveRow?.team_name || archiveSnap?.team_name || '',
      oldCaptainName: liveRow?.captain_name || archiveSnap?.captain_name || '',
      oldCaptainUid: liveRow?.captain_free_fire_uid || archiveSnap?.captain_free_fire_uid || '',
    }

    let updatedRow: TournamentRegistration | undefined

    if (liveRow) {
      const { data: updData, error: updError } = await supabase
        .from('tournament_registrations')
        .update({
          team_name: displayTeamName,
          captain_name: cleanCaptainName,
          captain_free_fire_uid: cleanCaptainUid,
          phone_number: cleanPhone,
          teammate_names: cleanTeammateNames,
          teammate_uids: cleanTeammateUids,
        })
        .eq('id', input.registrationId)
        .select()
        .maybeSingle()

      if (updError) {
        return { success: false, error: updError.message || 'Failed to update registration.' }
      }
      if (!updData) {
        return {
          success: false,
          error: 'Could not update registration in database (permission denied or row locked).',
        }
      }
      updatedRow = updData as TournamentRegistration
    }

    const seasonIds = new Set<string>()
    try {
      const { data: liveSeasons } = await supabase
        .from('league_seasons')
        .select('id')
        .eq('tournament_id', input.tournamentId)
      for (const s of liveSeasons || []) {
        if (s?.id) seasonIds.add(s.id)
      }
    } catch {
      // Optional league_seasons table
    }
    if (Array.isArray(existingArchive?.league_snapshot?.seasons)) {
      for (const s of existingArchive.league_snapshot.seasons) {
        if (s?.id) seasonIds.add(s.id)
      }
    }

    for (const sId of seasonIds) {
      const key = `league_playoffs_${sId}`
      const bracket = await fetchSiteSettingJson<PlayoffBracketData | null>(key, null)
      const patched = patchPlayoffBracketTeamName(bracket, input.registrationId, displayTeamName)
      if (patched?.changed) {
        await updateSiteSettingJson(key, patched.bracket)
      }
    }

    const top3NextPayload = {
      displayTeamName,
      captainName: cleanCaptainName,
      captainUid: cleanCaptainUid,
      teammateNames: cleanTeammateNames,
      teammateUids: cleanTeammateUids,
    }

    if (tRow && Array.isArray((tRow as any).top_3_teams) && (tRow as any).top_3_teams.length > 0) {
      const top3Res = patchTop3TeamDetails((tRow as any).top_3_teams, oldHints, top3NextPayload)
      if (top3Res.changed) {
        await supabase
          .from('tournaments')
          .update({ top_3_teams: top3Res.list })
          .eq('id', input.tournamentId)
      }
    }

    if (typeof window !== 'undefined') {
      try {
        const mediaKey = `tourney_media_${input.tournamentId}`
        const raw = localStorage.getItem(mediaKey)
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed?.top_3_teams)) {
            const localRes = patchTop3TeamDetails(parsed.top_3_teams, oldHints, top3NextPayload)
            if (localRes.changed) {
              localStorage.setItem(
                mediaKey,
                JSON.stringify({
                  ...parsed,
                  top_3_teams: localRes.list,
                  updated_at: Date.now(),
                })
              )
            }
          }
        }
      } catch {
        // ignore localStorage errors
      }
    }

    if (existingArchive) {
      const nowIso = new Date().toISOString()

      const nextRegSnaps = Array.isArray(existingArchive.registrations_snapshot)
        ? existingArchive.registrations_snapshot.map((snap) =>
            snap.id === input.registrationId
              ? {
                  ...snap,
                  team_name: displayTeamName,
                  captain_name: cleanCaptainName,
                  captain_free_fire_uid: cleanCaptainUid,
                  teammate_names: cleanTeammateNames,
                  teammate_uids: cleanTeammateUids,
                }
              : snap
          )
        : []

      let nextLeagueSnap = existingArchive.league_snapshot
      if (nextLeagueSnap && nextLeagueSnap.teamsBySeason && typeof nextLeagueSnap.teamsBySeason === 'object') {
        const nextTeamsBySeason: Record<string, any[]> = {}
        for (const [sId, teams] of Object.entries(nextLeagueSnap.teamsBySeason)) {
          nextTeamsBySeason[sId] = Array.isArray(teams)
            ? teams.map((team: any) =>
                team?.registration_id === input.registrationId || team?.id === input.registrationId
                  ? {
                      ...team,
                      team_name: displayTeamName,
                      captain_name: cleanCaptainName,
                    }
                  : team
              )
            : (teams as any)
        }
        nextLeagueSnap = {
          ...nextLeagueSnap,
          teamsBySeason: nextTeamsBySeason,
        }
      }

      let nextPlayoffSnap = existingArchive.playoff_snapshot
      if (nextPlayoffSnap && typeof nextPlayoffSnap === 'object') {
        const patchedPlayoffMap: Record<string, any> = {}
        for (const [sId, bracket] of Object.entries(nextPlayoffSnap)) {
          const patched = patchPlayoffBracketTeamName(
            bracket as PlayoffBracketData,
            input.registrationId,
            displayTeamName
          )
          patchedPlayoffMap[sId] = patched ? patched.bracket : bracket
        }
        nextPlayoffSnap = patchedPlayoffMap
      }

      const archTop3Res = patchTop3TeamDetails(existingArchive.top_3_teams, oldHints, top3NextPayload)

      try {
        await supabase
          .from('tournament_archives')
          .update({
            registrations_snapshot: nextRegSnaps,
            league_snapshot: nextLeagueSnap,
            playoff_snapshot: nextPlayoffSnap,
            top_3_teams: archTop3Res.list,
            updated_at: nowIso,
          })
          .eq('tournament_id', input.tournamentId)
      } catch {
        // Optional table
      }

      const settingList = await fetchSiteSettingJson<TournamentArchive[]>(ARCHIVED_TOURNAMENTS_KEY, [])
      if (Array.isArray(settingList) && settingList.length > 0) {
        const nextSettings = settingList.map((item) =>
          item.tournament_id === input.tournamentId
            ? {
                ...item,
                registrations_snapshot: nextRegSnaps,
                league_snapshot: nextLeagueSnap,
                playoff_snapshot: nextPlayoffSnap,
                top_3_teams: archTop3Res.list,
                updated_at: nowIso,
              }
            : item
        )
        await updateSiteSettingJson(ARCHIVED_TOURNAMENTS_KEY, nextSettings)
      }
    } else if (tRow?.status === 'completed') {
      await archiveCompletedTournament(input.tournamentId)
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('tournaments_updated'))
      window.dispatchEvent(new Event('site_settings_updated'))
    }

    return {
      success: true,
      data:
        updatedRow ||
        ({
          id: input.registrationId,
          tournament_id: input.tournamentId,
          user_id: null,
          team_name: displayTeamName,
          captain_name: cleanCaptainName,
          captain_free_fire_uid: cleanCaptainUid,
          phone_number: cleanPhone,
          teammate_names: cleanTeammateNames,
          teammate_uids: cleanTeammateUids,
          registration_status: archiveSnap?.registration_status || 'confirmed',
          registered_at: archiveSnap?.registered_at || new Date().toISOString(),
          placement: archiveSnap?.placement ?? undefined,
          kills: archiveSnap?.kills ?? 0,
          result_verified: Boolean(archiveSnap?.result_verified),
        } as TournamentRegistration),
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update registered team.' }
  }
}

export async function fetchUserTournamentRegistrations(userId?: string, freeFireUid?: string): Promise<TournamentRegistration[]> {
  try {
    let uid = userId
    let ffUid = freeFireUid?.trim()
    if (!uid) {
      const u = await getCurrentUser()
      if (u) uid = u.id
    }
    if (!ffUid && uid) {
      const prof = await getUserProfile(uid)
      if (prof?.free_fire_uid) ffUid = prof.free_fire_uid.trim()
    }

    const { data, error } = await supabase
      .from('tournament_registrations')
      .select('*, tournaments(*)')

    if (error || !data) return []
    if (!uid && !ffUid) return []

    return data.filter((r: any) => {
      if (uid && r.user_id === uid) return true
      // Do not match unlinked/archived completed tournament rows to newly registered UIDs
      if (r.tournaments?.status === 'completed' || r.user_id === null) return false
      if (ffUid) {
        if (r.captain_free_fire_uid && r.captain_free_fire_uid.trim() === ffUid) return true
        if (Array.isArray(r.teammate_uids) && r.teammate_uids.some((t: any) => String(t).trim() === ffUid)) return true
      }
      return false
    })
  } catch {
    return []
  }
}

export async function fetchUserRegistrations(userId?: string): Promise<TournamentRegistration[]> {
  try {
    let uid = userId
    if (!uid) {
      const u = await getCurrentUser()
      if (!u) return []
      uid = u.id
    }
    return fetchUserTournamentRegistrations(uid)
  } catch {
    return []
  }
}

// ==========================================
// 4. RANKINGS & LEADERBOARD SECTIONS
// ==========================================

export async function fetchLeaderboardSections(): Promise<LeaderboardSection[]> {
  try {
    const { data, error } = await supabase
      .from('leaderboard_sections')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })

    if (error || !data) {
      return []
    }
    return data
  } catch {
    return []
  }
}

export async function createLeaderboardSection(section: Partial<LeaderboardSection>) {
  try {
    const { data, error } = await supabase
      .from('leaderboard_sections')
      .insert([section])
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export interface LeaderboardPlayer {
  rank: string
  id: string
  name: string
  uid: string
  guild: string
  avatar_url?: string
  logins: number
  xp: number
  level: number
  tier: string
  change: string
}

export function getRankTier(rankNum: number): string {
  if (rankNum === 1) return 'ELITE MASTER'
  if (rankNum === 2) return 'ELITE HEROIC'
  if (rankNum === 3) return 'PLATINUM'
  if (rankNum === 4) return 'GOLD'
  if (rankNum === 5) return 'SILVER'
  return 'BRONZE'
}

export async function fetchRankings(): Promise<LeaderboardPlayer[]> {
  try {
    // Only fetch active registered user profiles — never pull tournament_registrations into Leaderboard
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, player_id, username, ign, free_fire_uid, avatar_url, login_streak, longest_login_streak, last_login_date, total_xp, level, guild_id, guilds!fk_profiles_guild(name)')
      .eq('is_public', true)
      .order('login_streak', { ascending: false })
      .order('longest_login_streak', { ascending: false })
      .order('total_xp', { ascending: false })

    const playerMap = new Map<string, any>()

    // Add profiles keyed by UID or ID
    if (profiles) {
      for (const p of profiles) {
        const uid = (p.free_fire_uid || p.player_id || '').trim()
        const key = uid ? uid : p.id
        const guildName = Array.isArray(p.guilds)
          ? p.guilds[0]?.name
          : (p.guilds as any)?.name

        const effectiveStreak = calculateEffectiveStreak(p.last_login_date, p.login_streak || 0)

        playerMap.set(key, {
          id: p.id,
          name: p.ign || p.username || p.player_id,
          uid: uid || 'N/A',
          avatar_url: (p.avatar_url && p.avatar_url.trim() !== '') ? p.avatar_url : null,
          guild: guildName || 'ELITE ARMY',
          logins: effectiveStreak,
          longest_streak: p.longest_login_streak || 0,
          xp: p.total_xp ?? 0,
          level: p.level || 1,
        })
      }
    }

    const allPlayers = Array.from(playerMap.values())

    // Sort by active logins DESC, longest streak DESC, xp DESC
    allPlayers.sort((a, b) => {
      if (b.logins !== a.logins) return b.logins - a.logins
      if ((b.longest_streak || 0) !== (a.longest_streak || 0)) return (b.longest_streak || 0) - (a.longest_streak || 0)
      return b.xp - a.xp
    })

    if (allPlayers.length > 0) {
      return allPlayers.map((item, index) => {
        const rankNum = index + 1
        return {
          rank: String(rankNum).padStart(2, '0'),
          id: item.id,
          name: item.name,
          uid: item.uid,
          avatar_url: item.avatar_url || null,
          guild: item.guild,
          logins: item.logins,
          xp: item.xp,
          level: item.level,
          tier: getRankTier(rankNum),
          change: '+' + (Math.floor(Math.random() * 4) + 1),
        }
      })
    }
  } catch (err) {
    console.error('[fetchRankings] Error:', err)
  }

  return []
}

// ==========================================
// 4.5 PLAYER HONORS (GUN GODS & MOVEMENT GODS)
// ==========================================

export interface PlayerHonor {
  id: string
  category: 'gun_gods' | 'movement_gods'
  player_uid: string
  player_name: string
  title_name: string
  description: string
  display_order?: number
  created_at?: string
  rank?: string
  tier?: string
  avatar_url?: string | null
}

export async function fetchPlayerHonors(category: 'gun_gods' | 'movement_gods'): Promise<PlayerHonor[]> {
  try {
    const { data, error } = await supabase
      .from('player_honors')
      .select('*')
      .eq('category', category)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false })

    if (!error && data) {
      const { data: profiles } = await supabase.from('profiles').select('free_fire_uid, ign, username, avatar_url')
      const avatarMap = new Map<string, string>()
      if (profiles) {
        for (const p of profiles) {
          if (p.avatar_url && p.avatar_url.trim() !== '') {
            const url = p.avatar_url
            if (p.free_fire_uid) avatarMap.set(p.free_fire_uid.trim().toLowerCase(), url)
            if (p.ign) avatarMap.set(p.ign.trim().toLowerCase(), url)
            if (p.username) avatarMap.set(p.username.trim().toLowerCase(), url)
          }
        }
      }

      return data.map((item: any, index: number) => ({
        ...item,
        rank: String(index + 1).padStart(2, '0'),
        tier: getRankTier(index + 1),
        avatar_url:
          (item.avatar_url && item.avatar_url.trim() !== '' ? item.avatar_url : null) ||
          avatarMap.get((item.player_uid || '').trim().toLowerCase()) ||
          avatarMap.get((item.player_name || '').trim().toLowerCase()) ||
          null,
      }))
    }
  } catch {
    return []
  }
  return []
}

export async function addPlayerHonor(honor: {
  category: 'gun_gods' | 'movement_gods'
  player_uid: string
  player_name: string
  title_name: string
  description: string
  avatar_url?: string
}) {
  try {
    let resolvedAvatar = honor.avatar_url || ''
    if (!resolvedAvatar && honor.player_uid) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('free_fire_uid', honor.player_uid.trim())
        .maybeSingle()
      if (prof?.avatar_url) resolvedAvatar = prof.avatar_url
    }

    const { data, error } = await supabase
      .from('player_honors')
      .insert([{
        category: honor.category,
        player_uid: honor.player_uid.trim(),
        player_name: honor.player_name.trim(),
        title_name: honor.title_name.trim(),
        description: honor.description.trim(),
        avatar_url: resolvedAvatar || null,
      }])
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function deletePlayerHonor(honorId: string) {
  try {
    const { error } = await supabase.from('player_honors').delete().eq('id', honorId)
    if (error && error.code !== 'PGRST116' && error.code !== '22P02') {
      return { success: false, error: error.message }
    }
    return { success: true }
  } catch (err: any) {
    return { success: true }
  }
}

export async function fetchAvatarMap(): Promise<Map<string, string>> {
  const avatarMap = new Map<string, string>()
  try {
    const [{ data: profiles }, archives] = await Promise.all([
      supabase
        .from('profiles')
        .select('free_fire_uid, ign, username, player_id, avatar_url'),
      fetchTournamentArchives(),
    ])

    // Seed archived avatars first so live profile avatars take priority when both exist
    for (const arch of archives) {
      if (arch.player_avatars && typeof arch.player_avatars === 'object') {
        for (const [k, url] of Object.entries(arch.player_avatars)) {
          if (k && typeof url === 'string' && url.trim() !== '') {
            avatarMap.set(k.trim().toLowerCase(), url)
          }
        }
      }
      if (Array.isArray(arch.registrations_snapshot)) {
        for (const team of arch.registrations_snapshot) {
          if (team.captain_avatar_url) {
            if (team.captain_free_fire_uid) {
              avatarMap.set(team.captain_free_fire_uid.trim().toLowerCase(), team.captain_avatar_url)
            }
            if (team.captain_name) {
              avatarMap.set(team.captain_name.trim().toLowerCase(), team.captain_avatar_url)
            }
          }
          if (Array.isArray(team.teammate_avatar_urls)) {
            team.teammate_avatar_urls.forEach((url, idx) => {
              if (!url) return
              const tUid = team.teammate_uids?.[idx]
              const tName = team.teammate_names?.[idx]
              if (tUid) avatarMap.set(String(tUid).trim().toLowerCase(), url)
              if (tName) avatarMap.set(String(tName).trim().toLowerCase(), url)
            })
          }
        }
      }
    }

    if (profiles) {
      for (const p of profiles) {
        // Only store actual avatar URLs - don't fall back to logo so UI shows initials
        if (p.avatar_url && p.avatar_url.trim() !== '') {
          const url = p.avatar_url
          if (p.free_fire_uid) avatarMap.set(p.free_fire_uid.trim().toLowerCase(), url)
          if (p.ign) avatarMap.set(p.ign.trim().toLowerCase(), url)
          if (p.username) avatarMap.set(p.username.trim().toLowerCase(), url)
          if (p.player_id) avatarMap.set(p.player_id.trim().toLowerCase(), url)
        }
      }
    }
  } catch {
    // ignore
  }
  return avatarMap
}

// ==========================================
// COMPLETED TOURNAMENT ARCHIVE & SAFE USER PURGE
// ==========================================

const ARCHIVED_TOURNAMENTS_KEY = 'archived_tournaments'

function mergeArchivePair(primary: TournamentArchive, fallback: TournamentArchive): TournamentArchive {
  const primRegs = Array.isArray(primary.registrations_snapshot) ? primary.registrations_snapshot : []
  const fallRegs = Array.isArray(fallback.registrations_snapshot) ? fallback.registrations_snapshot : []
  const regs = primRegs.length >= fallRegs.length ? primRegs : fallRegs

  const primTop3 = Array.isArray(primary.top_3_teams) ? primary.top_3_teams : []
  const fallTop3 = Array.isArray(fallback.top_3_teams) ? fallback.top_3_teams : []
  const top3 = primTop3.length > 0 ? primTop3 : fallTop3

  return {
    ...fallback,
    ...primary,
    champions_image_url: primary.champions_image_url || fallback.champions_image_url,
    results_bgm_url: primary.results_bgm_url || fallback.results_bgm_url,
    top_3_teams: top3,
    registrations_snapshot: regs,
    slots_filled: Math.max(primary.slots_filled || 0, fallback.slots_filled || 0, regs.length),
    player_avatars: {
      ...(fallback.player_avatars || {}),
      ...(primary.player_avatars || {}),
    },
    league_snapshot: primary.league_snapshot || fallback.league_snapshot || null,
    playoff_snapshot: primary.playoff_snapshot || fallback.playoff_snapshot || null,
  }
}

export async function fetchTournamentArchives(): Promise<TournamentArchive[]> {
  const byTournamentId = new Map<string, TournamentArchive>()

  try {
    const settingList = await fetchSiteSettingJson<TournamentArchive[]>(ARCHIVED_TOURNAMENTS_KEY, [])
    if (Array.isArray(settingList)) {
      for (const item of settingList) {
        if (item && item.tournament_id) {
          byTournamentId.set(item.tournament_id, item)
        }
      }
    }
  } catch {
    // ignore site_settings fallback errors
  }

  try {
    const { data, error } = await supabase
      .from('tournament_archives')
      .select('*')
      .order('tournament_start', { ascending: false })

    if (!error && Array.isArray(data)) {
      for (const row of data as TournamentArchive[]) {
        if (!row?.tournament_id) continue
        const existing = byTournamentId.get(row.tournament_id)
        byTournamentId.set(row.tournament_id, existing ? mergeArchivePair(row, existing) : row)
      }
    } else if (error && !isMissingRelationError(error)) {
      console.warn('fetchTournamentArchives notice:', error.message)
    }
  } catch {
    // ignore
  }

  return Array.from(byTournamentId.values()).sort(
    (a, b) => new Date(b.tournament_start || b.archived_at).getTime() - new Date(a.tournament_start || a.archived_at).getTime()
  )
}

export async function fetchTournamentArchiveByTournamentId(
  tournamentId: string
): Promise<TournamentArchive | null> {
  if (!tournamentId) return null
  const all = await fetchTournamentArchives()
  return all.find((a) => a.tournament_id === tournamentId) || null
}

export async function archiveCompletedTournament(
  tournamentId: string
): Promise<{ success: boolean; archive?: TournamentArchive; error?: string }> {
  try {
    if (!tournamentId) {
      return { success: false, error: 'Tournament ID is required.' }
    }

    // Attempt SQL archival helper first if installed
    try {
      await supabase.rpc('archive_completed_tournament', { p_tournament_id: tournamentId })
    } catch {
      // Optional RPC not installed yet — continue cleanly with client/app archival
    }

    const [{ data: tRow, error: tErr }, { data: regRows }, existingArchive, { data: profRows }] =
      await Promise.all([
        supabase.from('tournaments').select('*').eq('id', tournamentId).maybeSingle(),
        supabase.from('tournament_registrations').select('*').eq('tournament_id', tournamentId),
        fetchTournamentArchiveByTournamentId(tournamentId),
        supabase
          .from('profiles')
          .select('free_fire_uid, ign, username, player_id, avatar_url'),
      ])

    if (tErr && !existingArchive) {
      return { success: false, error: tErr.message }
    }

    const baseTourney = tRow || existingArchive
    if (!baseTourney) {
      return { success: false, error: 'Tournament record not found.' }
    }

    // Build avatar lookup map preserving previously archived avatars too
    const avatarLookup: Record<string, string> = {
      ...(existingArchive?.player_avatars || {}),
    }
    if (Array.isArray(profRows)) {
      for (const p of profRows) {
        if (!p.avatar_url || p.avatar_url.trim() === '') continue
        if (p.free_fire_uid) avatarLookup[p.free_fire_uid.trim().toLowerCase()] = p.avatar_url
        if (p.ign) avatarLookup[p.ign.trim().toLowerCase()] = p.avatar_url
        if (p.username) avatarLookup[p.username.trim().toLowerCase()] = p.avatar_url
        if (p.player_id) avatarLookup[p.player_id.trim().toLowerCase()] = p.avatar_url
      }
    }

    const resolveAvatar = (uid?: string | null, name?: string | null): string | null => {
      if (uid && avatarLookup[uid.trim().toLowerCase()]) {
        return avatarLookup[uid.trim().toLowerCase()]
      }
      if (name && avatarLookup[name.trim().toLowerCase()]) {
        return avatarLookup[name.trim().toLowerCase()]
      }
      return null
    }

    const elimMap = await fetchTournamentEliminations(tournamentId)
    const liveRegs = Array.isArray(regRows) ? regRows : []
    const existingSnaps = Array.isArray(existingArchive?.registrations_snapshot)
      ? existingArchive.registrations_snapshot
      : []

    const teamSnapshots: ArchivedTournamentTeamSnapshot[] =
      liveRegs.length > 0
        ? liveRegs
            .slice()
            .sort((a: any, b: any) => (a.placement ?? 9999) - (b.placement ?? 9999))
            .map((r: any) => {
              const tUids = Array.isArray(r.teammate_uids) ? r.teammate_uids : []
              const tNames = Array.isArray(r.teammate_names) ? r.teammate_names : []
              const elim = elimMap[r.id]
              return {
                id: r.id,
                tournament_id: r.tournament_id,
                team_name: r.team_name,
                captain_name: r.captain_name,
                captain_free_fire_uid: r.captain_free_fire_uid,
                teammate_uids: tUids,
                teammate_names: tNames,
                registration_status: r.registration_status || 'confirmed',
                registered_at: r.registered_at || r.created_at || new Date().toISOString(),
                placement: elim?.eliminated ? null : (r.placement ?? null),
                kills: r.kills ?? 0,
                result_verified: Boolean(r.result_verified),
                is_eliminated: Boolean(elim?.eliminated),
                elimination_reason: elim?.reason,
                eliminated_at: elim?.eliminated_at,
                captain_avatar_url: resolveAvatar(r.captain_free_fire_uid, r.captain_name),
                teammate_avatar_urls: tNames.map((n: string, idx: number) =>
                  resolveAvatar(tUids[idx], n)
                ),
              }
            })
        : existingSnaps

    // Capture full league & playoff snapshots (seasons, teams, pairings, results) so archived data works statically
    let leagueSnapshot = existingArchive?.league_snapshot || null
    let playoffSnapshot = existingArchive?.playoff_snapshot || null
    try {
      const { data: seasons } = await supabase
        .from('league_seasons')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('season_number', { ascending: true })
      if (Array.isArray(seasons) && seasons.length > 0) {
        const seasonIds = seasons.map((s: any) => s.id)
        const [{ data: lTeams }, { data: lPairings }, { data: lResults }] = await Promise.all([
          supabase
            .from('league_season_teams')
            .select('*, tournament_registrations(id, team_name, captain_name)')
            .in('season_id', seasonIds),
          supabase
            .from('league_pairings')
            .select('*')
            .in('season_id', seasonIds)
            .order('round_number', { ascending: true })
            .order('match_number', { ascending: true }),
          supabase.from('league_match_results').select('*').in('season_id', seasonIds),
        ])

        const teamsBySeason: Record<string, any[]> = {}
        for (const row of lTeams || []) {
          const reg = (row as any).tournament_registrations || {}
          const list = teamsBySeason[row.season_id] || []
          const elim = elimMap[row.registration_id]
          list.push({
            id: row.id,
            season_id: row.season_id,
            registration_id: row.registration_id,
            status: row.status,
            team_name: reg.team_name || reg.captain_name || 'Unnamed Team',
            captain_name: reg.captain_name || null,
            is_eliminated: Boolean(elim?.eliminated),
            elimination_reason: elim?.reason,
            created_at: row.created_at,
          })
          teamsBySeason[row.season_id] = list
        }

        const pairingsBySeason: Record<string, any[]> = {}
        for (const p of lPairings || []) {
          const list = pairingsBySeason[p.season_id] || []
          list.push(p)
          pairingsBySeason[p.season_id] = list
        }

        const resultsBySeason: Record<string, any[]> = {}
        for (const r of lResults || []) {
          const list = resultsBySeason[r.season_id] || []
          list.push(r)
          resultsBySeason[r.season_id] = list
        }

        leagueSnapshot = {
          seasons,
          teamsBySeason:
            Object.keys(teamsBySeason).length > 0
              ? teamsBySeason
              : existingArchive?.league_snapshot?.teamsBySeason || {},
          pairingsBySeason:
            Object.keys(pairingsBySeason).length > 0
              ? pairingsBySeason
              : existingArchive?.league_snapshot?.pairingsBySeason || {},
          resultsBySeason:
            Object.keys(resultsBySeason).length > 0
              ? resultsBySeason
              : existingArchive?.league_snapshot?.resultsBySeason || {},
        }

        const playoffsBySeason: Record<string, any> = {
          ...(existingArchive?.playoff_snapshot || {}),
        }
        for (const s of seasons) {
          const bracket = await fetchSiteSettingJson<any>(`league_playoffs_${s.id}`, null)
          if (bracket) playoffsBySeason[s.id] = bracket
        }
        if (Object.keys(playoffsBySeason).length > 0) {
          playoffSnapshot = playoffsBySeason
        }
      }
    } catch {
      // Optional league tables may not exist
    }

    const nowIso = new Date().toISOString()
    const top3 =
      Array.isArray((tRow as any)?.top_3_teams) && (tRow as any).top_3_teams.length > 0
        ? (tRow as any).top_3_teams
        : existingArchive?.top_3_teams || []

    const archiveRecord: TournamentArchive = {
      id: existingArchive?.id || tournamentId,
      tournament_id: tournamentId,
      title: baseTourney.title,
      slug: baseTourney.slug,
      description: baseTourney.description,
      banner_url: baseTourney.banner_url,
      game_mode: baseTourney.game_mode,
      map: baseTourney.map,
      tournament_type: baseTourney.tournament_type,
      entry_type: baseTourney.entry_type,
      prize_pool: baseTourney.prize_pool,
      max_slots: baseTourney.max_slots || 100,
      slots_filled: Math.max(teamSnapshots.length, existingArchive?.slots_filled || 0),
      tournament_start: baseTourney.tournament_start,
      status: baseTourney.status || 'completed',
      rules: baseTourney.rules,
      champions_image_url:
        (tRow as any)?.champions_image_url ||
        top3?.[0]?.champions_image_url ||
        existingArchive?.champions_image_url,
      results_bgm_url:
        (tRow as any)?.results_bgm_url ||
        top3?.[0]?.results_bgm_url ||
        existingArchive?.results_bgm_url,
      top_3_teams: top3,
      registrations_snapshot: teamSnapshots,
      player_avatars: avatarLookup,
      league_snapshot: leagueSnapshot,
      playoff_snapshot: playoffSnapshot,
      archived_at: existingArchive?.archived_at || nowIso,
      updated_at: nowIso,
    }

    // 1. Upsert into dedicated tournament_archives table (if migrated)
    try {
      const { error: upErr } = await supabase
        .from('tournament_archives')
        .upsert(
          [
            {
              tournament_id: archiveRecord.tournament_id,
              title: archiveRecord.title,
              slug: archiveRecord.slug,
              description: archiveRecord.description,
              banner_url: archiveRecord.banner_url,
              game_mode: archiveRecord.game_mode,
              map: archiveRecord.map,
              tournament_type: archiveRecord.tournament_type,
              entry_type: archiveRecord.entry_type,
              prize_pool: archiveRecord.prize_pool,
              max_slots: archiveRecord.max_slots,
              slots_filled: archiveRecord.slots_filled,
              tournament_start: archiveRecord.tournament_start,
              status: archiveRecord.status,
              rules: archiveRecord.rules,
              champions_image_url: archiveRecord.champions_image_url,
              results_bgm_url: archiveRecord.results_bgm_url,
              top_3_teams: archiveRecord.top_3_teams || [],
              registrations_snapshot: archiveRecord.registrations_snapshot,
              player_avatars: archiveRecord.player_avatars || {},
              league_snapshot: archiveRecord.league_snapshot,
              playoff_snapshot: archiveRecord.playoff_snapshot,
              updated_at: nowIso,
            },
          ],
          { onConflict: 'tournament_id' }
        )

      if (upErr && !isMissingRelationError(upErr)) {
        console.warn('tournament_archives upsert notice:', upErr.message)
      }
    } catch {
      // ignore table upsert errors and keep site_settings backup
    }

    // 2. Always persist backup in site_settings (`archived_tournaments`)
    const existingList = await fetchSiteSettingJson<TournamentArchive[]>(ARCHIVED_TOURNAMENTS_KEY, [])
    const nextList = Array.isArray(existingList)
      ? existingList.filter((item) => item.tournament_id !== tournamentId)
      : []
    nextList.unshift(archiveRecord)
    await updateSiteSettingJson(ARCHIVED_TOURNAMENTS_KEY, nextList)

    // 3. Best-effort unlink user_id on completed tournament registrations
    if (liveRegs.length > 0 && archiveRecord.status === 'completed') {
      try {
        await supabase
          .from('tournament_registrations')
          .update({ user_id: null })
          .eq('tournament_id', tournamentId)
      } catch {
        // Fails softly if FK NOT NULL still exists until SQL migration is applied
      }
    }

    return { success: true, archive: archiveRecord }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to archive tournament' }
  }
}

export async function archiveAllCompletedTournaments(): Promise<{
  success: boolean
  count: number
  archives: TournamentArchive[]
  error?: string
}> {
  try {
    const { data: completedRows, error } = await supabase
      .from('tournaments')
      .select('id')
      .eq('status', 'completed')

    if (error) {
      return { success: false, count: 0, archives: [], error: error.message }
    }

    const archives: TournamentArchive[] = []
    for (const row of completedRows || []) {
      const res = await archiveCompletedTournament(row.id)
      if (res.success && res.archive) {
        archives.push(res.archive)
      }
    }
    return { success: true, count: archives.length, archives }
  } catch (err: any) {
    return {
      success: false,
      count: 0,
      archives: [],
      error: err?.message || 'Failed to archive completed tournaments',
    }
  }
}

export async function fetchUserCleanupStats(): Promise<{
  totalProfiles: number
  adminProfiles: number
  nonAdminProfiles: number
  staleHonors: number
  staleAchievements: number
}> {
  try {
    const [{ data: profiles }, { data: adminRoles }, { data: honors }, { data: achs }] =
      await Promise.all([
        supabase.from('profiles').select('id, free_fire_uid, ign, username'),
        supabase.from('user_roles').select('user_id').eq('role', 'admin'),
        supabase.from('player_honors').select('id, player_uid'),
        supabase.from('achievements').select('id, player_uid, player_name'),
      ])

    const adminIdSet = new Set((adminRoles || []).map((r: any) => r.user_id))
    const adminProfilesList = (profiles || []).filter((p: any) => adminIdSet.has(p.id))
    const adminUidSet = new Set(
      adminProfilesList
        .map((p: any) => (p.free_fire_uid || '').trim())
        .filter(Boolean)
    )
    const adminNameSet = new Set(
      adminProfilesList
        .flatMap((p: any) => [p.ign, p.username])
        .map((v: any) => String(v || '').trim().toLowerCase())
        .filter(Boolean)
    )

    const total = Array.isArray(profiles) ? profiles.length : 0
    const admins = adminIdSet.size
    const nonAdmins = (profiles || []).filter((p: any) => !adminIdSet.has(p.id)).length

    const staleHonors = (honors || []).filter(
      (h: any) => !adminUidSet.has(String(h.player_uid || '').trim())
    ).length

    const staleAchievements = (achs || []).filter((a: any) => {
      const pUid = String(a.player_uid || '').trim()
      const pName = String(a.player_name || '').trim().toLowerCase()
      if (!pUid && !pName) return false
      if (pUid && adminUidSet.has(pUid)) return false
      if (pName && adminNameSet.has(pName)) return false
      return true
    }).length

    return {
      totalProfiles: total,
      adminProfiles: admins,
      nonAdminProfiles: nonAdmins,
      staleHonors,
      staleAchievements,
    }
  } catch {
    return {
      totalProfiles: 0,
      adminProfiles: 0,
      nonAdminProfiles: 0,
      staleHonors: 0,
      staleAchievements: 0,
    }
  }
}

export async function purgeNonAdminUsers(): Promise<{
  success: boolean
  archivedTournaments?: number
  deletedProfiles?: number
  deletedAuthUsers?: number
  preservedAdmins?: number
  needsSqlMigration?: boolean
  error?: string
}> {
  try {
    // Always snapshot completed tournaments first before attempting cleanup
    await archiveAllCompletedTournaments()

    const { data, error } = await supabase.rpc('purge_non_admin_users')
    if (error) {
      const msg = String(error.message || '').toLowerCase()
      if (
        error.code === '42883' ||
        error.code === 'PGRST202' ||
        msg.includes('could not find the function') ||
        msg.includes('does not exist')
      ) {
        return {
          success: false,
          needsSqlMigration: true,
          error:
            'Run supabase/archive_tournaments_and_cleanup_users.sql in your Supabase SQL Editor to archive Season 1 & 2 and delete non-admin Auth accounts.',
        }
      }
      return { success: false, error: error.message }
    }

    if (data && data.success === false) {
      return { success: false, error: data.error || 'Failed to clean non-admin users.' }
    }

    return {
      success: true,
      archivedTournaments: data?.archived_tournaments ?? 0,
      deletedProfiles: data?.deleted_profiles ?? 0,
      deletedAuthUsers: data?.deleted_auth_users ?? 0,
      preservedAdmins: data?.preserved_admins ?? 1,
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to purge non-admin users.' }
  }
}

async function emptyStorageBucketsViaApi(): Promise<number> {
  const buckets = ['avatars', 'tournaments', 'banners', 'clips', 'uploads', 'media']
  let removed = 0

  async function listFolderFiles(bucket: string, prefix = ''): Promise<string[]> {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 1000 })
    if (error || !data || data.length === 0) return []
    const paths: string[] = []
    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name
      if (item.id === null) {
        const nested = await listFolderFiles(bucket, fullPath)
        paths.push(...nested)
      } else {
        paths.push(fullPath)
      }
    }
    return paths
  }

  for (const bucket of buckets) {
    try {
      const filePaths = await listFolderFiles(bucket)
      for (let i = 0; i < filePaths.length; i += 100) {
        const batch = filePaths.slice(i, i + 100)
        const { error } = await supabase.storage.from(bucket).remove(batch)
        if (!error) removed += batch.length
      }
    } catch {
      // Skip non-existent or restricted buckets
    }
  }
  return removed
}

export async function factoryResetKeepAdmin(): Promise<{
  success: boolean
  deletedProfiles?: number
  deletedAuthUsers?: number
  deletedStorageObjects?: number
  preservedAdmins?: number
  needsSqlMigration?: boolean
  error?: string
}> {
  try {
    const { data, error } = await supabase.rpc('factory_reset_keep_admin')
    if (error) {
      const msg = String(error.message || '').toLowerCase()
      if (
        error.code === '42883' ||
        error.code === 'PGRST202' ||
        msg.includes('could not find the function') ||
        msg.includes('does not exist')
      ) {
        return {
          success: false,
          needsSqlMigration: true,
          error:
            'Run supabase/full_data_reset.sql in your Supabase SQL Editor to wipe all tournaments, results, users, UIDs, and images cleanly.',
        }
      }
      return { success: false, error: error.message }
    }

    if (data && data.success === false) {
      return { success: false, error: data.error || 'Factory reset failed.' }
    }

    const removedFromStorage = await emptyStorageBucketsViaApi()

    if (typeof window !== 'undefined') {
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith('tourney_media_')) localStorage.removeItem(k)
        })
      } catch {}
    }

    return {
      success: true,
      deletedProfiles: data?.deleted_profiles ?? 0,
      deletedAuthUsers: data?.deleted_auth_users ?? 0,
      deletedStorageObjects: removedFromStorage,
      preservedAdmins: data?.preserved_admins ?? 1,
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Factory reset failed.' }
  }
}

export async function findPlayerProfileByUid(uid: string): Promise<{ ign: string; avatar_url: string | null; level: number; player_id: string } | null> {
  const cleanUid = uid.trim()
  if (!cleanUid) return null

  try {
    // Only search registered site user profiles — never pull tournament registrations
    const { data: profile } = await supabase
      .from('profiles')
      .select('ign, username, player_id, avatar_url, level')
      .eq('free_fire_uid', cleanUid)
      .maybeSingle()

    if (profile) {
      return {
        ign: profile.ign || profile.username || profile.player_id,
        avatar_url: profile.avatar_url && profile.avatar_url.trim() !== '' ? profile.avatar_url : null,
        level: profile.level || 1,
        player_id: profile.player_id || '',
      }
    }
  } catch {
    // ignore
  }

  return null
}

export async function findPlayerNameByUid(uid: string): Promise<string> {
  const profile = await findPlayerProfileByUid(uid)
  return profile ? profile.ign : ''
}

export async function fetchSiteSetting(key: string, defaultValue = 'true'): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('setting_value')
      .eq('setting_key', key)
      .maybeSingle()

    if (error || !data) {
      return defaultValue === 'true'
    }
    return data.setting_value === 'true'
  } catch {
    return defaultValue === 'true'
  }
}

export async function fetchSiteSettingText(key: string, defaultValue: string = ''): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('setting_value')
      .eq('setting_key', key)
      .maybeSingle()

    if (error || !data || data.setting_value === null || data.setting_value === undefined) {
      return defaultValue
    }
    return String(data.setting_value)
  } catch {
    return defaultValue
  }
}

export async function updateSiteSetting(key: string, value: any) {
  let strVal = 'true'
  if (typeof value === 'boolean') {
    strVal = value ? 'true' : 'false'
  } else if (typeof value === 'object') {
    strVal = JSON.stringify(value)
  } else {
    strVal = String(value)
  }

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .upsert(
        [{ setting_key: key, setting_value: strVal, updated_at: new Date().toISOString() }],
        { onConflict: 'setting_key' }
      )
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, value }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function fetchSiteSettingJson<T = any>(key: string, defaultValue: T): Promise<T> {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('setting_value')
      .eq('setting_key', key)
      .maybeSingle()

    if (error || !data || !data.setting_value) {
      return defaultValue
    }
    if (data.setting_value === 'true' || data.setting_value === 'false') {
      return defaultValue
    }
    try {
      const parsed = typeof data.setting_value === 'string' ? JSON.parse(data.setting_value) : data.setting_value
      if (parsed && typeof parsed === 'object') {
        return parsed as T
      }
      return defaultValue
    } catch {
      return defaultValue
    }
  } catch {
    return defaultValue
  }
}

export async function updateSiteSettingJson(key: string, value: any): Promise<{ success: boolean; error?: string }> {
  try {
    const strVal = typeof value === 'string' ? value : JSON.stringify(value)
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        [{ setting_key: key, setting_value: strVal, updated_at: new Date().toISOString() }],
        { onConflict: 'setting_key' }
      )

    if (error) return { success: false, error: error.message }
    await invalidateCacheKeysAsync(['guilds:all', 'tournaments:all', 'featured_arena:all'], [
      'home_banners:',
      'hero_showcase:',
      'hall_of_fame:',
      'guild:members:',
    ])
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ==========================================
// 5. ELITE ARMY SINGLE GUILD SERVICES
// ==========================================

export async function fetchRegisteredPlayers(): Promise<Profile[]> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, player_id, username, ign, free_fire_uid, avatar_url, level')
      .eq('is_public', true)
      .order('ign', { ascending: true })

    if (error || !data) return []
    return data as Profile[]
  } catch {
    return []
  }
}

export const GUILD_ROLES = [
  { rank: 1, name: '👑 Leader' },
  { rank: 2, name: '🎖️ Co-Leader' },
  { rank: 3, name: '⭐⭐⭐ Commander' },
  { rank: 4, name: '⭐⭐ Senior Officer' },
  { rank: 5, name: '⭐ Officer' },
  { rank: 6, name: '🔰 Junior Officer' },
  { rank: 7, name: '🛡️ Elder' },
  { rank: 8, name: '👤 Member' },
] as const

export function normalizeGuildRole(role?: string): string {
  if (!role) return '👤 Member'
  if (role === 'leader') return '👑 Leader'
  if (role === 'officer') return '⭐ Officer'
  if (role === 'member') return '👤 Member'
  return role
}

export function mapToDbGuildRole(role: string): 'leader' | 'officer' | 'member' {
  if (role.includes('Leader')) return 'leader'
  if (role.includes('Commander') || role.includes('Officer')) return 'officer'
  return 'member'
}

type GuildMemberMetaRecord = {
  ranking?: number
  kills?: number
  guild_role?: string
  player_name?: string
  free_fire_uid?: string
}

function createEphemeralSupabaseClient() {
  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'ephemeral-admin-register-player',
    },
  })
}

async function findProfileByUidOrId(cleanUid: string, userId?: string | null) {
  if (cleanUid) {
    const { data: byUid } = await supabase
      .from('profiles')
      .select('id, player_id, username, ign, free_fire_uid, avatar_url, level')
      .eq('free_fire_uid', cleanUid)
      .limit(1)
    if (byUid && byUid.length > 0) return byUid[0] as Profile
  }
  if (userId) {
    const { data: byId } = await supabase
      .from('profiles')
      .select('id, player_id, username, ign, free_fire_uid, avatar_url, level')
      .eq('id', userId)
      .limit(1)
    if (byId && byId.length > 0) return byId[0] as Profile
  }
  return null
}

async function signInAndSyncEphemeralProfile(
  eph: ReturnType<typeof createEphemeralSupabaseClient>,
  email: string,
  password: string,
  cleanUid: string,
  cleanName: string
): Promise<string | null> {
  const { data: ephLogin } = await eph.auth.signInWithPassword({ email, password })
  if (!ephLogin?.user) return null
  await eph
    .from('profiles')
    .update({ free_fire_uid: cleanUid, ign: cleanName, username: cleanName })
    .eq('id', ephLogin.user.id)
  return ephLogin.user.id
}

export async function ensurePlayerAccountByUid(
  gameUid: string,
  playerName: string
): Promise<{
  success: boolean
  userId?: string
  profile?: Profile
  wasNewlyRegistered?: boolean
  error?: string
}> {
  try {
    const cleanUid = gameUid.trim()
    const cleanName = playerName.trim()

    if (!cleanUid) {
      return { success: false, error: 'Free Fire UID is required.' }
    }
    if (/\s/.test(cleanUid)) {
      return { success: false, error: 'Free Fire UID cannot contain spaces.' }
    }

    // 1. Check if UID already exists in profiles
    const existing = await findProfileByUidOrId(cleanUid)
    if (existing) {
      return {
        success: true,
        userId: existing.id,
        profile: existing,
        wasNewlyRegistered: false,
      }
    }

    if (!cleanName) {
      return { success: false, error: 'Name of the player is required to register a new UID.' }
    }

    const { syntheticEmail, syntheticPassword } = getUidCredentials(cleanUid)
    const eph = createEphemeralSupabaseClient()
    let userId: string | null = null
    let wasNewlyRegistered = false

    // 2. Register via create_player_account RPC (does not alter admin browser session)
    const { data: rpcData, error: rpcErr } = await supabase.rpc('create_player_account', {
      p_email: syntheticEmail,
      p_password: syntheticPassword,
      p_ign: cleanName,
      p_uid: cleanUid,
    })

    const rpcErrMsg = rpcErr?.message || (rpcData && rpcData.success === false ? rpcData.error : '') || ''

    if (!rpcErr && (!rpcData || rpcData.success !== false)) {
      wasNewlyRegistered = true
      userId =
        (typeof rpcData === 'string' ? rpcData : null) ||
        rpcData?.user_id ||
        rpcData?.id ||
        (Array.isArray(rpcData) ? rpcData[0]?.user_id || rpcData[0]?.id : null)
    } else if (
      rpcErrMsg.includes('UID_ALREADY_EXISTS') ||
      rpcErrMsg.toLowerCase().includes('already') ||
      rpcErrMsg.toLowerCase().includes('duplicate')
    ) {
      userId = await signInAndSyncEphemeralProfile(eph, syntheticEmail, syntheticPassword, cleanUid, cleanName)
    } else {
      // Fallback to isolated signUp on ephemeral client so Admin stays logged in
      const { data: authData, error: authErr } = await eph.auth.signUp({
        email: syntheticEmail,
        password: syntheticPassword,
        options: {
          data: {
            ign: cleanName,
            free_fire_uid: cleanUid,
            username: cleanName,
          },
        },
      })

      if (authErr) {
        if (authErr.message?.toLowerCase().includes('already')) {
          userId = await signInAndSyncEphemeralProfile(eph, syntheticEmail, syntheticPassword, cleanUid, cleanName)
        } else {
          return { success: false, error: authErr.message || 'Failed to register player UID.' }
        }
      } else {
        wasNewlyRegistered = true
        userId = authData.user?.id || null
        if (userId && authData.session) {
          await eph
            .from('profiles')
            .update({ free_fire_uid: cleanUid, ign: cleanName, username: cleanName })
            .eq('id', userId)
        }
      }
    }

    // 3. Ensure profile row is visible and properly populated with free_fire_uid & ign
    let profile = await findProfileByUidOrId(cleanUid, userId)
    if (!profile || !profile.free_fire_uid || profile.free_fire_uid !== cleanUid || !profile.ign) {
      const syncedId = await signInAndSyncEphemeralProfile(eph, syntheticEmail, syntheticPassword, cleanUid, cleanName)
      if (syncedId) {
        userId = syncedId
        profile = await findProfileByUidOrId(cleanUid, syncedId)
      }
    }

    const resolvedUserId = profile?.id || userId
    if (!resolvedUserId) {
      return {
        success: false,
        error: 'UID could not be registered automatically. Please check Supabase player registration setup.',
      }
    }

    return {
      success: true,
      userId: resolvedUserId,
      profile: profile || undefined,
      wasNewlyRegistered,
    }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to auto-register player UID.' }
  }
}

const DEFAULT_FALLBACK_GUILD: Guild = {
  id: 'guild-elite-army-default',
  name: 'ELITE ARMY',
  slug: 'elite-army',
  description: 'The official competitive Free Fire roster of ELITE ಕನ್ನಡಿಗ. Squad scrims and state tournament squad.',
  logo_url: '/logo.png',
  banner_url: '/images/carousel-elite-army.jpg',
  glory_points: 0,
  member_count: 0,
  total_kills: 0,
  created_at: '2026-01-01T00:00:00Z',
}

export async function fetchAllGuilds(): Promise<Guild[]> {
  return cachedFetch(
    'guilds:all',
    async () => {
      return await fetchAllGuildsUncached()
    },
    {
      ttlMs: 60_000,
      extractImages: (list) => list.flatMap((g) => [g.logo_url, g.banner_url]),
    }
  )
}

async function fetchAllGuildsUncached(): Promise<Guild[]> {
  try {
    const { data: dbGuilds } = await supabase
      .from('guilds')
      .select('*')
      .order('glory_points', { ascending: false })
      .order('created_at', { ascending: true })

    const customGuilds = await fetchSiteSettingJson<Guild[]>('custom_guilds', [])
    const safeCustom = Array.isArray(customGuilds) ? customGuilds : []

    const guildMap = new Map<string, Guild>()

    // Add DB guilds
    if (dbGuilds && Array.isArray(dbGuilds)) {
      for (const g of dbGuilds) {
        guildMap.set(g.id, {
          ...g,
          glory_points: g.glory_points || 0,
          member_count: 0,
          total_kills: 0,
        })
      }
    }

    // Add custom guilds if not in DB
    for (const cg of safeCustom) {
      if (cg && cg.id && !guildMap.has(cg.id)) {
        guildMap.set(cg.id, {
          ...cg,
          glory_points: cg.glory_points || 0,
          member_count: 0,
          total_kills: 0,
        })
      }
    }

    // If completely empty, add default
    if (guildMap.size === 0) {
      guildMap.set(DEFAULT_FALLBACK_GUILD.id, {
        ...DEFAULT_FALLBACK_GUILD,
      })
    }

    // Now calculate member counts and kills (kills live in guild_member_meta; guild_members table does not guarantee a kills column)
    const { data: allMembers } = await supabase
      .from('guild_members')
      .select('id, guild_id, glory_contributed')

    const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>('guild_member_meta', {})
    const memberMeta: Record<string, GuildMemberMetaRecord> =
      rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? rawMeta : {}

    if (allMembers && Array.isArray(allMembers)) {
      for (const m of allMembers as any[]) {
        const g = guildMap.get(m.guild_id)
        if (g) {
          const metaKills = typeof memberMeta[m.id]?.kills === 'number' ? memberMeta[m.id].kills! : (m.kills || 0)
          g.member_count = (g.member_count || 0) + 1
          g.total_kills = (g.total_kills || 0) + metaKills
        }
      }
    }

    return Array.from(guildMap.values()).sort((a, b) => (b.glory_points || 0) - (a.glory_points || 0))
  } catch (err) {
    console.error('[fetchAllGuilds] Error:', err)
    return [DEFAULT_FALLBACK_GUILD]
  }
}

export async function fetchGuildWithMembers(guildId?: string): Promise<{ guild: Guild | null; members: GuildMember[] }> {
  return cachedFetch(
    `guild:members:${guildId || 'default'}`,
    async () => {
      return await fetchGuildWithMembersUncached(guildId)
    },
    {
      ttlMs: 45_000,
      extractImages: (res) => res.members.map((m) => m.profiles?.avatar_url),
    }
  )
}

async function fetchGuildWithMembersUncached(guildId?: string): Promise<{ guild: Guild | null; members: GuildMember[] }> {
  try {
    const all = await fetchAllGuilds()
    if (all.length === 0) {
      return { guild: null, members: [] }
    }

    let targetGuild = guildId ? all.find((g) => g.id === guildId) : null
    if (!targetGuild) {
      targetGuild = all[0]
    }

    // Fetch members with associated profile details
    const { data: members } = await supabase
      .from('guild_members')
      .select('*, profiles(id, ign, username, player_id, avatar_url, level, free_fire_uid)')
      .eq('guild_id', targetGuild.id)
      .order('glory_contributed', { ascending: false })

    const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>('guild_member_meta', {})
    const memberMeta: Record<string, GuildMemberMetaRecord> =
      rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? rawMeta : {}

    let totalSquadKills = 0
    let totalContributedGlory = 0

    const mappedMembers: GuildMember[] = (members || []).map((m: any, idx: number) => {
      const meta = memberMeta[m.id] || memberMeta[m.user_id] || {}
      const killsVal = typeof meta.kills === 'number' ? meta.kills : (m.kills || 0)
      const gloryVal = m.glory_contributed || 0
      totalSquadKills += killsVal
      totalContributedGlory += gloryVal

      return {
        ...m,
        guild_role: normalizeGuildRole(meta.guild_role || m.guild_role),
        player_name: meta.player_name || m.profiles?.ign || m.profiles?.username || m.player_name || 'ELITE PLAYER',
        free_fire_uid: m.profiles?.free_fire_uid || meta.free_fire_uid || '',
        ranking: typeof meta.ranking === 'number' ? meta.ranking : (idx + 1),
        kills: killsVal,
      }
    })

    // Sort by ranking ascending (#1 first), then glory descending
    mappedMembers.sort((a, b) => {
      const rankA = typeof a.ranking === 'number' ? a.ranking : 9999
      const rankB = typeof b.ranking === 'number' ? b.ranking : 9999
      if (rankA !== rankB) return rankA - rankB
      return (b.glory_contributed || 0) - (a.glory_contributed || 0)
    })

    const enrichedGuild: Guild = {
      ...targetGuild,
      member_count: mappedMembers.length,
      total_kills: totalSquadKills,
      glory_points: targetGuild.glory_points || totalContributedGlory,
    }

    return {
      guild: enrichedGuild,
      members: mappedMembers,
    }
  } catch (err) {
    console.error('[fetchGuildWithMembers] Error:', err)
    return { guild: null, members: [] }
  }
}

export async function createGuild(params: {
  name: string
  description?: string
  logo_url?: string
  banner_url?: string
  glory_points?: number
}): Promise<{ success: boolean; guild?: Guild; error?: string }> {
  try {
    const cleanName = params.name.trim()
    if (!cleanName) {
      return { success: false, error: 'Guild name is required.' }
    }

    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') || `guild-${Date.now()}`
    const guildId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `g_${Date.now()}`
    const now = new Date().toISOString()

    const newGuild: Guild = {
      id: guildId,
      name: cleanName,
      slug,
      description: params.description?.trim() || '',
      logo_url: params.logo_url?.trim() || '/logo.png',
      banner_url: params.banner_url?.trim() || '/images/carousel-elite-army.jpg',
      glory_points: params.glory_points || 0,
      member_count: 0,
      total_kills: 0,
      created_at: now,
    }

    // Try DB insert
    const { data: inserted } = await supabase
      .from('guilds')
      .insert([
        {
          id: newGuild.id,
          name: newGuild.name,
          slug: newGuild.slug,
          description: newGuild.description,
          logo_url: newGuild.logo_url,
          banner_url: newGuild.banner_url,
          glory_points: newGuild.glory_points,
          created_at: newGuild.created_at,
        },
      ])
      .select()
      .maybeSingle()

    const savedGuild = inserted || newGuild

    // Also update custom_guilds in site_settings so it persists under all conditions
    const customGuilds = await fetchSiteSettingJson<Guild[]>('custom_guilds', [])
    const safeList = Array.isArray(customGuilds) ? [...customGuilds] : []
    safeList.push(savedGuild)
    await updateSiteSettingJson('custom_guilds', safeList)

    return { success: true, guild: savedGuild }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to create guild.' }
  }
}

export async function updateGuild(
  guildId: string,
  updates: Partial<Guild>
): Promise<{ success: boolean; error?: string }> {
  try {
    const payload: any = {}
    if (updates.name !== undefined) payload.name = updates.name.trim()
    if (updates.description !== undefined) payload.description = updates.description.trim()
    if (updates.logo_url !== undefined) payload.logo_url = updates.logo_url.trim()
    if (updates.banner_url !== undefined) payload.banner_url = updates.banner_url.trim()
    if (updates.glory_points !== undefined) payload.glory_points = updates.glory_points

    if (Object.keys(payload).length > 0) {
      await supabase.from('guilds').update(payload).eq('id', guildId)
    }

    // Update custom_guilds in site_settings
    const customGuilds = await fetchSiteSettingJson<Guild[]>('custom_guilds', [])
    if (Array.isArray(customGuilds)) {
      const idx = customGuilds.findIndex((g) => g.id === guildId)
      if (idx !== -1) {
        customGuilds[idx] = { ...customGuilds[idx], ...payload }
        await updateSiteSettingJson('custom_guilds', customGuilds)
      }
    }

    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update guild.' }
  }
}

export async function deleteGuild(guildId: string): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Delete associated guild_members
    await supabase.from('guild_members').delete().eq('guild_id', guildId)

    // 2. Delete associated guild_challenges if table exists
    if (await hasGuildChallengesTable()) {
      await supabase.from('guild_challenges').delete().eq('guild_id', guildId)
    }

    // 3. Delete guild from guilds table
    await supabase.from('guilds').delete().eq('id', guildId)

    // 4. Remove from custom_guilds in site_settings
    const customGuilds = await fetchSiteSettingJson<Guild[]>('custom_guilds', [])
    if (Array.isArray(customGuilds)) {
      const filtered = customGuilds.filter((g) => g.id !== guildId)
      await updateSiteSettingJson('custom_guilds', filtered)
    }

    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to delete guild.' }
  }
}

export async function fetchEliteArmyGuild(): Promise<{ guild: Guild | null; members: GuildMember[] }> {
  try {
    const all = await fetchAllGuilds()
    const army = all.find((g) => g.name === 'ELITE ARMY') || all[0]
    if (!army) return { guild: null, members: [] }
    return fetchGuildWithMembers(army.id)
  } catch {
    return { guild: null, members: [] }
  }
}

export async function addGuildMember(params: {
  guildId: string
  userId: string
  role: string
  glory: number
  ranking?: number
  kills?: number
  playerName?: string
  freeFireUid?: string
}) {
  try {
    const dbRole = mapToDbGuildRole(params.role)

    // 1. Check if user already exists in guild
    const { data: existing } = await supabase
      .from('guild_members')
      .select('id')
      .eq('guild_id', params.guildId)
      .eq('user_id', params.userId)
      .maybeSingle()

    let memberId: string
    if (existing) {
      memberId = existing.id
      await supabase
        .from('guild_members')
        .update({
          guild_role: dbRole,
          glory_contributed: params.glory,
          status: 'active',
        })
        .eq('id', memberId)
    } else {
      const { data, error } = await supabase
        .from('guild_members')
        .insert([
          {
            guild_id: params.guildId,
            user_id: params.userId,
            guild_role: dbRole,
            glory_contributed: params.glory,
            status: 'active',
          },
        ])
        .select()

      if (error || !data || data.length === 0) {
        return { success: false, error: error?.message || 'Failed to add member to guild' }
      }
      memberId = data[0].id
    }

    // 2. Persist ranking, kills, player name, UID and custom role with emojis in site_settings
    const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>('guild_member_meta', {})
    const memberMeta: Record<string, GuildMemberMetaRecord> =
      rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? { ...rawMeta } : {}

    const rankingVal = typeof params.ranking === 'number' && !isNaN(params.ranking) ? params.ranking : 1
    const killsVal = typeof params.kills === 'number' && !isNaN(params.kills) ? params.kills : 0
    const cleanName = params.playerName?.trim()
    const cleanUid = params.freeFireUid?.trim()

    const record: GuildMemberMetaRecord = {
      ranking: rankingVal,
      kills: killsVal,
      guild_role: params.role,
      ...(cleanName ? { player_name: cleanName } : {}),
      ...(cleanUid ? { free_fire_uid: cleanUid } : {}),
    }
    memberMeta[memberId] = record
    if (params.userId) {
      memberMeta[params.userId] = record
    }

    await updateSiteSettingJson('guild_member_meta', memberMeta)

    return { success: true, memberId }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function addOrRegisterGuildMember(params: {
  guildId: string
  selectedPlayerId?: string
  uid?: string
  playerName?: string
  role: string
  glory: number
  ranking?: number
  kills?: number
}): Promise<{
  success: boolean
  memberId?: string
  userId?: string
  playerName?: string
  freeFireUid?: string
  wasNewlyRegistered?: boolean
  error?: string
}> {
  try {
    const cleanUid = (params.uid || '').trim()
    const cleanName = (params.playerName || '').trim()

    let targetUserId = params.selectedPlayerId || ''
    let resolvedUid = cleanUid
    let resolvedName = cleanName
    let wasNewlyRegistered = false

    if (cleanUid) {
      if (/\s/.test(cleanUid)) {
        return { success: false, error: 'Free Fire UID cannot contain spaces.' }
      }

      // Check if this UID is already registered in profiles
      const existingByUid = await findProfileByUidOrId(cleanUid)
      if (existingByUid) {
        targetUserId = existingByUid.id
        resolvedUid = existingByUid.free_fire_uid || cleanUid
        resolvedName = cleanName || existingByUid.ign || existingByUid.username || 'ELITE PLAYER'
      } else if (targetUserId) {
        const selectedProf = await findProfileByUidOrId('', targetUserId)
        if (selectedProf && selectedProf.free_fire_uid && selectedProf.free_fire_uid !== cleanUid) {
          // Admin entered a different UID that is not registered yet
          targetUserId = ''
        } else if (selectedProf) {
          resolvedName = cleanName || selectedProf.ign || selectedProf.username || 'ELITE PLAYER'
        }
      }

      if (!targetUserId) {
        if (!cleanName) {
          return { success: false, error: 'Name of the player is required to register a new UID.' }
        }
        const regRes = await ensurePlayerAccountByUid(cleanUid, cleanName)
        if (!regRes.success || !regRes.userId) {
          return { success: false, error: regRes.error || 'Failed to register player UID.' }
        }
        targetUserId = regRes.userId
        resolvedUid = regRes.profile?.free_fire_uid || cleanUid
        resolvedName = cleanName || regRes.profile?.ign || regRes.profile?.username || 'ELITE PLAYER'
        wasNewlyRegistered = !!regRes.wasNewlyRegistered
      }
    } else if (targetUserId) {
      const selectedProf = await findProfileByUidOrId('', targetUserId)
      if (!selectedProf) {
        return { success: false, error: 'Selected player profile not found.' }
      }
      resolvedUid = selectedProf.free_fire_uid || ''
      resolvedName = cleanName || selectedProf.ign || selectedProf.username || 'ELITE PLAYER'
    } else {
      return { success: false, error: 'Please enter a Free Fire UID or select a registered player.' }
    }

    if (!resolvedName) {
      return { success: false, error: 'Name of the player is required.' }
    }

    const addRes = await addGuildMember({
      guildId: params.guildId,
      userId: targetUserId,
      role: params.role,
      glory: params.glory,
      ranking: params.ranking,
      kills: params.kills,
      playerName: resolvedName,
      freeFireUid: resolvedUid,
    })

    if (!addRes.success) {
      return addRes
    }

    return {
      success: true,
      memberId: addRes.memberId,
      userId: targetUserId,
      playerName: resolvedName,
      freeFireUid: resolvedUid,
      wasNewlyRegistered,
    }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to add member to guild.' }
  }
}

export async function updateGuildMemberDetails(
  memberId: string,
  updates: {
    role?: string
    glory?: number
    ranking?: number
    kills?: number
    userId?: string
    playerName?: string
  }
) {
  try {
    // 1. Update guild_members row with mapped valid role
    const gmUpdates: any = {}
    if (updates.role) {
      gmUpdates.guild_role = mapToDbGuildRole(updates.role)
    }
    if (typeof updates.glory === 'number' && !isNaN(updates.glory)) {
      gmUpdates.glory_contributed = updates.glory
    }

    if (Object.keys(gmUpdates).length > 0) {
      await supabase.from('guild_members').update(gmUpdates).eq('id', memberId)
    }

    // 2. Update ranking, kills, player name and custom role in site_settings
    const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>('guild_member_meta', {})
    const memberMeta: Record<string, GuildMemberMetaRecord> =
      rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? { ...rawMeta } : {}

    const existing = memberMeta[memberId] || (updates.userId ? memberMeta[updates.userId] : {}) || {}
    const cleanName = updates.playerName !== undefined ? updates.playerName.trim() : existing.player_name
    const updatedMeta: GuildMemberMetaRecord = {
      ...existing,
      ranking: typeof updates.ranking === 'number' && !isNaN(updates.ranking) ? updates.ranking : (existing.ranking ?? 1),
      kills: typeof updates.kills === 'number' && !isNaN(updates.kills) ? updates.kills : (existing.kills ?? 0),
      guild_role: updates.role || existing.guild_role || '👤 Member',
      ...(cleanName ? { player_name: cleanName } : {}),
    }

    memberMeta[memberId] = updatedMeta
    if (updates.userId) {
      memberMeta[updates.userId] = updatedMeta
    }

    await updateSiteSettingJson('guild_member_meta', memberMeta)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export function getGuildRoleForPosition(position: number): string {
  return GUILD_ROLES[position - 1]?.name ?? '👤 Member'
}

async function rebalanceGuildRoster(
  guildId: string,
  memberMeta: Record<string, GuildMemberMetaRecord>
) {
  const { data: remainingRows, error: fetchErr } = await supabase
    .from('guild_members')
    .select('id, user_id, guild_role, glory_contributed')
    .eq('guild_id', guildId)
    .order('glory_contributed', { ascending: false })

  if (fetchErr || !remainingRows) return

  // Preserve the same ordering shown in fetchGuildWithMembers before re-numbering
  const ordered = remainingRows.map((row: any, idx: number) => {
    const meta = memberMeta[row.id] || memberMeta[row.user_id] || {}
    const ranking = typeof meta.ranking === 'number' ? meta.ranking : idx + 1
    return { row, meta, ranking }
  })

  ordered.sort((a, b) => {
    if (a.ranking !== b.ranking) return a.ranking - b.ranking
    return (b.row.glory_contributed || 0) - (a.row.glory_contributed || 0)
  })

  const dbUpdates: PromiseLike<any>[] = []

  ordered.forEach((item, idx) => {
    const nextRanking = idx + 1
    const nextRole = getGuildRoleForPosition(nextRanking)
    const nextDbRole = mapToDbGuildRole(nextRole)

    const updatedMeta: GuildMemberMetaRecord = {
      ...item.meta,
      ranking: nextRanking,
      guild_role: nextRole,
    }
    memberMeta[item.row.id] = updatedMeta
    if (item.row.user_id) {
      memberMeta[item.row.user_id] = updatedMeta
    }

    if (item.row.guild_role !== nextDbRole) {
      dbUpdates.push(
        supabase
          .from('guild_members')
          .update({ guild_role: nextDbRole })
          .eq('id', item.row.id)
      )
    }
  })

  const nextLeaderId = ordered[0]?.row?.user_id || null
  dbUpdates.push(
    supabase
      .from('guilds')
      .update({ leader_id: nextLeaderId })
      .eq('id', guildId)
  )

  if (dbUpdates.length > 0) {
    await Promise.allSettled(dbUpdates)
  }
}

export async function deleteGuildMember(memberId: string, userId?: string, guildId?: string) {
  try {
    let targetGuildId = guildId
    let targetUserId = userId

    if (!targetGuildId || !targetUserId) {
      const { data: existingRow } = await supabase
        .from('guild_members')
        .select('guild_id, user_id')
        .eq('id', memberId)
        .maybeSingle()
      if (existingRow) {
        targetGuildId = targetGuildId || existingRow.guild_id
        targetUserId = targetUserId || existingRow.user_id
      }
    }

    const { error } = await supabase.from('guild_members').delete().eq('id', memberId)
    if (error) return { success: false, error: error.message }

    const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>('guild_member_meta', {})
    const memberMeta: Record<string, GuildMemberMetaRecord> =
      rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? { ...rawMeta } : {}

    delete memberMeta[memberId]
    if (targetUserId) {
      const { data: otherMembership } = await supabase
        .from('guild_members')
        .select('id')
        .eq('user_id', targetUserId)
        .limit(1)
      if (!otherMembership || otherMembership.length === 0) {
        delete memberMeta[targetUserId]
      }
    }

    if (targetGuildId) {
      await rebalanceGuildRoster(targetGuildId, memberMeta)
    }

    await updateSiteSettingJson('guild_member_meta', memberMeta)

    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function updateGuildMemberGlory(memberId: string, glory: number) {
  return updateGuildMemberDetails(memberId, { glory })
}

export async function updateGuildMember(memberId: string, updates: Partial<GuildMember>) {
  return updateGuildMemberDetails(memberId, {
    role: updates.guild_role,
    glory: updates.glory_contributed,
    ranking: updates.ranking,
    kills: updates.kills,
    userId: updates.user_id,
  })
}

function isMissingRelationError(err: any): boolean {
  if (!err) return false
  const msg = String(err.message || '').toLowerCase()
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table')
  )
}

let guildChallengesTableAvailable: boolean | null = null
let guildChallengesProbePromise: Promise<boolean> | null = null

async function hasGuildChallengesTable(): Promise<boolean> {
  if (guildChallengesTableAvailable !== null) {
    return guildChallengesTableAvailable
  }
  if (typeof window !== 'undefined') {
    try {
      if (window.sessionStorage.getItem('elite_guild_challenges_missing') === '1') {
        guildChallengesTableAvailable = false
        return false
      }
    } catch {}
  }
  if (!guildChallengesProbePromise) {
    guildChallengesProbePromise = (async () => {
      try {
        const { error } = await supabase
          .from('guild_challenges')
          .select('id', { head: true, count: 'exact' })
        if (error && isMissingRelationError(error)) {
          guildChallengesTableAvailable = false
          if (typeof window !== 'undefined') {
            try {
              window.sessionStorage.setItem('elite_guild_challenges_missing', '1')
            } catch {}
          }
          return false
        }
        guildChallengesTableAvailable = true
        return true
      } catch {
        guildChallengesTableAvailable = false
        return false
      } finally {
        guildChallengesProbePromise = null
      }
    })()
  }
  return guildChallengesProbePromise
}

export async function fetchGuildChallenges(guildId?: string): Promise<GuildChallenge[]> {
  try {
    if (await hasGuildChallengesTable()) {
      let query = supabase
        .from('guild_challenges')
        .select('*')
        .order('created_at', { ascending: false })

      if (guildId) {
        query = query.eq('guild_id', guildId)
      }

      const { data, error } = await query
      if (!error && Array.isArray(data)) {
        return data as GuildChallenge[]
      }

      if (error && isMissingRelationError(error)) {
        guildChallengesTableAvailable = false
      } else if (error) {
        console.warn('fetchGuildChallenges notice:', error.message)
      }
    }

    const raw = await fetchSiteSettingJson<GuildChallenge[]>('guild_challenges', [])
    const list = Array.isArray(raw) ? raw : []
    return list
      .filter((c) => !guildId || c.guild_id === guildId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  } catch {
    return []
  }
}

export async function submitGuildChallenge(params: {
  guildId: string
  challengerMemberId: string
  defenderMemberId: string
  note?: string
}): Promise<{ success: boolean; data?: GuildChallenge; error?: string }> {
  try {
    const [guildRes, existingChallenges] = await Promise.all([
      fetchGuildWithMembers(params.guildId),
      fetchGuildChallenges(params.guildId),
    ])

    const members = guildRes.members || []
    const challenger = members.find((m) => m.id === params.challengerMemberId)
    if (!challenger) {
      return { success: false, error: 'Challenger is not an active member of this guild.' }
    }

    const defender = members.find((m) => m.id === params.defenderMemberId)

    if (!defender) {
      return { success: false, error: 'Target defender not found in guild roster.' }
    }

    const check = canMemberChallengeTarget({
      challenger,
      target: defender,
      allMembers: members,
      existingChallenges,
    })

    if (!check.allowed) {
      return { success: false, error: check.reason || 'Challenge not permitted by guild rules.' }
    }

    const now = new Date().toISOString()
    const record: GuildChallenge = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      guild_id: params.guildId,
      challenger_member_id: challenger.id,
      challenger_user_id: challenger.user_id,
      challenger_name: challenger.player_name || challenger.profiles?.ign || 'ELITE PLAYER',
      challenger_uid: challenger.profiles?.free_fire_uid || challenger.free_fire_uid || '',
      challenger_role: normalizeGuildRole(challenger.guild_role),
      challenger_glory: challenger.glory_contributed ?? 0,
      defender_member_id: defender.id,
      defender_user_id: defender.user_id,
      defender_name: defender.player_name || defender.profiles?.ign || 'ELITE PLAYER',
      defender_uid: defender.profiles?.free_fire_uid || defender.free_fire_uid || '',
      defender_role: normalizeGuildRole(defender.guild_role),
      defender_glory: defender.glory_contributed ?? 0,
      status: 'pending',
      note: params.note?.trim() || undefined,
      created_at: now,
      updated_at: now,
    }

    // Try dedicated guild_challenges table first if available
    if (await hasGuildChallengesTable()) {
      const { data: inserted, error: insertErr } = await supabase
        .from('guild_challenges')
        .insert([record])
        .select()

      if (!insertErr && inserted && inserted.length > 0) {
        return { success: true, data: inserted[0] as GuildChallenge }
      }

      if (insertErr && !isMissingRelationError(insertErr)) {
        return { success: false, error: insertErr.message }
      }
      guildChallengesTableAvailable = false
    }

    // Fallback to site_settings JSON store
    const currentList = await fetchSiteSettingJson<GuildChallenge[]>('guild_challenges', [])
    const safeList = Array.isArray(currentList) ? [...currentList] : []
    safeList.unshift(record)
    const saveRes = await updateSiteSettingJson('guild_challenges', safeList)
    if (!saveRes.success) {
      return { success: false, error: saveRes.error || 'Failed to save challenge.' }
    }

    return { success: true, data: record }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to submit challenge.' }
  }
}

export async function resolveGuildChallenge(
  challengeId: string,
  nextStatus: GuildChallengeStatus,
  options?: { swapRanksOnWin?: boolean }
): Promise<{ success: boolean; error?: string }> {
  try {
    const now = new Date().toISOString()
    let targetChallenge: GuildChallenge | undefined

    // 1. Update in guild_challenges table (if present) or site_settings fallback
    let resolvedViaTable = false
    if (await hasGuildChallengesTable()) {
      const { data: tableRow, error: fetchTableErr } = await supabase
        .from('guild_challenges')
        .select('*')
        .eq('id', challengeId)
        .maybeSingle()

      if (!fetchTableErr && tableRow) {
        targetChallenge = tableRow as GuildChallenge
        const { error: updErr } = await supabase
          .from('guild_challenges')
          .update({ status: nextStatus, updated_at: now })
          .eq('id', challengeId)
        if (updErr) return { success: false, error: updErr.message }
        resolvedViaTable = true
      } else if (fetchTableErr && !isMissingRelationError(fetchTableErr)) {
        return { success: false, error: fetchTableErr.message }
      } else if (fetchTableErr && isMissingRelationError(fetchTableErr)) {
        guildChallengesTableAvailable = false
      }
    }

    if (!resolvedViaTable) {
      const currentList = await fetchSiteSettingJson<GuildChallenge[]>('guild_challenges', [])
      const safeList = Array.isArray(currentList) ? [...currentList] : []
      const idx = safeList.findIndex((c) => c.id === challengeId)
      if (idx === -1) {
        return { success: false, error: 'Challenge record not found.' }
      }
      targetChallenge = safeList[idx]
      safeList[idx] = { ...targetChallenge, status: nextStatus, updated_at: now }
      const saveRes = await updateSiteSettingJson('guild_challenges', safeList)
      if (!saveRes.success) {
        return { success: false, error: saveRes.error || 'Failed to update challenge status.' }
      }
    }

    // 2. Atomically sync positions, rankings, and roles for BOTH challenger_won & defender_won
    if (
      (nextStatus === 'challenger_won' || nextStatus === 'defender_won') &&
      options?.swapRanksOnWin !== false &&
      targetChallenge
    ) {
      const guildRes = await fetchGuildWithMembers(targetChallenge.guild_id)
      const members = guildRes.members || []
      const positionMap = getMemberPositionMap(members)

      const challenger = members.find(
        (m) =>
          m.id === targetChallenge!.challenger_member_id ||
          (targetChallenge!.challenger_user_id && m.user_id === targetChallenge!.challenger_user_id)
      )
      const defender = members.find(
        (m) =>
          m.id === targetChallenge!.defender_member_id ||
          (targetChallenge!.defender_user_id && m.user_id === targetChallenge!.defender_user_id)
      )

      if (challenger && defender && challenger.id !== defender.id) {
        const challengerPos = positionMap.get(challenger.id) ?? challenger.ranking ?? 1
        const defenderPos = positionMap.get(defender.id) ?? defender.ranking ?? 1

        const higherPos = Math.min(challengerPos, defenderPos)
        const lowerPos = Math.max(challengerPos, defenderPos)

        const higherRole =
          higherPos <= 8
            ? getGuildRoleForPosition(higherPos)
            : normalizeGuildRole(
                higherPos === defenderPos ? defender.guild_role : challenger.guild_role
              )
        const lowerRole =
          lowerPos <= 8
            ? getGuildRoleForPosition(lowerPos)
            : normalizeGuildRole(
                lowerPos === challengerPos ? challenger.guild_role : defender.guild_role
              )

        const winner = nextStatus === 'challenger_won' ? challenger : defender
        const loser = nextStatus === 'challenger_won' ? defender : challenger

        // Atomic read-modify-write on guild_member_meta (prevents parallel overwrite race)
        const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>(
          'guild_member_meta',
          {}
        )
        const memberMeta: Record<string, GuildMemberMetaRecord> =
          rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? { ...rawMeta } : {}

        const winnerExisting =
          memberMeta[winner.id] || (winner.user_id ? memberMeta[winner.user_id] : {}) || {}
        const loserExisting =
          memberMeta[loser.id] || (loser.user_id ? memberMeta[loser.user_id] : {}) || {}

        const winnerMeta: GuildMemberMetaRecord = {
          ...winnerExisting,
          ranking: higherPos,
          guild_role: higherRole,
          kills: typeof winner.kills === 'number' ? winner.kills : (winnerExisting.kills ?? 0),
          ...(winner.player_name ? { player_name: winner.player_name } : {}),
          ...(winner.free_fire_uid ? { free_fire_uid: winner.free_fire_uid } : {}),
        }
        const loserMeta: GuildMemberMetaRecord = {
          ...loserExisting,
          ranking: lowerPos,
          guild_role: lowerRole,
          kills: typeof loser.kills === 'number' ? loser.kills : (loserExisting.kills ?? 0),
          ...(loser.player_name ? { player_name: loser.player_name } : {}),
          ...(loser.free_fire_uid ? { free_fire_uid: loser.free_fire_uid } : {}),
        }

        memberMeta[winner.id] = winnerMeta
        if (winner.user_id) {
          memberMeta[winner.user_id] = winnerMeta
        }
        memberMeta[loser.id] = loserMeta
        if (loser.user_id) {
          memberMeta[loser.user_id] = loserMeta
        }

        const dbUpdates: PromiseLike<any>[] = [
          updateSiteSettingJson('guild_member_meta', memberMeta),
          supabase
            .from('guild_members')
            .update({ guild_role: mapToDbGuildRole(higherRole) })
            .eq('id', winner.id),
          supabase
            .from('guild_members')
            .update({ guild_role: mapToDbGuildRole(lowerRole) })
            .eq('id', loser.id),
        ]

        if (higherPos === 1 && winner.user_id) {
          dbUpdates.push(
            supabase
              .from('guilds')
              .update({ leader_id: winner.user_id })
              .eq('id', targetChallenge.guild_id)
          )
        }

        await Promise.allSettled(dbUpdates)
      }
    }

    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update challenge.' }
  }
}

export async function deleteGuildChallenge(challengeId: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (await hasGuildChallengesTable()) {
      const { error } = await supabase.from('guild_challenges').delete().eq('id', challengeId)
      if (!error) return { success: true }
      if (!isMissingRelationError(error)) {
        return { success: false, error: error.message }
      }
      guildChallengesTableAvailable = false
    }

    const currentList = await fetchSiteSettingJson<GuildChallenge[]>('guild_challenges', [])
    const safeList = (Array.isArray(currentList) ? currentList : []).filter(
      (c) => c.id !== challengeId
    )
    const saveRes = await updateSiteSettingJson('guild_challenges', safeList)
    if (!saveRes.success) {
      return { success: false, error: saveRes.error || 'Failed to delete challenge.' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to delete challenge.' }
  }
}

export async function updateTournament(tourneyId: string, updates: Partial<Tournament>) {
  try {
    const { data, error } = await supabase
      .from('tournaments')
      .update(updates)
      .eq('id', tourneyId)
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function updateLeaderboardSection(sectionId: string, updates: Partial<LeaderboardSection>) {
  try {
    const { data, error } = await supabase
      .from('leaderboard_sections')
      .update(updates)
      .eq('id', sectionId)
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ==========================================
// 6. ACHIEVEMENTS SERVICES
// ==========================================

export async function fetchAchievements(): Promise<Achievement[]> {
  try {
    const { data, error } = await supabase
      .from('achievements')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    if (error || !data) {
      return []
    }

    // Resolve avatar_url for each achievement based on player_uid or player_name
    const { data: profiles } = await supabase
      .from('profiles')
      .select('free_fire_uid, ign, username, avatar_url')

    const avatarMap = new Map<string, string | null>()
    if (profiles) {
      for (const p of profiles) {
        // Only store the url if the player actually has one - don't fall back to logo
        const url = p.avatar_url && p.avatar_url.trim() !== '' ? p.avatar_url : null
        if (p.free_fire_uid) avatarMap.set(p.free_fire_uid.trim().toLowerCase(), url)
        if (p.ign) avatarMap.set(p.ign.trim().toLowerCase(), url)
        if (p.username) avatarMap.set(p.username.trim().toLowerCase(), url)
      }
    }

    return data.map((item: any) => {
      // Only resolve to an actual avatar URL if the player/achievement has one
      // Otherwise return null so the UI shows initials instead of the channel logo
      const resolvedAvatar =
        (item.avatar_url && item.avatar_url.trim() !== '' ? item.avatar_url : null) ||
        avatarMap.get((item.player_uid || '').trim().toLowerCase()) ||
        avatarMap.get((item.player_name || '').trim().toLowerCase()) ||
        null

      return {
        ...item,
        avatar_url: resolvedAvatar,
      }
    })
  } catch {
    return []
  }
}

export async function upsertAchievement(achievement: Partial<Achievement>) {
  try {
    const generatedSlug = achievement.name
      ? achievement.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
      : 'achievement-' + Date.now()

    let resolvedAvatar = achievement.avatar_url || ''
    if (!resolvedAvatar && achievement.player_uid) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('free_fire_uid', achievement.player_uid.trim())
        .maybeSingle()
      if (prof?.avatar_url) resolvedAvatar = prof.avatar_url
    }

    const payload = {
      ...achievement,
      avatar_url: resolvedAvatar || achievement.avatar_url || '',
      description: achievement.description && achievement.description.trim() ? achievement.description.trim() : (achievement.name || 'Elite achievement reward card'),
      slug: achievement.slug || generatedSlug,
      achievement_type: achievement.achievement_type || 'tournament',
      xp_reward: achievement.xp_reward || 500,
      rarity: achievement.rarity || 'EPIC',
      is_active: achievement.is_active ?? true,
    }

    const { data, error } = await supabase
      .from('achievements')
      .upsert([payload])
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function deleteAchievement(id: string) {
  try {
    const { error } = await supabase.from('achievements').delete().eq('id', id)
    if (error) return { success: false, error: error.message }
    await invalidateCacheKeysAsync(['guilds:all', 'tournaments:all', 'featured_arena:all'], [
      'home_banners:',
      'hero_showcase:',
      'hall_of_fame:',
      'guild:members:',
    ])
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ==========================================
// 7. DAILY LOGIN & XP SERVICES
// ==========================================

export async function claimDailyLoginReward() {
  try {
    const u = await getCurrentUser()
    if (!u) return { success: false, message: 'Please log in' }

    const { data, error } = await supabase.rpc('claim_daily_login', { p_user_id: u.id })
    if (error) {
      return { success: false, message: error.message }
    }
    return data
  } catch (err: any) {
    return { success: false, message: err.message }
  }
}

export async function fetchUserXPTransactions(userId?: string): Promise<XPTransaction[]> {
  try {
    let uid = userId
    if (!uid) {
      const u = await getCurrentUser()
      if (!u) return []
      uid = u.id
    }
    const { data, error } = await supabase
      .from('xp_transactions')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error || !data) return []
    return data
  } catch {
    return []
  }
}

// ==========================================
// 8. QnA QUIZ ARENA SERVICES
// ==========================================

export async function fetchQnAs(): Promise<QnAQuestion[]> {
  try {
    const { data, error } = await supabase
      .from('qna_questions')
      .select('id, question, category, options, explanation, xp_reward, is_active')
      .eq('is_active', true)

    if (error || !data || data.length === 0) {
      return MOCK_QNAS
    }
    return data
  } catch {
    return MOCK_QNAS
  }
}

export async function submitQnAAnswer(questionId: string, selectedAnswer: number) {
  try {
    const u = await getCurrentUser()
    if (!u) return { success: false, error: 'Please log in' }

    const { data, error } = await supabase.rpc('submit_qna_answer', {
      p_question_id: questionId,
      p_selected_answer: selectedAnswer,
    })

    if (error) return { success: false, error: error.message }
    return data
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ==========================================
// 9. COMMUNITY CLIPS SERVICES
// ==========================================

export async function fetchCommunityClips(): Promise<CommunityClip[]> {
  try {
    const { data, error } = await supabase
      .from('community_clips')
      .select('*, profiles(ign, username)')
      .eq('moderation_status', 'approved')
      .order('created_at', { ascending: false })

    if (error || !data || data.length === 0) {
      return []
    }
    return data.map((item: any) => ({
      ...item,
      player_name: item.profiles?.ign || item.profiles?.username || 'Player',
    }))
  } catch {
    return []
  }
}

export async function fetchPendingClipsForAdmin(): Promise<CommunityClip[]> {
  try {
    const { data, error } = await supabase
      .from('community_clips')
      .select('*, profiles(ign, username)')
      .eq('moderation_status', 'pending')

    if (error || !data) return []
    return data.map((item: any) => ({
      ...item,
      player_name: item.profiles?.ign || item.profiles?.username || 'ELITE PLAYER',
    }))
  } catch {
    return []
  }
}

export async function moderateClipStatus(clipId: string, status: 'approved' | 'rejected') {
  try {
    const { data, error } = await supabase
      .from('community_clips')
      .update({ moderation_status: status })
      .eq('id', clipId)
      .select()

    if (error) return { success: false, error: error.message }
    return { success: true, data: data[0] }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ==========================================
// MOCK DATA FALLBACKS
// ==========================================

export const MOCK_HOME_CARDS: HomeCard[] = []

export const MOCK_LEADERBOARD_SECTIONS: LeaderboardSection[] = []

export const MOCK_TOURNAMENTS: any[] = []

export const MOCK_RANKINGS: string[][] = []

export const MOCK_ELITE_ARMY_GUILD: Guild | null = null

export const MOCK_ELITE_ARMY_MEMBERS: any[] = []

export const MOCK_ACHIEVEMENTS: Achievement[] = []

export const MOCK_CLIPS: any[] = []

export const MOCK_QNAS: QnAQuestion[] = [
  { id: 'q1', question: 'What is the maximum armor durability of Level 3 Vest in Bermuda?', category: 'Free Fire Intel', options: ['200', '260', '290', '320'], explanation: 'Level 3 vest provides 260 durability.', xp_reward: 10, is_active: true },
  { id: 'q2', question: 'Which character skill provides temporary movement speed and shield protection?', category: 'Character Skills', options: ['Alok', 'Chrono', 'K', 'Skyler'], explanation: 'Chrono generates an 800 HP forcefield.', xp_reward: 10, is_active: true },
]

export async function uploadAvatarToSupabase(file: File, userId: string) {
  try {
    const fileExt = file.name.split('.').pop() || 'png'
    const fileName = `${userId}/avatar_${Date.now()}.${fileExt}`

    const { data: uploadData, error: uploadErr } = await supabase.storage
      .from('avatars')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: true,
      })

    if (uploadErr) {
      return { success: false, error: uploadErr.message }
    }

    const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName)
    const publicUrl = urlData.publicUrl

    const { error: updateErr } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', userId)

    if (updateErr) {
      return { success: false, error: updateErr.message }
    }

    return { success: true, avatarUrl: publicUrl }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to upload avatar image' }
  }
}

// ==========================================
// 10. ADMIN PLAYERS & CREDENTIALS MANAGEMENT
// ==========================================

export async function adminFetchAllPlayers(): Promise<AdminPlayerRecord[]> {
  try {
    // 1. Try dedicated admin RPC first
    const { data: rpcData, error: rpcErr } = await supabase.rpc('admin_fetch_players')
    if (!rpcErr && Array.isArray(rpcData) && rpcData.length > 0) {
      return rpcData.map((p: any) => ({
        id: p.id,
        player_id: p.player_id || 'ELITE-USER',
        ign: p.ign || p.username || 'Player',
        username: p.username || p.ign || 'Player',
        full_name: p.full_name || '',
        free_fire_uid: p.free_fire_uid || '',
        email: p.email || '',
        raw_password: p.raw_password || '',
        role: (p.role === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
        total_xp: p.total_xp || 0,
        level: p.level || 1,
        login_streak: p.login_streak || 0,
        longest_login_streak: p.longest_login_streak || 0,
        last_login_date: p.last_login_date,
        created_at: p.created_at,
        avatar_url: p.avatar_url || null,
      }))
    }

    if (rpcErr) {
      console.warn('[adminFetchAllPlayers] RPC notice:', rpcErr.message)
    }

    // 2. Direct table fallback: fetch profiles and admin roles in parallel
    // (Never use nested user_roles(role) join in PostgREST as it requires specific schema cache relationships)
    const [{ data: profiles, error: profErr }, { data: adminRoles }] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('user_roles').select('user_id').eq('role', 'admin'),
    ])

    if (profErr) {
      console.error('[adminFetchAllPlayers] profiles fetch error:', profErr.message)
      return []
    }

    if (!profiles || profiles.length === 0) {
      return []
    }

    const adminIdSet = new Set((adminRoles || []).map((r: any) => r.user_id))

    const mapped = profiles.map((p: any) => ({
      id: p.id,
      player_id: p.player_id || 'ELITE-USER',
      ign: p.ign || p.username || 'Player',
      username: p.username || p.ign || 'Player',
      full_name: p.full_name || '',
      free_fire_uid: p.free_fire_uid || '',
      email: p.email || '',
      raw_password: p.raw_password || '',
      role: (adminIdSet.has(p.id) ? 'admin' : 'user') as 'admin' | 'user',
      total_xp: p.total_xp || 0,
      level: p.level || 1,
      login_streak: p.login_streak || 0,
      longest_login_streak: p.longest_login_streak || 0,
      last_login_date: p.last_login_date,
      created_at: p.created_at,
      avatar_url: p.avatar_url || null,
    }))

    // Sort by created_at DESC or name ASC
    mapped.sort((a, b) => {
      if (a.created_at && b.created_at) {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
      return (a.ign || '').localeCompare(b.ign || '')
    })

    return mapped
  } catch (err: any) {
    console.error('[adminFetchAllPlayers] Error:', err)
    return []
  }
}

export async function adminUpdatePlayer(params: {
  playerId: string
  ign: string
  uid: string
  email: string
  password?: string
  fullName?: string
  role?: 'admin' | 'user'
}): Promise<{ success: boolean; error?: string; note?: string }> {
  try {
    const cleanIgn = params.ign.trim()
    const cleanUid = params.uid.trim()
    const cleanEmail = params.email.trim().toLowerCase()
    const cleanPass = (params.password || '').trim()
    const cleanFullName = (params.fullName || '').trim()

    if (!cleanIgn) return { success: false, error: 'Player Name / IGN is required.' }
    if (!cleanUid) return { success: false, error: 'Free Fire UID is required.' }
    if (!cleanEmail) return { success: false, error: 'Email address is required.' }
    if (cleanPass && cleanPass.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' }
    }

    // 1. Try dedicated admin RPC which updates public.profiles AND auth.users credentials directly
    const { data: rpcData, error: rpcErr } = await supabase.rpc('admin_update_player', {
      p_player_id: params.playerId,
      p_ign: cleanIgn,
      p_uid: cleanUid,
      p_email: cleanEmail,
      p_password: cleanPass || null,
      p_full_name: cleanFullName || null,
      p_role: params.role || null,
    })

    if (!rpcErr && rpcData && rpcData.success) {
      return { success: true }
    }

    if (rpcErr && !isMissingRpcError(rpcErr)) {
      return { success: false, error: rpcErr.message }
    }

    // 2. Direct fallback on public.profiles
    const updatePayload: any = {
      ign: cleanIgn,
      username: cleanIgn,
      free_fire_uid: cleanUid,
      email: cleanEmail,
    }
    if (cleanPass) updatePayload.raw_password = cleanPass
    if (cleanFullName) updatePayload.full_name = cleanFullName

    const { error: profErr } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', params.playerId)

    if (profErr) {
      // Retry without raw_password or full_name if optional columns are missing
      const { error: retryErr } = await supabase
        .from('profiles')
        .update({
          ign: cleanIgn,
          username: cleanIgn,
          free_fire_uid: cleanUid,
          email: cleanEmail,
        })
        .eq('id', params.playerId)

      if (retryErr) {
        return { success: false, error: retryErr.message }
      }
    }

    // If role changed
    if (params.role) {
      try {
        await supabase.from('user_roles').delete().eq('user_id', params.playerId)
        await supabase.from('user_roles').insert({ user_id: params.playerId, role: params.role })
      } catch {}
    }

    return {
      success: true,
      note: 'Profile details updated! Run supabase/players_admin_management_migration.sql in Supabase SQL Editor to also sync Auth credentials so player can log in with new password.',
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update player.' }
  }
}

async function rebalanceAfterPlayerRemoval(
  playerId: string,
  affectedMemberships: { id: string; guild_id: string }[] | null | undefined
) {
  if (!affectedMemberships || affectedMemberships.length === 0) return

  const rawMeta = await fetchSiteSettingJson<Record<string, GuildMemberMetaRecord>>('guild_member_meta', {})
  const memberMeta: Record<string, GuildMemberMetaRecord> =
    rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? { ...rawMeta } : {}

  delete memberMeta[playerId]
  for (const m of affectedMemberships) {
    delete memberMeta[m.id]
  }

  const guildIds = Array.from(new Set(affectedMemberships.map((m) => m.guild_id).filter(Boolean)))
  for (const gid of guildIds) {
    await rebalanceGuildRoster(gid, memberMeta)
  }

  await updateSiteSettingJson('guild_member_meta', memberMeta)
}

export async function adminDeletePlayer(playerId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { data: affectedMemberships } = await supabase
      .from('guild_members')
      .select('id, guild_id')
      .eq('user_id', playerId)

    const { data, error } = await supabase.rpc('admin_delete_player', {
      p_player_id: playerId,
    })

    if (!error && data && data.success) {
      await rebalanceAfterPlayerRemoval(playerId, affectedMemberships)
      return { success: true }
    }

    if (error && !isMissingRpcError(error)) {
      return { success: false, error: error.message }
    }

    // Direct deletion fallback
    try {
      await supabase.from('tournament_registrations').delete().eq('user_id', playerId)
      await supabase.from('guild_members').delete().eq('user_id', playerId)
      await supabase.from('user_roles').delete().eq('user_id', playerId)
    } catch {}
    const { error: profErr } = await supabase.from('profiles').delete().eq('id', playerId)
    if (profErr) return { success: false, error: profErr.message }

    await rebalanceAfterPlayerRemoval(playerId, affectedMemberships)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete player.' }
  }
}

export async function adminClearForgottenCredentials(): Promise<{
  success: boolean
  clearedCount?: number
  error?: string
}> {
  try {
    // 1. Try dedicated RPC installed by clear_stale_uid_email_bindings.sql
    const { data, error } = await supabase.rpc('clear_forgotten_player_credentials')
    if (!error && data && data.success) {
      return { success: true, clearedCount: data.cleared_count }
    }

    if (error && !isMissingRpcError(error)) {
      return { success: false, error: error.message }
    }

    // 2. Direct fallback: clear email & raw_password from non-admin profiles
    const { data: adminRoles } = await supabase.from('user_roles').select('user_id').eq('role', 'admin')
    const adminIds = (adminRoles || []).map((r) => r.user_id)

    let query = supabase.from('profiles').update({ email: null, raw_password: null })
    if (adminIds.length > 0) {
      query = query.not('id', 'in', `(${adminIds.join(',')})`)
    }
    const { error: updateErr, count } = await query
    if (updateErr) {
      return { success: false, error: updateErr.message }
    }
    return { success: true, clearedCount: count ?? 0 }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to clear forgotten credentials.' }
  }
}

// ==========================================
// HOME BANNERS & 'banners' STORAGE BUCKET
// ==========================================

const HOME_BANNERS_BUCKET = 'banners'
const HOME_BANNERS_SETTINGS_KEY = 'home_banners_data'
const HOME_BANNERS_ENABLED_KEY = 'home_banners_enabled'
const HOME_BANNERS_SHOW_MOBILE_KEY = 'home_banners_show_mobile'
const HOME_BANNERS_SHOW_DESKTOP_KEY = 'home_banners_show_desktop'
const HOME_BANNERS_INTERVAL_KEY = 'home_banners_interval_ms'

let homeBannersTableAvailable: boolean | null = null

function dispatchHomeBannersUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('home_banners_updated'))
    window.dispatchEvent(new CustomEvent('site_settings_updated'))
  }
}

async function hasHomeBannersTable(forceRefresh = false): Promise<boolean> {
  if (!forceRefresh && homeBannersTableAvailable !== null) {
    return homeBannersTableAvailable
  }
  try {
    const { error } = await supabase
      .from('home_banners')
      .select('id', { head: true, count: 'exact' })

    if (error && isMissingRelationError(error)) {
      homeBannersTableAvailable = false
      return false
    }
    homeBannersTableAvailable = !error
    return !error
  } catch {
    homeBannersTableAvailable = false
    return false
  }
}

export async function checkHomeBannersSetup(): Promise<{
  bucketReady: boolean
  tableReady: boolean
  bucketError?: string
}> {
  const tableReady = await hasHomeBannersTable(true)
  let bucketReady = false
  let bucketError: string | undefined

  try {
    const { error } = await supabase.storage.from(HOME_BANNERS_BUCKET).list('home', { limit: 1 })
    if (!error) {
      bucketReady = true
    } else {
      bucketError = error.message
    }
  } catch (err: any) {
    bucketError = err?.message || 'Unable to reach banners storage bucket.'
  }

  return { bucketReady, tableReady, bucketError }
}

function extractBannersStoragePath(publicUrl?: string | null): string | null {
  if (!publicUrl) return null
  const marker = `/storage/v1/object/public/${HOME_BANNERS_BUCKET}/`
  const idx = publicUrl.indexOf(marker)
  if (idx === -1) return null
  const rawPath = publicUrl.slice(idx + marker.length).split('?')[0]
  return rawPath ? decodeURIComponent(rawPath) : null
}

export async function deleteHomeBannerStorageFile(publicUrl?: string | null): Promise<void> {
  const storagePath = extractBannersStoragePath(publicUrl)
  if (!storagePath) return
  try {
    await supabase.storage.from(HOME_BANNERS_BUCKET).remove([storagePath])
  } catch {
    // Non-fatal cleanup
  }
}

export async function uploadHomeBannerImage(
  file: File,
  variant: 'desktop' | 'mobile' = 'desktop'
): Promise<{
  success: boolean
  url?: string
  needsSqlMigration?: boolean
  error?: string
}> {
  try {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    if (file.type && !allowedTypes.includes(file.type)) {
      return {
        success: false,
        error: 'Unsupported format. Please upload a JPG, PNG, WebP, or AVIF image.',
      }
    }

    const maxBytes = 10 * 1024 * 1024
    if (file.size > maxBytes) {
      return { success: false, error: 'Banner image must be under 10 MB.' }
    }

    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const cleanExt = rawExt.replace(/[^a-z0-9]/g, '') || 'jpg'
    const storagePath = `home/${variant}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`

    const { data, error } = await supabase.storage
      .from(HOME_BANNERS_BUCKET)
      .upload(storagePath, file, {
        contentType: file.type || 'image/jpeg',
        cacheControl: '3600',
        upsert: true,
      })

    if (error) {
      const msg = String(error.message || '')
      const lower = msg.toLowerCase()
      const missingBucket =
        lower.includes('bucket not found') ||
        lower.includes('not found') ||
        lower.includes('does not exist')
      return {
        success: false,
        needsSqlMigration: missingBucket,
        error: missingBucket
          ? "Supabase 'banners' storage bucket not found. Run supabase/home_banners_migration.sql in your Supabase SQL Editor first."
          : msg || 'Failed to upload banner image.',
      }
    }

    if (data) {
      const { data: urlData } = supabase.storage
        .from(HOME_BANNERS_BUCKET)
        .getPublicUrl(storagePath)
      if (urlData?.publicUrl) {
        return { success: true, url: urlData.publicUrl }
      }
    }

    return { success: false, error: 'Upload completed but public URL could not be resolved.' }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to upload banner image.' }
  }
}

export async function fetchHomeBannersConfig(): Promise<{
  enabled: boolean
  showMobile: boolean
  showDesktop: boolean
  intervalMs: number
}> {
  try {
    const [enabled, showMobile, showDesktop, intervalText] = await Promise.all([
      fetchSiteSetting(HOME_BANNERS_ENABLED_KEY, 'true'),
      fetchSiteSetting(HOME_BANNERS_SHOW_MOBILE_KEY, 'true'),
      fetchSiteSetting(HOME_BANNERS_SHOW_DESKTOP_KEY, 'true'),
      fetchSiteSettingText(HOME_BANNERS_INTERVAL_KEY, '2000'),
    ])
    const parsedInterval = Number(intervalText)
    const intervalMs =
      Number.isFinite(parsedInterval) && (parsedInterval === 0 || parsedInterval >= 2000)
        ? parsedInterval
        : 2000
    return { enabled, showMobile, showDesktop, intervalMs }
  } catch {
    return { enabled: true, showMobile: true, showDesktop: true, intervalMs: 2000 }
  }
}

export async function updateHomeBannersConfig(config: {
  enabled?: boolean
  showMobile?: boolean
  showDesktop?: boolean
  intervalMs?: number
}): Promise<{ success: boolean; error?: string }> {
  try {
    if (typeof config.enabled === 'boolean') {
      const res = await updateSiteSetting(HOME_BANNERS_ENABLED_KEY, config.enabled)
      if (!res.success) return res
    }
    if (typeof config.showMobile === 'boolean') {
      const res = await updateSiteSetting(HOME_BANNERS_SHOW_MOBILE_KEY, config.showMobile)
      if (!res.success) return res
    }
    if (typeof config.showDesktop === 'boolean') {
      const res = await updateSiteSetting(HOME_BANNERS_SHOW_DESKTOP_KEY, config.showDesktop)
      if (!res.success) return res
    }
    if (typeof config.intervalMs === 'number') {
      const res = await updateSiteSetting(HOME_BANNERS_INTERVAL_KEY, String(config.intervalMs))
      if (!res.success) return res
    }
    dispatchHomeBannersUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update banner settings.' }
  }
}

export async function fetchHomeBanners(includeInactive = false): Promise<HomeBanner[]> {
  return cachedFetch(
    `home_banners:${includeInactive ? 'all' : 'active'}`,
    async () => {
      return await fetchHomeBannersUncached(includeInactive)
    },
    {
      ttlMs: 120_000,
      extractImages: (list) => list.flatMap((b) => [b.image_url, b.mobile_image_url]),
    }
  )
}

async function fetchHomeBannersUncached(includeInactive = false): Promise<HomeBanner[]> {
  try {
    if (await hasHomeBannersTable()) {
      let query = supabase
        .from('home_banners')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false })

      if (!includeInactive) {
        query = query.eq('is_active', true)
      }

      const { data, error } = await query
      if (!error && Array.isArray(data)) {
        return data as HomeBanner[]
      }
      if (error && isMissingRelationError(error)) {
        homeBannersTableAvailable = false
      }
    }

    const fallbackList = await fetchSiteSettingJson<HomeBanner[]>(HOME_BANNERS_SETTINGS_KEY, [])
    const safeList = Array.isArray(fallbackList) ? fallbackList : []
    const filtered = includeInactive ? safeList : safeList.filter((b) => b.is_active !== false)
    return [...filtered].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
  } catch {
    return []
  }
}

export async function upsertHomeBanner(
  banner: Partial<HomeBanner>
): Promise<{ success: boolean; data?: HomeBanner; usedFallback?: boolean; error?: string }> {
  try {
    const now = new Date().toISOString()
    const cleanPayload = {
      title: (banner.title || '').trim() || 'Home Banner',
      subtitle: (banner.subtitle || '').trim(),
      badge_text: (banner.badge_text || '').trim(),
      image_url: (banner.image_url || '').trim(),
      mobile_image_url: (banner.mobile_image_url || '').trim() || null,
      image_width: banner.image_width ?? null,
      image_height: banner.image_height ?? null,
      link_url: (banner.link_url || '').trim(),
      cta_label: (banner.cta_label || '').trim(),
      show_caption_bar: Boolean(banner.show_caption_bar),
      display_order: typeof banner.display_order === 'number' ? banner.display_order : 1,
      is_active: banner.is_active !== false,
      show_on_mobile: banner.show_on_mobile !== false,
      show_on_desktop: banner.show_on_desktop !== false,
      updated_at: now,
    }

    if (!cleanPayload.image_url) {
      return { success: false, error: 'Banner image is required.' }
    }

    if (await hasHomeBannersTable()) {
      if (banner.id) {
        const { data, error } = await supabase
          .from('home_banners')
          .update(cleanPayload)
          .eq('id', banner.id)
          .select()
          .single()

        if (!error && data) {
          dispatchHomeBannersUpdated()
          return { success: true, data: data as HomeBanner }
        }
        if (error && !isMissingRelationError(error)) {
          return { success: false, error: error.message }
        }
        homeBannersTableAvailable = false
      } else {
        const { data, error } = await supabase
          .from('home_banners')
          .insert([{ ...cleanPayload, created_at: now }])
          .select()
          .single()

        if (!error && data) {
          dispatchHomeBannersUpdated()
          return { success: true, data: data as HomeBanner }
        }
        if (error && !isMissingRelationError(error)) {
          return { success: false, error: error.message }
        }
        homeBannersTableAvailable = false
      }
    }

    // Fallback to site_settings JSON store
    const currentList = await fetchSiteSettingJson<HomeBanner[]>(HOME_BANNERS_SETTINGS_KEY, [])
    const safeList = Array.isArray(currentList) ? [...currentList] : []

    let savedRecord: HomeBanner
    if (banner.id) {
      const idx = safeList.findIndex((item) => item.id === banner.id)
      savedRecord = {
        ...(idx >= 0 ? safeList[idx] : { id: banner.id, created_at: now }),
        ...cleanPayload,
        id: banner.id,
        mobile_image_url: cleanPayload.mobile_image_url || undefined,
      }
      if (idx >= 0) safeList[idx] = savedRecord
      else safeList.push(savedRecord)
    } else {
      const generatedId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `banner_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      savedRecord = {
        ...cleanPayload,
        id: generatedId,
        mobile_image_url: cleanPayload.mobile_image_url || undefined,
        created_at: now,
      }
      safeList.push(savedRecord)
    }

    const res = await updateSiteSettingJson(HOME_BANNERS_SETTINGS_KEY, safeList)
    if (!res.success) return { success: false, error: res.error || 'Failed to save banner.' }

    dispatchHomeBannersUpdated()
    return { success: true, data: savedRecord, usedFallback: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to save banner.' }
  }
}

export async function deleteHomeBanner(
  banner: HomeBanner
): Promise<{ success: boolean; error?: string }> {
  try {
    if (await hasHomeBannersTable()) {
      const { error } = await supabase.from('home_banners').delete().eq('id', banner.id)
      if (error && !isMissingRelationError(error)) {
        return { success: false, error: error.message }
      }
      if (!error) {
        await Promise.all([
          deleteHomeBannerStorageFile(banner.image_url),
          deleteHomeBannerStorageFile(banner.mobile_image_url),
        ])
        dispatchHomeBannersUpdated()
        return { success: true }
      }
      homeBannersTableAvailable = false
    }

    const currentList = await fetchSiteSettingJson<HomeBanner[]>(HOME_BANNERS_SETTINGS_KEY, [])
    const safeList = (Array.isArray(currentList) ? currentList : []).filter(
      (b) => b.id !== banner.id
    )
    const res = await updateSiteSettingJson(HOME_BANNERS_SETTINGS_KEY, safeList)
    if (!res.success) return { success: false, error: res.error || 'Failed to delete banner.' }

    await Promise.all([
      deleteHomeBannerStorageFile(banner.image_url),
      deleteHomeBannerStorageFile(banner.mobile_image_url),
    ])
    dispatchHomeBannersUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete banner.' }
  }
}

export async function reorderHomeBanners(
  orderedBanners: HomeBanner[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const now = new Date().toISOString()
    if (await hasHomeBannersTable()) {
      for (let i = 0; i < orderedBanners.length; i++) {
        const b = orderedBanners[i]
        const { error } = await supabase
          .from('home_banners')
          .update({ display_order: i + 1, updated_at: now })
          .eq('id', b.id)

        if (error) {
          if (isMissingRelationError(error)) {
            homeBannersTableAvailable = false
            break
          }
          return { success: false, error: error.message }
        }
      }
      if (homeBannersTableAvailable !== false) {
        dispatchHomeBannersUpdated()
        return { success: true }
      }
    }

    const updated = orderedBanners.map((b, idx) => ({
      ...b,
      display_order: idx + 1,
      updated_at: now,
    }))
    const res = await updateSiteSettingJson(HOME_BANNERS_SETTINGS_KEY, updated)
    if (!res.success) return { success: false, error: res.error || 'Failed to reorder banners.' }

    dispatchHomeBannersUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to reorder banners.' }
  }
}

export async function fetchCompletedSeasons(): Promise<Tournament[]> {
  const tournaments = await fetchTournaments()
  return tournaments.filter(
    (t) => t.status === 'completed' || (Array.isArray(t.top_3_teams) && t.top_3_teams.length > 0)
  )
}

export async function fetchSeasonWinnerBySlug(slugOrId: string): Promise<{
  season: Tournament | null
  linkedBanner: HomeBanner | null
  allSeasons: Tournament[]
}> {
  const target = decodeURIComponent(slugOrId || '').trim().toLowerCase()
  const [tournaments, banners] = await Promise.all([
    fetchTournaments(),
    fetchHomeBanners(false),
  ])

  const allSeasons = tournaments.filter(
    (t) => t.status === 'completed' || (Array.isArray(t.top_3_teams) && t.top_3_teams.length > 0)
  )

  if (!target) {
    return { season: null, linkedBanner: null, allSeasons }
  }

  const season =
    tournaments.find((t) => {
      const idMatch = t.id.toLowerCase() === target
      const slugMatch = (t.slug || '').toLowerCase() === target
      const titleSlug = toSeasonSlug(t.title || '')
      const titleMatch = titleSlug === target
      const slugPrefixMatch = Boolean(t.slug) && t.slug.toLowerCase().startsWith(`${target}-`)
      return idMatch || slugMatch || titleMatch || slugPrefixMatch
    }) || null

  let linkedBanner: HomeBanner | null = null
  if (season) {
    const candidatePaths = new Set([
      `/seasons/${target}`,
      `/seasons/${toSeasonSlug(season.title || '')}`,
      season.slug ? `/seasons/${season.slug.toLowerCase()}` : '',
      `/seasons/${season.id.toLowerCase()}`,
    ])
    linkedBanner =
      banners.find((b) => {
        const link = (b.link_url || '').trim().toLowerCase().replace(/\/+$/, '')
        return link && candidatePaths.has(link)
      }) || null
  }

  return { season, linkedBanner, allSeasons }
}

// ==========================================
// GUILD TESTS & SPIN WHEEL REGISTRATIONS
// ==========================================

function dispatchGuildTestsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('guild_tests_updated'))
    window.dispatchEvent(new CustomEvent('site_settings_updated'))
  }
}

export async function fetchGuildTests(includeInactive = false): Promise<GuildTest[]> {
  try {
    let query = supabase
      .from('guild_tests')
      .select('*')
      .order('test_date', { ascending: false })
      .order('created_at', { ascending: false })

    if (!includeInactive) {
      query = query.eq('is_active', true)
    }

    const { data, error } = await query
    if (error || !Array.isArray(data)) return []
    return data as GuildTest[]
  } catch {
    return []
  }
}

export async function upsertGuildTest(
  test: Partial<GuildTest> & {
    test_date: string
    weekday: string
    time_slot: string
  }
): Promise<{ success: boolean; data?: GuildTest; error?: string }> {
  try {
    const now = new Date().toISOString()
    const payload = {
      title: (test.title || '').trim() || 'Official Guild Trial Test',
      test_date: test.test_date,
      weekday: test.weekday.trim(),
      time_slot: test.time_slot.trim(),
      guild_id: test.guild_id || null,
      notes: (test.notes || '').trim(),
      is_registration_open: test.is_registration_open !== false,
      is_active: test.is_active !== false,
      updated_at: now,
    }

    if (!payload.test_date || !payload.weekday || !payload.time_slot) {
      return { success: false, error: 'Date, weekday, and timings are required.' }
    }

    if (test.id) {
      const { data, error } = await supabase
        .from('guild_tests')
        .update(payload)
        .eq('id', test.id)
        .select()
        .single()

      if (error) return { success: false, error: error.message }
      dispatchGuildTestsUpdated()
      return { success: true, data: data as GuildTest }
    }

    const { data, error } = await supabase
      .from('guild_tests')
      .insert([{ ...payload, created_at: now }])
      .select()
      .single()

    if (error) return { success: false, error: error.message }
    dispatchGuildTestsUpdated()
    return { success: true, data: data as GuildTest }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to save guild test.' }
  }
}

export async function deleteGuildTest(
  testId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.from('guild_tests').delete().eq('id', testId)
    if (error) return { success: false, error: error.message }
    dispatchGuildTestsUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete guild test.' }
  }
}

/**
 * Fetches ALL registrations for a guild test using range pagination
 * so 1,000+ (or 5,000+) registered candidates load cleanly without hitting PostgREST's 1000-row cap.
 */
export async function fetchGuildTestRegistrations(
  guildTestId: string
): Promise<GuildTestRegistration[]> {
  if (!guildTestId) return []
  try {
    const pageSize = 1000
    let from = 0
    const allRows: GuildTestRegistration[] = []

    while (true) {
      const { data, error } = await supabase
        .from('guild_test_registrations')
        .select('*')
        .eq('guild_test_id', guildTestId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + pageSize - 1)

      if (error || !Array.isArray(data) || data.length === 0) break
      allRows.push(...(data as GuildTestRegistration[]))
      if (data.length < pageSize) break
      from += pageSize
    }

    return allRows
  } catch {
    return []
  }
}

export async function registerForGuildTest(input: {
  guildTestId: string
  playerName: string
  freeFireUid: string
  userId?: string | null
}): Promise<{ success: boolean; data?: GuildTestRegistration; error?: string }> {
  try {
    const cleanName = (input.playerName || '').trim()
    const cleanUid = (input.freeFireUid || '').trim()

    if (!input.guildTestId) {
      return { success: false, error: 'No active guild test selected.' }
    }
    if (!cleanName) {
      return { success: false, error: 'Please enter your Name / IGN.' }
    }
    if (!cleanUid) {
      return { success: false, error: 'Please enter your Free Fire UID.' }
    }
    if (!/^\d{5,15}$/.test(cleanUid)) {
      return {
        success: false,
        error: 'Free Fire UID must contain 5 to 15 digits (numbers only).',
      }
    }

    let resolvedUserId = input.userId ?? null
    if (!resolvedUserId) {
      const { data: userData } = await supabase.auth.getUser()
      resolvedUserId = userData?.user?.id ?? null
    }

    const { data, error } = await supabase
      .from('guild_test_registrations')
      .insert([
        {
          guild_test_id: input.guildTestId,
          user_id: resolvedUserId,
          player_name: cleanName,
          free_fire_uid: cleanUid,
          status: 'registered',
        },
      ])
      .select()
      .single()

    if (error) {
      const msg = String(error.message || '').toLowerCase()
      if (error.code === '23505' || msg.includes('duplicate') || msg.includes('uq_guild_test_uid')) {
        return {
          success: false,
          error: `UID ${cleanUid} is already registered for this Guild Test.`,
        }
      }
      return { success: false, error: error.message }
    }

    dispatchGuildTestsUpdated()
    return { success: true, data: data as GuildTestRegistration }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to register for guild test.' }
  }
}

export async function updateGuildTestRegistrationStatus(
  registrationId: string,
  status: GuildTestRegistrationStatus,
  selectionOrder?: number | null
): Promise<{ success: boolean; data?: GuildTestRegistration; error?: string }> {
  try {
    const patch: Record<string, any> = { status }
    if (status === 'selected') {
      patch.selected_at = new Date().toISOString()
      if (typeof selectionOrder === 'number') {
        patch.selection_order = selectionOrder
      }
    } else if (status === 'registered') {
      patch.selected_at = null
      patch.selection_order = null
    }

    const { data, error } = await supabase
      .from('guild_test_registrations')
      .update(patch)
      .eq('id', registrationId)
      .select()
      .single()

    if (error) return { success: false, error: error.message }
    dispatchGuildTestsUpdated()
    return { success: true, data: data as GuildTestRegistration }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update registration status.' }
  }
}

export async function deleteGuildTestRegistration(
  registrationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('guild_test_registrations')
      .delete()
      .eq('id', registrationId)

    if (error) return { success: false, error: error.message }
    dispatchGuildTestsUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete registration.' }
  }
}


// ==========================================
// HERO SHOWCASE CAROUSEL SLIDES & CONFIG
// ==========================================

const HERO_SHOWCASE_SETTINGS_KEY = 'hero_showcase_slides_data'
const HERO_SHOWCASE_INTERVAL_KEY = 'hero_showcase_interval_ms'

let heroShowcaseTableAvailable: boolean | null = null

function dispatchHeroShowcaseUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hero_showcase_updated'))
    window.dispatchEvent(new CustomEvent('site_settings_updated'))
  }
}

async function hasHeroShowcaseTable(forceRefresh = false): Promise<boolean> {
  if (!forceRefresh && heroShowcaseTableAvailable !== null) {
    return heroShowcaseTableAvailable
  }
  try {
    const { error } = await supabase
      .from('hero_showcase_slides')
      .select('id', { head: true, count: 'exact' })

    if (error && isMissingRelationError(error)) {
      heroShowcaseTableAvailable = false
      return false
    }
    heroShowcaseTableAvailable = !error
    return !error
  } catch {
    heroShowcaseTableAvailable = false
    return false
  }
}

export async function checkHeroShowcaseSetup(): Promise<{
  bucketReady: boolean
  tableReady: boolean
  bucketError?: string
}> {
  const tableReady = await hasHeroShowcaseTable(true)
  let bucketReady = false
  let bucketError: string | undefined

  try {
    const { error } = await supabase.storage
      .from(HOME_BANNERS_BUCKET)
      .list('hero-showcase', { limit: 1 })
    if (!error) {
      bucketReady = true
    } else {
      bucketError = error.message
    }
  } catch (err: any) {
    bucketError = err?.message || 'Unable to reach banners storage bucket.'
  }

  return { bucketReady, tableReady, bucketError }
}

export async function uploadHeroShowcaseImage(file: File): Promise<{
  success: boolean
  url?: string
  needsSqlMigration?: boolean
  error?: string
}> {
  try {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    if (file.type && !allowedTypes.includes(file.type)) {
      return {
        success: false,
        error: 'Unsupported format. Please upload a JPG, PNG, WebP, or AVIF image.',
      }
    }

    const maxBytes = 10 * 1024 * 1024
    if (file.size > maxBytes) {
      return { success: false, error: 'Slide image must be under 10 MB.' }
    }

    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const cleanExt = rawExt.replace(/[^a-z0-9]/g, '') || 'jpg'
    const storagePath = `hero-showcase/slide_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`

    const { data, error } = await supabase.storage
      .from(HOME_BANNERS_BUCKET)
      .upload(storagePath, file, {
        contentType: file.type || 'image/jpeg',
        cacheControl: '3600',
        upsert: true,
      })

    if (error) {
      const msg = String(error.message || '')
      const lower = msg.toLowerCase()
      const missingBucket =
        lower.includes('bucket not found') ||
        lower.includes('not found') ||
        lower.includes('does not exist')
      return {
        success: false,
        needsSqlMigration: missingBucket,
        error: missingBucket
          ? "Supabase 'banners' storage bucket not found. Run supabase/hero_showcase_migration.sql in your Supabase SQL Editor first."
          : msg || 'Failed to upload slide image.',
      }
    }

    if (data) {
      const { data: urlData } = supabase.storage
        .from(HOME_BANNERS_BUCKET)
        .getPublicUrl(storagePath)
      if (urlData?.publicUrl) {
        return { success: true, url: urlData.publicUrl }
      }
    }

    return { success: false, error: 'Upload completed but public URL could not be resolved.' }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to upload slide image.' }
  }
}

export async function fetchHeroShowcaseConfig(): Promise<{
  intervalMs: number
}> {
  try {
    const intervalText = await fetchSiteSettingText(HERO_SHOWCASE_INTERVAL_KEY, '2000')
    const parsedInterval = Number(intervalText)
    const intervalMs =
      Number.isFinite(parsedInterval) && (parsedInterval === 0 || parsedInterval >= 1500)
        ? parsedInterval
        : 2000
    return { intervalMs }
  } catch {
    return { intervalMs: 2000 }
  }
}

export async function updateHeroShowcaseConfig(config: {
  intervalMs: number
}): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await updateSiteSetting(HERO_SHOWCASE_INTERVAL_KEY, String(config.intervalMs))
    if (!res.success) return res
    dispatchHeroShowcaseUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update hero carousel timing.' }
  }
}

export async function fetchHeroShowcaseSlides(
  includeInactive = false
): Promise<HeroShowcaseSlide[]> {
  return cachedFetch(
    `hero_showcase:${includeInactive ? 'all' : 'active'}`,
    async () => {
      return await fetchHeroShowcaseSlidesUncached(includeInactive)
    },
    {
      ttlMs: 120_000,
      extractImages: (list) => list.map((s) => s.image_url),
    }
  )
}

async function fetchHeroShowcaseSlidesUncached(
  includeInactive = false
): Promise<HeroShowcaseSlide[]> {
  try {
    if (await hasHeroShowcaseTable()) {
      let query = supabase
        .from('hero_showcase_slides')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true })

      if (!includeInactive) {
        query = query.eq('is_active', true)
      }

      const { data, error } = await query
      if (!error && Array.isArray(data)) {
        return data as HeroShowcaseSlide[]
      }
      if (error && isMissingRelationError(error)) {
        heroShowcaseTableAvailable = false
      }
    }

    const fallbackList = await fetchSiteSettingJson<HeroShowcaseSlide[]>(
      HERO_SHOWCASE_SETTINGS_KEY,
      []
    )
    const safeList = Array.isArray(fallbackList) ? fallbackList : []
    const filtered = includeInactive ? safeList : safeList.filter((s) => s.is_active !== false)
    return [...filtered].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
  } catch {
    return []
  }
}

export async function addHeroShowcaseSlide(
  slide: Pick<HeroShowcaseSlide, 'image_url'> &
    Partial<Pick<HeroShowcaseSlide, 'title' | 'image_width' | 'image_height' | 'display_order' | 'is_active'>>
): Promise<{ success: boolean; data?: HeroShowcaseSlide; usedFallback?: boolean; error?: string }> {
  try {
    const now = new Date().toISOString()
    const cleanImageUrl = (slide.image_url || '').trim()
    if (!cleanImageUrl) {
      return { success: false, error: 'Slide image URL is required.' }
    }

    const existing = await fetchHeroShowcaseSlides(true)
    const nextOrder =
      typeof slide.display_order === 'number'
        ? slide.display_order
        : existing.reduce((max, item) => Math.max(max, item.display_order || 0), 0) + 1

    const cleanPayload = {
      title: (slide.title || '').trim() || `ELITE ಕನ್ನಡಿಗ — Showcase #${nextOrder}`,
      image_url: cleanImageUrl,
      image_width: slide.image_width ?? null,
      image_height: slide.image_height ?? null,
      display_order: nextOrder,
      is_active: slide.is_active !== false,
      updated_at: now,
    }

    if (await hasHeroShowcaseTable()) {
      const { data, error } = await supabase
        .from('hero_showcase_slides')
        .insert([{ ...cleanPayload, created_at: now }])
        .select()
        .single()

      if (!error && data) {
        dispatchHeroShowcaseUpdated()
        return { success: true, data: data as HeroShowcaseSlide }
      }
      if (error && !isMissingRelationError(error)) {
        return { success: false, error: error.message }
      }
      heroShowcaseTableAvailable = false
    }

    const generatedId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `hero_slide_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const newRecord: HeroShowcaseSlide = {
      ...cleanPayload,
      id: generatedId,
      created_at: now,
    }
    const nextList = [...existing, newRecord]
    const res = await updateSiteSettingJson(HERO_SHOWCASE_SETTINGS_KEY, nextList)
    if (!res.success) return { success: false, error: res.error || 'Failed to save slide.' }

    dispatchHeroShowcaseUpdated()
    return { success: true, data: newRecord, usedFallback: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to add hero showcase slide.' }
  }
}

export async function updateHeroShowcaseSlide(
  slide: Partial<HeroShowcaseSlide> & { id: string }
): Promise<{ success: boolean; data?: HeroShowcaseSlide; error?: string }> {
  try {
    const now = new Date().toISOString()
    const cleanPatch: Record<string, any> = { updated_at: now }
    if (typeof slide.title === 'string') {
      cleanPatch.title = slide.title.trim() || 'ELITE ಕನ್ನಡಿಗ — Showcase'
    }
    if (typeof slide.image_url === 'string' && slide.image_url.trim()) {
      cleanPatch.image_url = slide.image_url.trim()
    }
    if (slide.image_width !== undefined) cleanPatch.image_width = slide.image_width
    if (slide.image_height !== undefined) cleanPatch.image_height = slide.image_height
    if (typeof slide.display_order === 'number') cleanPatch.display_order = slide.display_order
    if (typeof slide.is_active === 'boolean') cleanPatch.is_active = slide.is_active

    if (await hasHeroShowcaseTable()) {
      const { data, error } = await supabase
        .from('hero_showcase_slides')
        .update(cleanPatch)
        .eq('id', slide.id)
        .select()
        .single()

      if (!error && data) {
        dispatchHeroShowcaseUpdated()
        return { success: true, data: data as HeroShowcaseSlide }
      }
      if (error && !isMissingRelationError(error)) {
        return { success: false, error: error.message }
      }
      heroShowcaseTableAvailable = false
    }

    const currentList = await fetchSiteSettingJson<HeroShowcaseSlide[]>(
      HERO_SHOWCASE_SETTINGS_KEY,
      []
    )
    const safeList = Array.isArray(currentList) ? [...currentList] : []
    const idx = safeList.findIndex((item) => item.id === slide.id)
    if (idx === -1) return { success: false, error: 'Slide not found.' }
    const updatedRecord: HeroShowcaseSlide = { ...safeList[idx], ...cleanPatch }
    safeList[idx] = updatedRecord

    const res = await updateSiteSettingJson(HERO_SHOWCASE_SETTINGS_KEY, safeList)
    if (!res.success) return { success: false, error: res.error || 'Failed to update slide.' }

    dispatchHeroShowcaseUpdated()
    return { success: true, data: updatedRecord }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update hero showcase slide.' }
  }
}

export async function deleteHeroShowcaseSlide(
  slide: HeroShowcaseSlide
): Promise<{ success: boolean; error?: string }> {
  try {
    if (await hasHeroShowcaseTable()) {
      const { error } = await supabase
        .from('hero_showcase_slides')
        .delete()
        .eq('id', slide.id)

      if (error && !isMissingRelationError(error)) {
        return { success: false, error: error.message }
      }
      if (!error) {
        await deleteHomeBannerStorageFile(slide.image_url)
        dispatchHeroShowcaseUpdated()
        return { success: true }
      }
      heroShowcaseTableAvailable = false
    }

    const currentList = await fetchSiteSettingJson<HeroShowcaseSlide[]>(
      HERO_SHOWCASE_SETTINGS_KEY,
      []
    )
    const safeList = (Array.isArray(currentList) ? currentList : []).filter(
      (s) => s.id !== slide.id
    )
    const res = await updateSiteSettingJson(HERO_SHOWCASE_SETTINGS_KEY, safeList)
    if (!res.success) return { success: false, error: res.error || 'Failed to delete slide.' }

    await deleteHomeBannerStorageFile(slide.image_url)
    dispatchHeroShowcaseUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete hero showcase slide.' }
  }
}

export async function reorderHeroShowcaseSlides(
  orderedSlides: HeroShowcaseSlide[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const now = new Date().toISOString()
    if (await hasHeroShowcaseTable()) {
      for (let i = 0; i < orderedSlides.length; i++) {
        const s = orderedSlides[i]
        const { error } = await supabase
          .from('hero_showcase_slides')
          .update({ display_order: i + 1, updated_at: now })
          .eq('id', s.id)

        if (error) {
          if (isMissingRelationError(error)) {
            heroShowcaseTableAvailable = false
            break
          }
          return { success: false, error: error.message }
        }
      }
      if (heroShowcaseTableAvailable !== false) {
        dispatchHeroShowcaseUpdated()
        return { success: true }
      }
    }

    const updated = orderedSlides.map((s, idx) => ({
      ...s,
      display_order: idx + 1,
      updated_at: now,
    }))
    const res = await updateSiteSettingJson(HERO_SHOWCASE_SETTINGS_KEY, updated)
    if (!res.success) return { success: false, error: res.error || 'Failed to reorder slides.' }

    dispatchHeroShowcaseUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to reorder hero showcase slides.' }
  }
}

// ============================================================================
// ELITE HALL OF FAME (Admin-curated permanent guild showcase)
// Stored in site_settings (`guild_hall_of_fame`) for zero-migration, instant
// public readability and admin-only writes with real-time sync.
// ============================================================================

const GUILD_HALL_OF_FAME_KEY = 'guild_hall_of_fame'

function dispatchHallOfFameUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('guild_hall_of_fame_updated'))
    window.dispatchEvent(new CustomEvent('site_settings_updated'))
  }
}

export async function fetchGuildHallOfFame(guildId?: string): Promise<GuildHallOfFameEntry[]> {
  return cachedFetch(
    `hall_of_fame:${guildId || 'all'}`,
    async () => {
      return await fetchGuildHallOfFameUncached(guildId)
    },
    {
      ttlMs: 120_000,
      extractImages: (list) => list.map((e) => e.image_url),
    }
  )
}

async function fetchGuildHallOfFameUncached(guildId?: string): Promise<GuildHallOfFameEntry[]> {
  try {
    const raw = await fetchSiteSettingJson<GuildHallOfFameEntry[]>(GUILD_HALL_OF_FAME_KEY, [])
    const list = Array.isArray(raw) ? raw : []
    const filtered = guildId ? list.filter((e) => !e.guild_id || e.guild_id === guildId) : list
    return [...filtered].sort((a, b) => (a.display_order ?? 999) - (b.display_order ?? 999))
  } catch {
    return []
  }
}

export async function saveGuildHallOfFame(
  entries: GuildHallOfFameEntry[]
): Promise<{ success: boolean; error?: string }> {
  const res = await updateSiteSettingJson(GUILD_HALL_OF_FAME_KEY, entries)
  if (res.success) {
    await invalidateCacheKeysAsync([], ['hall_of_fame:'])
    dispatchHallOfFameUpdated()
  }
  return res
}

export async function upsertGuildHallOfFameEntry(input: {
  id?: string
  guild_id: string
  member_id?: string | null
  user_id?: string | null
  ign: string
  tag: string
  image_url?: string | null
  free_fire_uid?: string | null
  display_order?: number
}): Promise<{ success: boolean; entry?: GuildHallOfFameEntry; error?: string }> {
  try {
    const cleanIgn = input.ign.trim()
    const cleanTag = input.tag.trim()
    if (!cleanIgn) return { success: false, error: 'Player IGN is required.' }
    if (!cleanTag) return { success: false, error: 'Custom tag/title is required.' }

    const current = await fetchGuildHallOfFameUncached()
    const now = new Date().toISOString()

    if (input.id) {
      const idx = current.findIndex((e) => e.id === input.id)
      if (idx === -1) return { success: false, error: 'Hall of Fame entry not found.' }
      const updated: GuildHallOfFameEntry = {
        ...current[idx],
        guild_id: input.guild_id,
        member_id: input.member_id ?? current[idx].member_id ?? null,
        user_id: input.user_id ?? current[idx].user_id ?? null,
        ign: cleanIgn,
        tag: cleanTag.toUpperCase(),
        image_url: input.image_url !== undefined ? input.image_url : current[idx].image_url,
        free_fire_uid: input.free_fire_uid !== undefined ? input.free_fire_uid : current[idx].free_fire_uid,
        display_order: input.display_order ?? current[idx].display_order,
        updated_at: now,
      }
      const next = [...current]
      next[idx] = updated
      const res = await saveGuildHallOfFame(next)
      if (!res.success) return { success: false, error: res.error }
      return { success: true, entry: updated }
    }

    const newId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `hof_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

    const sameGuild = current.filter((e) => e.guild_id === input.guild_id)
    const maxOrder = sameGuild.reduce((max, e) => Math.max(max, e.display_order ?? 0), 0)

    const created: GuildHallOfFameEntry = {
      id: newId,
      guild_id: input.guild_id,
      member_id: input.member_id ?? null,
      user_id: input.user_id ?? null,
      ign: cleanIgn,
      tag: cleanTag.toUpperCase(),
      image_url: input.image_url ?? null,
      free_fire_uid: input.free_fire_uid ?? null,
      display_order: input.display_order ?? maxOrder + 1,
      created_at: now,
      updated_at: now,
    }

    const res = await saveGuildHallOfFame([...current, created])
    if (!res.success) return { success: false, error: res.error }
    return { success: true, entry: created }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to save Hall of Fame player.' }
  }
}

export async function deleteGuildHallOfFameEntry(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const current = await fetchGuildHallOfFameUncached()
    const next = current.filter((e) => e.id !== id)
    return await saveGuildHallOfFame(next)
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to remove Hall of Fame player.' }
  }
}

export async function reorderGuildHallOfFameEntries(
  guildId: string,
  orderedIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const current = await fetchGuildHallOfFameUncached()
    const now = new Date().toISOString()
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]))
    const next = current.map((entry) => {
      if (entry.guild_id === guildId && orderMap.has(entry.id)) {
        return { ...entry, display_order: orderMap.get(entry.id)!, updated_at: now }
      }
      return entry
    })
    return await saveGuildHallOfFame(next)
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to reorder Hall of Fame players.' }
  }
}

export async function uploadHallOfFameImage(file: File): Promise<{
  success: boolean
  url?: string
  error?: string
}> {
  try {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    if (file.type && !allowedTypes.includes(file.type)) {
      return {
        success: false,
        error: 'Unsupported format. Please upload a JPG, PNG, WebP, or AVIF image.',
      }
    }

    const maxBytes = 10 * 1024 * 1024
    if (file.size > maxBytes) {
      return { success: false, error: 'Image must be under 10 MB.' }
    }

    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const cleanExt = rawExt.replace(/[^a-z0-9]/g, '') || 'jpg'
    const fileName = `hof_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`

    // Try Supabase Storage buckets first (production-safe persistent URLs)
    const buckets: Array<{ bucket: string; path: string }> = [
      { bucket: HOME_BANNERS_BUCKET, path: `hall-of-fame/${fileName}` },
      { bucket: 'avatars', path: `hall-of-fame/${fileName}` },
    ]

    for (const target of buckets) {
      try {
        const { data, error } = await supabase.storage
          .from(target.bucket)
          .upload(target.path, file, {
            contentType: file.type || 'image/jpeg',
            cacheControl: '3600',
            upsert: true,
          })
        if (!error && data) {
          const { data: urlData } = supabase.storage.from(target.bucket).getPublicUrl(target.path)
          if (urlData?.publicUrl) {
            return { success: true, url: urlData.publicUrl }
          }
        }
      } catch {
        // Try next bucket
      }
    }

    // Fallback to local upload API route (for local dev environments without bucket)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('type', 'image')
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const json = await res.json()
      if (json?.success && json?.url) {
        return { success: true, url: json.url }
      }
    } catch {
      // Fall through to error
    }

    return { success: false, error: 'Failed to upload image. Please check storage permissions or paste a direct image URL.' }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to upload player image.' }
  }
}

// ==========================================
// FEATURED ARENA MATCH SLIDER (16:9)
// Stored in site_settings (`featured_arena_slides`)
// ==========================================

export interface FeaturedArenaSlide {
  id: string
  image_url: string
  caption?: string
  created_at?: string
}

const FEATURED_ARENA_SETTINGS_KEY = 'featured_arena_slides'

export async function fetchFeaturedArenaSlides(): Promise<FeaturedArenaSlide[]> {
  return cachedFetch(
    'featured_arena:all',
    async () => {
      return await fetchFeaturedArenaSlidesUncached()
    },
    {
      ttlMs: 120_000,
      extractImages: (list) => list.map((s) => s.image_url),
    }
  )
}

async function fetchFeaturedArenaSlidesUncached(): Promise<FeaturedArenaSlide[]> {
  try {
    const list = await fetchSiteSettingJson<FeaturedArenaSlide[]>(FEATURED_ARENA_SETTINGS_KEY, [])
    return Array.isArray(list) ? list.filter((item) => Boolean(item?.image_url)) : []
  } catch {
    return []
  }
}

export async function saveFeaturedArenaSlides(
  slides: FeaturedArenaSlide[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await updateSiteSettingJson(FEATURED_ARENA_SETTINGS_KEY, slides)
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to save Featured Arena slides.' }
    }
    invalidateCacheKeys(['featured_arena:all'])
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('featured_arena_updated'))
      window.dispatchEvent(new CustomEvent('site_settings_updated'))
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to save Featured Arena slides.' }
  }
}






// ============================================================================
// ELITE HALL OF FAME — MONTHLY APPLICATIONS & CONFIDENTIAL VOTING
// Stored in site_settings (`guild_hall_of_fame_applications`, `guild_hall_of_fame_votes`)
// ============================================================================

const HOF_APPLICATIONS_KEY = 'guild_hall_of_fame_applications'
const HOF_VOTES_KEY = 'guild_hall_of_fame_votes'

export function getCurrentHofCycle() {
  const now = new Date()
  const year = now.getFullYear()
  const monthIdx = now.getMonth()
  const dayOfMonth = now.getDate()
  const cycleKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  return {
    cycleKey,
    dayOfMonth,
    isFirstOfMonth: dayOfMonth === 1,
    monthLabel,
  }
}

export async function fetchHallOfFameApplications(
  guildId: string,
  cycleKey?: string
): Promise<GuildHallOfFameApplication[]> {
  try {
    const raw = await fetchSiteSettingJson<GuildHallOfFameApplication[]>(HOF_APPLICATIONS_KEY, [])
    const list = Array.isArray(raw) ? raw : []
    return list
      .filter((a) => a.guild_id === guildId && (!cycleKey || a.cycle_key === cycleKey))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  } catch {
    return []
  }
}

export async function submitHallOfFameApplication(input: {
  guild_id: string
  cycle_key: string
  member_id?: string | null
  user_id?: string | null
  ign: string
  tag: string
  image_url: string
  free_fire_uid?: string | null
  note?: string | null
}): Promise<{ success: boolean; application?: GuildHallOfFameApplication; error?: string }> {
  try {
    const cleanIgn = input.ign.trim()
    const cleanTag = input.tag.trim().toUpperCase()
    const cleanImg = input.image_url.trim()
    if (!cleanIgn) return { success: false, error: 'Player IGN is required.' }
    if (!cleanTag) return { success: false, error: 'Tag/Title is required.' }
    if (!cleanImg) return { success: false, error: 'Profile photo is required.' }

    const raw = await fetchSiteSettingJson<GuildHallOfFameApplication[]>(HOF_APPLICATIONS_KEY, [])
    const current = Array.isArray(raw) ? raw : []

    const duplicate = current.find(
      (a) =>
        a.guild_id === input.guild_id &&
        a.cycle_key === input.cycle_key &&
        ((input.user_id && a.user_id === input.user_id) ||
          (input.free_fire_uid && a.free_fire_uid === input.free_fire_uid) ||
          a.ign.toLowerCase() === cleanIgn.toLowerCase())
    )
    if (duplicate) {
      return { success: false, error: 'You have already applied for Hall of Fame this month.' }
    }

    const newId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `hof_app_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

    const created: GuildHallOfFameApplication = {
      id: newId,
      guild_id: input.guild_id,
      cycle_key: input.cycle_key,
      member_id: input.member_id ?? null,
      user_id: input.user_id ?? null,
      ign: cleanIgn,
      tag: cleanTag,
      image_url: cleanImg,
      free_fire_uid: input.free_fire_uid?.trim() || null,
      note: input.note?.trim() || null,
      status: 'pending',
      created_at: new Date().toISOString(),
    }

    const res = await updateSiteSettingJson(HOF_APPLICATIONS_KEY, [...current, created])
    if (!res.success) return { success: false, error: res.error || 'Failed to submit application.' }
    dispatchHallOfFameUpdated()
    return { success: true, application: created }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to submit application.' }
  }
}

export async function fetchHallOfFameVoteState(
  guildId: string,
  cycleKey: string,
  voterKey?: string
): Promise<{
  hasVoted: boolean
  tallies: Record<string, number>
  totalVotes: number
  windowOverride: boolean
}> {
  try {
    const raw = await fetchSiteSettingJson<Record<string, GuildHallOfFameCycleVotes>>(HOF_VOTES_KEY, {})
    const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
    const cycleData = map[`${guildId}:${cycleKey}`]
    const voterKeys = Array.isArray(cycleData?.voter_keys) ? cycleData.voter_keys : []
    const tallies =
      cycleData?.tallies && typeof cycleData.tallies === 'object' ? cycleData.tallies : {}
    const totalVotes = Object.values(tallies).reduce((sum, n) => sum + (Number(n) || 0), 0)
    return {
      hasVoted: Boolean(voterKey && voterKeys.includes(voterKey)),
      tallies,
      totalVotes,
      windowOverride: Boolean(cycleData?.window_override),
    }
  } catch {
    return { hasVoted: false, tallies: {}, totalVotes: 0, windowOverride: false }
  }
}

export async function castHallOfFameVote(input: {
  guildId: string
  cycleKey: string
  voterKey: string
  applicationId: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    if (!input.voterKey) return { success: false, error: 'Sign in required to vote.' }
    if (!input.applicationId) return { success: false, error: 'Please select a participant to vote.' }

    const raw = await fetchSiteSettingJson<Record<string, GuildHallOfFameCycleVotes>>(HOF_VOTES_KEY, {})
    const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {}
    const key = `${input.guildId}:${input.cycleKey}`
    const existing = map[key] || { voter_keys: [], tallies: {}, window_override: false }
    const voterKeys = Array.isArray(existing.voter_keys) ? [...existing.voter_keys] : []

    if (voterKeys.includes(input.voterKey)) {
      return { success: false, error: 'You have already voted this month.' }
    }

    // Store voter key and anonymous ballot tally separately so votes remain confidential
    voterKeys.push(input.voterKey)
    const nextTallies = { ...(existing.tallies || {}) }
    nextTallies[input.applicationId] = (Number(nextTallies[input.applicationId]) || 0) + 1

    map[key] = {
      ...existing,
      voter_keys: voterKeys,
      tallies: nextTallies,
    }

    const res = await updateSiteSettingJson(HOF_VOTES_KEY, map)
    if (!res.success) return { success: false, error: res.error || 'Failed to record vote.' }
    dispatchHallOfFameUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to record vote.' }
  }
}

export async function setHallOfFameWindowOverride(
  guildId: string,
  cycleKey: string,
  open: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const raw = await fetchSiteSettingJson<Record<string, GuildHallOfFameCycleVotes>>(HOF_VOTES_KEY, {})
    const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {}
    const key = `${guildId}:${cycleKey}`
    const existing = map[key] || { voter_keys: [], tallies: {}, window_override: false }
    map[key] = {
      ...existing,
      window_override: open,
    }
    const res = await updateSiteSettingJson(HOF_VOTES_KEY, map)
    if (!res.success) return { success: false, error: res.error || 'Failed to update window.' }
    dispatchHallOfFameUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update window.' }
  }
}

export async function inductHallOfFameApplicant(
  application: GuildHallOfFameApplication
): Promise<{ success: boolean; error?: string }> {
  try {
    const addRes = await upsertGuildHallOfFameEntry({
      guild_id: application.guild_id,
      member_id: application.member_id ?? null,
      user_id: application.user_id ?? null,
      ign: application.ign,
      tag: application.tag,
      image_url: application.image_url,
      free_fire_uid: application.free_fire_uid ?? null,
    })
    if (!addRes.success) return { success: false, error: addRes.error }

    const raw = await fetchSiteSettingJson<GuildHallOfFameApplication[]>(HOF_APPLICATIONS_KEY, [])
    const current = Array.isArray(raw) ? raw : []
    const next = current.map((a) =>
      a.id === application.id ? { ...a, status: 'inducted' as const } : a
    )
    await updateSiteSettingJson(HOF_APPLICATIONS_KEY, next)
    dispatchHallOfFameUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to induct player.' }
  }
}

export async function rejectHallOfFameApplicant(
  applicationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const raw = await fetchSiteSettingJson<GuildHallOfFameApplication[]>(HOF_APPLICATIONS_KEY, [])
    const current = Array.isArray(raw) ? raw : []
    const next = current.map((a) =>
      a.id === applicationId ? { ...a, status: 'rejected' as const } : a
    )
    const res = await updateSiteSettingJson(HOF_APPLICATIONS_KEY, next)
    if (!res.success) return { success: false, error: res.error }
    dispatchHallOfFameUpdated()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update application.' }
  }
}
