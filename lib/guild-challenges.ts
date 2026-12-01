import type { GuildChallenge, GuildMember } from './types'

export const MIN_CHALLENGE_GLORY = 1000

export const GUILD_RANK_TIERS = [
  { rank: 1, label: 'Leader', fullRole: '👑 Leader' },
  { rank: 2, label: 'Co-Leader', fullRole: '🎖️ Co-Leader' },
  { rank: 3, label: 'Commander', fullRole: '⭐⭐⭐ Commander' },
  { rank: 4, label: 'Senior Officer', fullRole: '⭐⭐ Senior Officer' },
  { rank: 5, label: 'Officer', fullRole: '⭐ Officer' },
  { rank: 6, label: 'Junior Officer', fullRole: '🔰 Junior Officer' },
  { rank: 7, label: 'Elder', fullRole: '🛡️ Elder' },
  { rank: 8, label: 'Member', fullRole: '👤 Member' },
] as const

/**
 * Returns numeric hierarchy tier 1 (highest: Leader) to 8 (lowest: Member).
 * Checks specific substrings before general ones (e.g. Co-Leader before Leader,
 * Senior/Junior Officer before Officer).
 */
export function getGuildRoleRank(role?: string | null): number {
  const r = (role || '').toLowerCase().trim()
  if (!r) return 8
  if (r.includes('co-leader') || r.includes('co leader')) return 2
  if (r.includes('leader')) return 1
  if (r.includes('commander')) return 3
  if (r.includes('senior officer')) return 4
  if (r.includes('junior officer')) return 6
  if (r.includes('officer')) return 5
  if (r.includes('elder')) return 7
  return 8
}

export function getRankLabelByTier(tier: number): string {
  return GUILD_RANK_TIERS.find((t) => t.rank === tier)?.label || 'Member'
}

export function getGuildRoleLabel(role?: string | null): string {
  return getRankLabelByTier(getGuildRoleRank(role))
}

export interface GuildTierTheme {
  tier: number | null
  rowClass: string
  adminCardClass: string
  rankPillClass: string
  avatarRingClass: string
  badgeClass: string
  ladderTileClass: string
  ladderLabelClass: string
}

const GUILD_TIER_THEMES: Record<number, GuildTierTheme> = {
  1: {
    tier: 1,
    rowClass:
      'border-l-4 border-l-[#eb3845] bg-gradient-to-r from-[#eb3845]/[0.15] via-[#ff5762]/[0.06] to-transparent hover:from-[#eb3845]/[0.20]',
    adminCardClass:
      'border-[#eb3845]/35 border-l-4 border-l-[#eb3845] bg-gradient-to-r from-[#eb3845]/[0.14] via-[#ff5762]/[0.05] to-surface-2 hover:border-[#eb3845]/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-[#ff5762] to-[#c81e2b] text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(235,56,69,0.28)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-[#eb3845]/75',
    badgeClass: 'border-[#eb3845]/35 bg-[#eb3845]/[0.12] text-[#b91c1c]',
    ladderTileClass: 'border-[#eb3845]/40 bg-gradient-to-b from-[#eb3845]/[0.13] to-surface-2',
    ladderLabelClass: 'text-[#d92635]',
  },
  2: {
    tier: 2,
    rowClass:
      'border-l-4 border-l-amber-500 bg-gradient-to-r from-amber-500/[0.14] via-yellow-400/[0.06] to-transparent hover:from-amber-500/[0.20]',
    adminCardClass:
      'border-amber-500/35 border-l-4 border-l-amber-500 bg-gradient-to-r from-amber-500/[0.13] via-yellow-400/[0.05] to-surface-2 hover:border-amber-500/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-amber-400 to-amber-600 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(245,158,11,0.28)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-amber-500/70',
    badgeClass: 'border-amber-500/40 bg-amber-500/[0.14] text-amber-900',
    ladderTileClass: 'border-amber-500/40 bg-gradient-to-b from-amber-500/[0.13] to-surface-2',
    ladderLabelClass: 'text-amber-700',
  },
  3: {
    tier: 3,
    rowClass:
      'border-l-4 border-l-violet-600 bg-gradient-to-r from-violet-500/[0.13] via-purple-400/[0.05] to-transparent hover:from-violet-500/[0.18]',
    adminCardClass:
      'border-violet-500/35 border-l-4 border-l-violet-600 bg-gradient-to-r from-violet-500/[0.12] via-purple-400/[0.04] to-surface-2 hover:border-violet-500/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-violet-500 to-purple-700 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(124,58,237,0.26)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-violet-500/65',
    badgeClass: 'border-violet-500/35 bg-violet-500/[0.12] text-violet-900',
    ladderTileClass: 'border-violet-500/35 bg-gradient-to-b from-violet-500/[0.12] to-surface-2',
    ladderLabelClass: 'text-violet-700',
  },
  4: {
    tier: 4,
    rowClass:
      'border-l-4 border-l-blue-600 bg-gradient-to-r from-blue-600/[0.12] via-sky-500/[0.05] to-transparent hover:from-blue-600/[0.17]',
    adminCardClass:
      'border-blue-500/35 border-l-4 border-l-blue-600 bg-gradient-to-r from-blue-600/[0.11] via-sky-500/[0.04] to-surface-2 hover:border-blue-500/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-blue-500 to-blue-700 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(37,99,235,0.24)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-blue-500/60',
    badgeClass: 'border-blue-500/35 bg-blue-500/[0.12] text-blue-900',
    ladderTileClass: 'border-blue-500/35 bg-gradient-to-b from-blue-500/[0.11] to-surface-2',
    ladderLabelClass: 'text-blue-700',
  },
  5: {
    tier: 5,
    rowClass:
      'border-l-4 border-l-emerald-600 bg-gradient-to-r from-emerald-600/[0.12] via-teal-500/[0.05] to-transparent hover:from-emerald-600/[0.17]',
    adminCardClass:
      'border-emerald-500/35 border-l-4 border-l-emerald-600 bg-gradient-to-r from-emerald-600/[0.11] via-teal-500/[0.04] to-surface-2 hover:border-emerald-500/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-emerald-500 to-teal-700 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(5,150,105,0.22)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-emerald-500/60',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/[0.12] text-emerald-900',
    ladderTileClass: 'border-emerald-500/35 bg-gradient-to-b from-emerald-500/[0.11] to-surface-2',
    ladderLabelClass: 'text-emerald-700',
  },
  6: {
    tier: 6,
    rowClass:
      'border-l-4 border-l-cyan-600 bg-gradient-to-r from-cyan-600/[0.11] via-sky-400/[0.05] to-transparent hover:from-cyan-600/[0.16]',
    adminCardClass:
      'border-cyan-500/35 border-l-4 border-l-cyan-600 bg-gradient-to-r from-cyan-600/[0.10] via-sky-400/[0.04] to-surface-2 hover:border-cyan-500/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-cyan-500 to-cyan-700 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(8,145,178,0.22)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-cyan-500/55',
    badgeClass: 'border-cyan-500/35 bg-cyan-500/[0.12] text-cyan-900',
    ladderTileClass: 'border-cyan-500/35 bg-gradient-to-b from-cyan-500/[0.11] to-surface-2',
    ladderLabelClass: 'text-cyan-700',
  },
  7: {
    tier: 7,
    rowClass:
      'border-l-4 border-l-orange-600 bg-gradient-to-r from-orange-600/[0.11] via-amber-700/[0.05] to-transparent hover:from-orange-600/[0.16]',
    adminCardClass:
      'border-orange-500/35 border-l-4 border-l-orange-600 bg-gradient-to-r from-orange-600/[0.10] via-amber-700/[0.04] to-surface-2 hover:border-orange-500/55',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-orange-500 to-amber-700 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_6px_rgba(234,88,12,0.2)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-orange-500/55',
    badgeClass: 'border-orange-500/35 bg-orange-500/[0.12] text-orange-900',
    ladderTileClass: 'border-orange-500/35 bg-gradient-to-b from-orange-500/[0.10] to-surface-2',
    ladderLabelClass: 'text-orange-700',
  },
  8: {
    tier: 8,
    rowClass:
      'border-l-4 border-l-zinc-600 bg-gradient-to-r from-zinc-700/[0.09] via-zinc-500/[0.04] to-transparent hover:from-zinc-700/[0.14]',
    adminCardClass:
      'border-zinc-400/45 border-l-4 border-l-zinc-600 bg-gradient-to-r from-zinc-700/[0.08] via-zinc-500/[0.03] to-surface-2 hover:border-zinc-500/60',
    rankPillClass:
      'grid h-[18px] w-5 shrink-0 place-items-center rounded bg-gradient-to-br from-zinc-600 to-zinc-800 text-[9px] font-extrabold tabular-nums text-white shadow-[0_2px_5px_rgba(24,24,27,0.18)] sm:h-6 sm:w-7 sm:rounded-md sm:text-[11px]',
    avatarRingClass: 'border-white ring-2 ring-zinc-400/70',
    badgeClass: 'border-zinc-500/30 bg-zinc-500/[0.12] text-zinc-800',
    ladderTileClass: 'border-zinc-400/45 bg-gradient-to-b from-zinc-500/[0.10] to-surface-2',
    ladderLabelClass: 'text-zinc-700',
  },
}

const DEFAULT_GUILD_TIER_THEME: GuildTierTheme = {
  tier: null,
  rowClass: 'border-l-4 border-l-transparent hover:bg-surface-2',
  adminCardClass: 'border-line-subtle border-l-4 border-l-transparent bg-surface-2 hover:border-line',
  rankPillClass: 'w-5 shrink-0 text-center text-[10px] font-bold tabular-nums text-ink-subtle sm:w-7 sm:text-xs',
  avatarRingClass: 'border-line',
  badgeClass: 'border-black/10 bg-black/[0.04] text-ink-muted',
  ladderTileClass: 'border-line bg-surface-2',
  ladderLabelClass: 'text-ink-subtle',
}

/**
 * Resolves consistent color grading for the 8 guild rank tiers and Top-8 roster slots,
 * keeping rows #9+ neutral so leadership posts and Top-8 members stand out clearly.
 */
export function getGuildTierTheme(roleRank: number, assignedPosition?: number): GuildTierTheme {
  if (roleRank >= 1 && roleRank <= 7) {
    return GUILD_TIER_THEMES[roleRank] || DEFAULT_GUILD_TIER_THEME
  }
  if (typeof assignedPosition === 'number' && assignedPosition >= 1 && assignedPosition <= 8) {
    return GUILD_TIER_THEMES[8]
  }
  return DEFAULT_GUILD_TIER_THEME
}

/**
 * Returns the single highest-glory Member (tier 8) eligible to challenge Elder.
 * Tie-breakers: higher kills, then better (lower) roster ranking number.
 */
export function getHighestGloryMember(members: GuildMember[]): GuildMember | null {
  const onlyMembers = (members || []).filter((m) => getGuildRoleRank(m.guild_role) === 8)
  if (onlyMembers.length === 0) return null

  const sorted = [...onlyMembers].sort((a, b) => {
    const gloryDiff = (b.glory_contributed ?? 0) - (a.glory_contributed ?? 0)
    if (gloryDiff !== 0) return gloryDiff
    const killsDiff = (b.kills ?? 0) - (a.kills ?? 0)
    if (killsDiff !== 0) return killsDiff
    return (a.ranking ?? 9999) - (b.ranking ?? 9999)
  })

  return sorted[0] || null
}

export function canMemberChallengeTarget(params: {
  challenger: GuildMember
  target: GuildMember
  allMembers: GuildMember[]
  existingChallenges?: GuildChallenge[]
}): { allowed: boolean; reason?: string } {
  const { challenger, target, allMembers, existingChallenges = [] } = params

  if (!challenger || !target) {
    return { allowed: false, reason: 'Invalid guild member details.' }
  }

  if (
    challenger.id === target.id ||
    (challenger.user_id && target.user_id && challenger.user_id === target.user_id)
  ) {
    return { allowed: false, reason: 'You cannot challenge yourself.' }
  }

  const challengerGlory = challenger.glory_contributed ?? 0
  if (challengerGlory < MIN_CHALLENGE_GLORY) {
    return {
      allowed: false,
      reason: `Minimum ${MIN_CHALLENGE_GLORY.toLocaleString()} Glory Points required to challenge (you have ${challengerGlory.toLocaleString()} GP).`,
    }
  }

  const challengerTier = getGuildRoleRank(challenger.guild_role)
  const targetTier = getGuildRoleRank(target.guild_role)

  if (challengerTier === 1) {
    return { allowed: false, reason: 'Leader is already at the highest guild rank.' }
  }

  if (targetTier !== challengerTier - 1) {
    const expectedLabel = getRankLabelByTier(challengerTier - 1)
    if (challengerTier === 2) {
      return {
        allowed: false,
        reason: 'A Co-Leader can only challenge the Leader.',
      }
    }
    return {
      allowed: false,
      reason: `${getRankLabelByTier(challengerTier)} can only challenge 1 rank above (${expectedLabel}).`,
    }
  }

  // Member (tier 8) -> Elder (tier 7): strictly the highest-glory Member only
  if (challengerTier === 8 && targetTier === 7) {
    const topMember = getHighestGloryMember(allMembers)
    if (!topMember || topMember.id !== challenger.id) {
      const topName = topMember?.player_name || topMember?.profiles?.ign || 'the top-glory Member'
      const topGlory = (topMember?.glory_contributed ?? 0).toLocaleString()
      return {
        allowed: false,
        reason: `Only the highest-glory Member (${topName} · ${topGlory} GP) can challenge an Elder.`,
      }
    }
  }

  const hasActive = existingChallenges.some(
    (c) =>
      (c.status === 'pending' || c.status === 'accepted') &&
      c.challenger_member_id === challenger.id &&
      c.defender_member_id === target.id
  )
  if (hasActive) {
    return {
      allowed: false,
      reason: 'You already have an active challenge against this player.',
    }
  }

  return { allowed: true }
}

export function getMemberChallengeSummary(params: {
  member: GuildMember
  allMembers: GuildMember[]
  existingChallenges?: GuildChallenge[]
}) {
  const { member, allMembers } = params
  const myTier = getGuildRoleRank(member.guild_role)
  const myRoleLabel = getRankLabelByTier(myTier)
  const myGlory = member.glory_contributed ?? 0
  const hasEnoughGlory = myGlory >= MIN_CHALLENGE_GLORY
  const targetTier = myTier > 1 ? myTier - 1 : null
  const targetRoleLabel = targetTier ? getRankLabelByTier(targetTier) : null
  const highestGloryMember = getHighestGloryMember(allMembers)
  const isHighestGloryMember =
    myTier === 8 && !!highestGloryMember && highestGloryMember.id === member.id

  const eligibleTargets = targetTier
    ? allMembers.filter((m) => getGuildRoleRank(m.guild_role) === targetTier)
    : []

  let canIssueChallenge = hasEnoughGlory && targetTier !== null
  let blockReason = ''

  if (myTier === 1) {
    canIssueChallenge = false
    blockReason = 'You hold the top Leader rank — only a Co-Leader with 1,000+ GP can challenge you.'
  } else if (!hasEnoughGlory) {
    canIssueChallenge = false
    blockReason = `Complete ${(MIN_CHALLENGE_GLORY - myGlory).toLocaleString()} more GP to reach ${MIN_CHALLENGE_GLORY.toLocaleString()} GP and unlock challenges.`
  } else if (myTier === 8 && !isHighestGloryMember) {
    canIssueChallenge = false
    const topName =
      highestGloryMember?.player_name || highestGloryMember?.profiles?.ign || 'another Member'
    const topGp = (highestGloryMember?.glory_contributed ?? 0).toLocaleString()
    blockReason = `Only the highest-glory Member (${topName} · ${topGp} GP) can challenge an Elder.`
  }

  return {
    myTier,
    myRoleLabel,
    myGlory,
    hasEnoughGlory,
    targetTier,
    targetRoleLabel,
    highestGloryMember,
    isHighestGloryMember,
    eligibleTargets,
    canIssueChallenge,
    blockReason,
  }
}

