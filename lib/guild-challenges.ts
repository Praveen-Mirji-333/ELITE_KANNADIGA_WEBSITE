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

/**
 * Strict design.md palette mapping:
 * Tier 1: brand-red (#ED1C24)
 * Tiers 2-3: cobalt (#2B59FF)
 * Tiers 4-6: black (#000000)
 * Tiers 7-8: ink / muted neutral (#F8F8F8 / #4E4E4E)
 * Zero rainbow gradients or rounded pills.
 */
const GUILD_TIER_THEMES: Record<number, GuildTierTheme> = {
  1: {
    tier: 1,
    rowClass: 'border-l-4 border-l-brand-red bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-brand-red bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center bg-brand-red font-display text-xs tracking-wider text-paper',
    avatarRingClass: 'border-brand-red',
    badgeClass: 'border-brand-red bg-brand-red text-paper',
    ladderTileClass: 'border-brand-red bg-brand-red text-paper',
    ladderLabelClass: 'text-paper',
  },
  2: {
    tier: 2,
    rowClass: 'border-l-4 border-l-cobalt bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-cobalt bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center bg-cobalt font-display text-xs tracking-wider text-paper',
    avatarRingClass: 'border-cobalt',
    badgeClass: 'border-cobalt bg-cobalt text-paper',
    ladderTileClass: 'border-cobalt bg-cobalt text-paper',
    ladderLabelClass: 'text-paper',
  },
  3: {
    tier: 3,
    rowClass: 'border-l-4 border-l-cobalt bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-cobalt bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center border border-cobalt bg-paper font-display text-xs tracking-wider text-cobalt',
    avatarRingClass: 'border-cobalt',
    badgeClass: 'border-cobalt bg-paper text-cobalt',
    ladderTileClass: 'border-cobalt bg-paper text-ink',
    ladderLabelClass: 'text-cobalt',
  },
  4: {
    tier: 4,
    rowClass: 'border-l-4 border-l-ink bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-ink bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center bg-ink font-display text-xs tracking-wider text-paper',
    avatarRingClass: 'border-ink',
    badgeClass: 'border-ink bg-ink text-paper',
    ladderTileClass: 'border-ink bg-ink text-paper',
    ladderLabelClass: 'text-paper',
  },
  5: {
    tier: 5,
    rowClass: 'border-l-4 border-l-ink bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-ink bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center border border-ink bg-surface font-display text-xs tracking-wider text-ink',
    avatarRingClass: 'border-ink',
    badgeClass: 'border-ink bg-paper text-ink',
    ladderTileClass: 'border-ink bg-surface text-ink',
    ladderLabelClass: 'text-ink',
  },
  6: {
    tier: 6,
    rowClass: 'border-l-4 border-l-muted bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-muted bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center border border-ink bg-paper font-display text-xs tracking-wider text-ink',
    avatarRingClass: 'border-ink',
    badgeClass: 'border-rule bg-surface text-ink',
    ladderTileClass: 'border-rule bg-paper text-ink',
    ladderLabelClass: 'text-muted',
  },
  7: {
    tier: 7,
    rowClass: 'border-l-4 border-l-rule-footer-col bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-rule-footer-col bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center border border-rule bg-surface font-display text-xs tracking-wider text-ink',
    avatarRingClass: 'border-rule',
    badgeClass: 'border-rule bg-surface text-ink',
    ladderTileClass: 'border-rule bg-surface text-ink',
    ladderLabelClass: 'text-muted',
  },
  8: {
    tier: 8,
    rowClass: 'border-l-4 border-l-rule bg-paper hover:bg-surface',
    adminCardClass: 'border-rule border-l-4 border-l-rule bg-paper hover:border-ink',
    rankPillClass:
      'grid h-7 w-7 shrink-0 place-items-center border border-rule bg-paper font-display text-xs tracking-wider text-muted',
    avatarRingClass: 'border-rule',
    badgeClass: 'border-rule bg-paper text-muted',
    ladderTileClass: 'border-rule bg-paper text-ink',
    ladderLabelClass: 'text-muted',
  },
}

const DEFAULT_GUILD_TIER_THEME: GuildTierTheme = {
  tier: null,
  rowClass: 'border-l-4 border-l-transparent bg-paper hover:bg-surface',
  adminCardClass: 'border-rule border-l-4 border-l-transparent bg-paper hover:border-ink',
  rankPillClass:
    'grid h-7 w-7 shrink-0 place-items-center border border-rule bg-paper font-display text-xs tracking-wider text-muted',
  avatarRingClass: 'border-rule',
  badgeClass: 'border-rule bg-surface text-muted',
  ladderTileClass: 'border-rule bg-paper text-ink',
  ladderLabelClass: 'text-muted',
}

export function getGuildTierTheme(roleRank: number, assignedPosition?: number): GuildTierTheme {
  if (roleRank >= 1 && roleRank <= 7) {
    return GUILD_TIER_THEMES[roleRank] || DEFAULT_GUILD_TIER_THEME
  }
  if (typeof assignedPosition === 'number' && assignedPosition >= 1 && assignedPosition <= 8) {
    return GUILD_TIER_THEMES[8]
  }
  return DEFAULT_GUILD_TIER_THEME
}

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
