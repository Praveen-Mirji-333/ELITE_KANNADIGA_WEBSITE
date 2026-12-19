import {
  supabase,
  fetchSiteSettingJson,
  updateSiteSettingJson,
  fetchTournamentArchiveByTournamentId,
  fetchTournamentArchives,
} from './supabase'
import type { LeagueStanding } from './types'
import type {
  LegacyPlayoffMatchId,
  PlayoffAuditEntry,
  PlayoffBracketData,
  PlayoffMatchId,
  PlayoffMatchLifecycleStatus,
  PlayoffMatchState,
  PlayoffMatchStatus,
  PlayoffParticipant,
  TeamJourneyEntry,
  TeamPlayoffJourney,
  Top10PlayoffMatchId,
} from './playoff-types'

export const PLAYOFF_SETTING_KEY_PREFIX = 'league_playoffs_'

export const TOP10_MATCH_ORDER: Top10PlayoffMatchId[] = [
  'P1_PRELIM_1',
  'P2_PRELIM_2',
  'QF1_QUARTER_1',
  'QF2_QUARTER_2',
  'QF3_QUARTER_3',
  'QF4_QUARTER_4',
  'Q1_QUALIFIER_1',
  'E_ELIMINATOR',
  'Q2_QUALIFIER_2',
  'GF_GRAND_FINAL',
]

export const LEGACY_TOP6_MATCH_ORDER: LegacyPlayoffMatchId[] = [
  'M1_QUALIFIER_1',
  'M2_ELIMINATOR_1',
  'M3_ELIMINATOR_2',
  'M4_QUARTER_FINAL',
  'M5_SEMI_FINAL',
  'M6_GRAND_FINALE',
]

export function getPlayoffSettingKey(seasonId: string): string {
  return `${PLAYOFF_SETTING_KEY_PREFIX}${seasonId}`
}

export function isTop10Bracket(bracket: PlayoffBracketData | null | undefined): boolean {
  if (!bracket) return false
  if (bracket.format === 'top10') return true
  if (bracket.format === 'top6') return false
  return Boolean(bracket.matches && 'P1_PRELIM_1' in bracket.matches)
}

export function getNormalizedMatchStatus(status?: PlayoffMatchStatus | null): PlayoffMatchLifecycleStatus {
  switch (status) {
    case 'COMPLETED':
    case 'completed':
      return 'COMPLETED'
    case 'LIVE':
      return 'LIVE'
    case 'CANCELLED':
      return 'CANCELLED'
    case 'UPCOMING':
    case 'pending':
    default:
      return 'UPCOMING'
  }
}

export function getQualifiedTeams(bracket: PlayoffBracketData): PlayoffParticipant[] {
  if (isTop10Bracket(bracket)) {
    return Array.isArray(bracket.top10Teams) ? bracket.top10Teams : []
  }
  return Array.isArray(bracket.top6Teams) ? bracket.top6Teams : []
}

function makeAuditId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function appendAudit(bracket: PlayoffBracketData, entry: Omit<PlayoffAuditEntry, 'id' | 'timestamp'>): PlayoffAuditEntry {
  const fullEntry: PlayoffAuditEntry = {
    id: makeAuditId(),
    timestamp: new Date().toISOString(),
    ...entry,
  }
  if (!Array.isArray(bracket.auditLog)) {
    bracket.auditLog = []
  }
  bracket.auditLog = [fullEntry, ...bracket.auditLog].slice(0, 100)
  return fullEntry
}

function participantFromStanding(standing: LeagueStanding, seedRank: number): PlayoffParticipant {
  return {
    id: standing.teamId,
    name: standing.teamName,
    seedRank,
    sourceDescription: `League Rank #${seedRank} (${standing.points} pts)`,
    points: standing.points,
    played: standing.played,
    wins: standing.wins,
    losses: standing.losses,
    roundsLost: standing.roundsLost,
    scoreFor: standing.scoreFor,
    scoreAgainst: standing.scoreAgainst,
    diff: standing.diff,
  }
}

function makeTbdSlot(seedRank: number): PlayoffParticipant {
  return {
    id: `tbd-seed-${seedRank}`,
    name: `TBD Seed #${seedRank}`,
    seedRank,
    sourceDescription: `Seed #${seedRank} Slot`,
    isTBD: true,
    points: 0,
    played: 0,
    wins: 0,
    losses: 0,
    roundsLost: 0,
    scoreFor: 0,
    scoreAgainst: 0,
    diff: 0,
  }
}

function getCompletedParticipants(match?: PlayoffMatchState<PlayoffMatchId>): {
  winner: PlayoffParticipant | null
  loser: PlayoffParticipant | null
} {
  if (!match) return { winner: null, loser: null }
  if (getNormalizedMatchStatus(match.status) !== 'COMPLETED') return { winner: null, loser: null }
  if (!match.teamA || !match.teamB || match.teamA.isTBD || match.teamB.isTBD) {
    return { winner: null, loser: null }
  }
  if (!match.winnerId) return { winner: null, loser: null }

  if (match.winnerId === match.teamA.id) {
    return { winner: match.teamA, loser: match.teamB }
  }
  if (match.winnerId === match.teamB.id) {
    return { winner: match.teamB, loser: match.teamA }
  }
  return { winner: null, loser: null }
}

/**
 * Clears a match result if either competing team changed or became null/TBD.
 * Returns true if the match had a result that was invalidated.
 */
function reconcileDownstreamMatch(
  match: PlayoffMatchState<PlayoffMatchId>,
  nextTeamA: PlayoffParticipant | null,
  nextTeamB: PlayoffParticipant | null
): boolean {
  const prevAId = match.teamA?.id ?? null
  const prevBId = match.teamB?.id ?? null
  const nextAId = nextTeamA?.id ?? null
  const nextBId = nextTeamB?.id ?? null

  const participantsChanged = prevAId !== nextAId || prevBId !== nextBId
  match.teamA = nextTeamA
  match.teamB = nextTeamB

  const status = getNormalizedMatchStatus(match.status)
  const hadResult = status === 'COMPLETED' || Boolean(match.winnerId)

  const winnerStillValid =
    Boolean(match.winnerId) &&
    Boolean(nextTeamA && !nextTeamA.isTBD) &&
    Boolean(nextTeamB && !nextTeamB.isTBD) &&
    (match.winnerId === nextTeamA?.id || match.winnerId === nextTeamB?.id)

  if (hadResult && (participantsChanged || !winnerStillValid)) {
    match.winnerId = null
    match.loserId = null
    match.scoreA = null
    match.scoreB = null
    match.status = 'UPCOMING'
    match.completedAt = null
    match.updatedAt = new Date().toISOString()
    return true
  }

  // If participants disappeared while match was LIVE, return it to UPCOMING.
  if (status === 'LIVE' && (!nextTeamA || !nextTeamB)) {
    match.status = 'UPCOMING'
    match.updatedAt = new Date().toISOString()
  }

  // Ensure loserId always stays consistent with winnerId
  if (hadResult && winnerStillValid && nextTeamA && nextTeamB) {
    match.loserId = match.winnerId === nextTeamA.id ? nextTeamB.id : nextTeamA.id
  }

  return false
}

export function getDownstreamMatchIds(matchId: PlayoffMatchId): PlayoffMatchId[] {
  switch (matchId) {
    case 'P1_PRELIM_1':
      return ['QF2_QUARTER_2', 'Q1_QUALIFIER_1', 'Q2_QUALIFIER_2', 'GF_GRAND_FINAL']
    case 'P2_PRELIM_2':
      return ['QF1_QUARTER_1', 'Q1_QUALIFIER_1', 'Q2_QUALIFIER_2', 'GF_GRAND_FINAL']
    case 'QF1_QUARTER_1':
    case 'QF2_QUARTER_2':
      return ['Q1_QUALIFIER_1', 'Q2_QUALIFIER_2', 'GF_GRAND_FINAL']
    case 'QF3_QUARTER_3':
    case 'QF4_QUARTER_4':
      return ['E_ELIMINATOR', 'Q2_QUALIFIER_2', 'GF_GRAND_FINAL']
    case 'Q1_QUALIFIER_1':
      return ['Q2_QUALIFIER_2', 'GF_GRAND_FINAL']
    case 'E_ELIMINATOR':
      return ['Q2_QUALIFIER_2', 'GF_GRAND_FINAL']
    case 'Q2_QUALIFIER_2':
      return ['GF_GRAND_FINAL']
    case 'GF_GRAND_FINAL':
      return []
    // Legacy Top 6
    case 'M1_QUALIFIER_1':
      return ['M5_SEMI_FINAL', 'M6_GRAND_FINALE']
    case 'M2_ELIMINATOR_1':
    case 'M3_ELIMINATOR_2':
      return ['M4_QUARTER_FINAL', 'M5_SEMI_FINAL', 'M6_GRAND_FINALE']
    case 'M4_QUARTER_FINAL':
      return ['M5_SEMI_FINAL', 'M6_GRAND_FINALE']
    case 'M5_SEMI_FINAL':
      return ['M6_GRAND_FINALE']
    default:
      return []
  }
}

/**
 * Builds the initial Top 10 IPL-Style Playoff Bracket from league standings.
 * Preserves exact league rankings (#1 to #10) and statistics.
 */
export function initTop10PlayoffBracketFromStandings(
  standings: LeagueStanding[],
  seasonId: string,
  tournamentId: string,
  options?: { finalizedBy?: string; finalizedById?: string | null }
): PlayoffBracketData {
  // Respect existing points-table algorithm output: exclude eliminated teams, sort strictly by rank.
  const sorted = [...standings].filter((s) => !s.isEliminated && s.rank > 0).sort((a, b) => a.rank - b.rank)
  const top10 = sorted.slice(0, 10)

  const top10Participants: PlayoffParticipant[] = top10.map((s, idx) =>
    participantFromStanding(s, idx + 1)
  )

  while (top10Participants.length < 10) {
    top10Participants.push(makeTbdSlot(top10Participants.length + 1))
  }

  const now = new Date().toISOString()

  const matches: Record<Top10PlayoffMatchId, PlayoffMatchState<Top10PlayoffMatchId>> = {
    P1_PRELIM_1: {
      id: 'P1_PRELIM_1',
      matchCode: 'P1',
      matchNumber: 1,
      stageKey: 'PRELIMINARY',
      stageName: 'PRELIMINARY 1',
      shortLabel: 'Match P1',
      tagline: 'Knockout • Winner advances to QF2 • Loser eliminated',
      ruleExplanation: 'Seed #7 vs Seed #10: Knockout match. Winner plays Seed #2 in Quarter-Final 2.',
      teamAPlaceholder: 'Seed #7',
      teamBPlaceholder: 'Seed #10',
      teamA: top10Participants[6],
      teamB: top10Participants[9],
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    P2_PRELIM_2: {
      id: 'P2_PRELIM_2',
      matchCode: 'P2',
      matchNumber: 2,
      stageKey: 'PRELIMINARY',
      stageName: 'PRELIMINARY 2',
      shortLabel: 'Match P2',
      tagline: 'Knockout • Winner advances to QF1 • Loser eliminated',
      ruleExplanation: 'Seed #8 vs Seed #9: Knockout match. Winner plays Seed #1 in Quarter-Final 1.',
      teamAPlaceholder: 'Seed #8',
      teamBPlaceholder: 'Seed #9',
      teamA: top10Participants[7],
      teamB: top10Participants[8],
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    QF1_QUARTER_1: {
      id: 'QF1_QUARTER_1',
      matchCode: 'QF1',
      matchNumber: 3,
      stageKey: 'QUARTER_FINAL',
      stageName: 'QUARTER-FINAL 1',
      shortLabel: 'Match QF1',
      tagline: 'Winner advances to Qualifier 1 • Loser eliminated',
      ruleExplanation: 'Seed #1 vs Winner of P2: Winner advances to Qualifier 1, loser is eliminated.',
      teamAPlaceholder: 'Seed #1',
      teamBPlaceholder: 'Winner of P2',
      teamA: top10Participants[0],
      teamB: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    QF2_QUARTER_2: {
      id: 'QF2_QUARTER_2',
      matchCode: 'QF2',
      matchNumber: 4,
      stageKey: 'QUARTER_FINAL',
      stageName: 'QUARTER-FINAL 2',
      shortLabel: 'Match QF2',
      tagline: 'Winner advances to Qualifier 1 • Loser eliminated',
      ruleExplanation: 'Seed #2 vs Winner of P1: Winner advances to Qualifier 1, loser is eliminated.',
      teamAPlaceholder: 'Seed #2',
      teamBPlaceholder: 'Winner of P1',
      teamA: top10Participants[1],
      teamB: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    QF3_QUARTER_3: {
      id: 'QF3_QUARTER_3',
      matchCode: 'QF3',
      matchNumber: 5,
      stageKey: 'QUARTER_FINAL',
      stageName: 'QUARTER-FINAL 3',
      shortLabel: 'Match QF3',
      tagline: 'Winner advances to Eliminator • Loser eliminated',
      ruleExplanation: 'Seed #3 vs Seed #6: Winner advances to Eliminator, loser is eliminated.',
      teamAPlaceholder: 'Seed #3',
      teamBPlaceholder: 'Seed #6',
      teamA: top10Participants[2],
      teamB: top10Participants[5],
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    QF4_QUARTER_4: {
      id: 'QF4_QUARTER_4',
      matchCode: 'QF4',
      matchNumber: 6,
      stageKey: 'QUARTER_FINAL',
      stageName: 'QUARTER-FINAL 4',
      shortLabel: 'Match QF4',
      tagline: 'Winner advances to Eliminator • Loser eliminated',
      ruleExplanation: 'Seed #4 vs Seed #5: Winner advances to Eliminator, loser is eliminated.',
      teamAPlaceholder: 'Seed #4',
      teamBPlaceholder: 'Seed #5',
      teamA: top10Participants[3],
      teamB: top10Participants[4],
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    Q1_QUALIFIER_1: {
      id: 'Q1_QUALIFIER_1',
      matchCode: 'Q1',
      matchNumber: 7,
      stageKey: 'QUALIFIER_1',
      stageName: 'QUALIFIER 1',
      shortLabel: 'Match Q1',
      tagline: 'Winner to Grand Final • Loser gets 2nd chance in Q2',
      ruleExplanation:
        'Winner of QF1 vs Winner of QF2: Winner directly enters the Grand Final; loser drops to Qualifier 2.',
      teamAPlaceholder: 'Winner of QF1',
      teamBPlaceholder: 'Winner of QF2',
      teamA: null,
      teamB: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    E_ELIMINATOR: {
      id: 'E_ELIMINATOR',
      matchCode: 'E',
      matchNumber: 8,
      stageKey: 'ELIMINATOR',
      stageName: 'ELIMINATOR',
      shortLabel: 'Match E',
      tagline: 'Knockout • Winner advances to Q2 • Loser eliminated',
      ruleExplanation:
        'Winner of QF3 vs Winner of QF4: Winner faces the Loser of Q1 in Qualifier 2; loser is eliminated.',
      teamAPlaceholder: 'Winner of QF3',
      teamBPlaceholder: 'Winner of QF4',
      teamA: null,
      teamB: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    Q2_QUALIFIER_2: {
      id: 'Q2_QUALIFIER_2',
      matchCode: 'Q2',
      matchNumber: 9,
      stageKey: 'QUALIFIER_2',
      stageName: 'QUALIFIER 2',
      shortLabel: 'Match Q2',
      tagline: 'Winner to Grand Final • Loser finishes 3rd',
      ruleExplanation: 'Loser of Q1 vs Winner of Eliminator: Winner enters the Grand Final; loser is eliminated.',
      teamAPlaceholder: 'Loser of Q1',
      teamBPlaceholder: 'Winner of E',
      teamA: null,
      teamB: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
    GF_GRAND_FINAL: {
      id: 'GF_GRAND_FINAL',
      matchCode: 'GF',
      matchNumber: 10,
      stageKey: 'GRAND_FINAL',
      stageName: 'GRAND FINAL',
      shortLabel: 'Grand Final',
      tagline: 'Championship Decider • Winner crowned Tournament Champion',
      ruleExplanation: 'Winner of Q1 vs Winner of Q2: Winner becomes Champion; loser finishes Runner-up.',
      teamAPlaceholder: 'Winner of Q1',
      teamBPlaceholder: 'Winner of Q2',
      teamA: null,
      teamB: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
      status: 'UPCOMING',
      completedAt: null,
      scheduledTime: null,
      correctionCount: 0,
    },
  }

  const bracket: PlayoffBracketData = {
    format: 'top10',
    version: 1,
    seasonId,
    tournamentId,
    finalizedAt: now,
    updatedAt: now,
    finalizedBy: options?.finalizedBy,
    finalizedById: options?.finalizedById ?? null,
    // Keep top6Teams populated with seeds #1..#6 for legacy code that reads it safely
    top6Teams: top10Participants.slice(0, 6),
    top10Teams: top10Participants,
    matches: matches as unknown as Record<string, PlayoffMatchState<PlayoffMatchId>>,
    champion: null,
    runnerUp: null,
    thirdPlace: null,
    auditLog: [],
  }

  appendAudit(bracket, {
    action: 'FINALIZE',
    actorId: options?.finalizedById ?? null,
    actorName: options?.finalizedBy ?? 'Admin',
    summary: `Finalized Top 10 IPL-Style Playoffs (${top10.length} qualified teams seeded #1–#${top10.length}).`,
  })

  return bracket
}

/**
 * Default initializer now creates the Top 10 IPL-style bracket.
 */
export function initPlayoffBracketFromStandings(
  standings: LeagueStanding[],
  seasonId: string,
  tournamentId: string,
  options?: { finalizedBy?: string; finalizedById?: string | null }
): PlayoffBracketData {
  return initTop10PlayoffBracketFromStandings(standings, seasonId, tournamentId, options)
}

/**
 * Deterministically and idempotently recalculates all downstream matches
 * for a Top 10 IPL-style playoff bracket.
 */
export function recalculateTop10PlayoffGraph(
  current: PlayoffBracketData
): { bracket: PlayoffBracketData; cascadedMatches: string[] } {
  const data: PlayoffBracketData = JSON.parse(JSON.stringify(current))
  const m = data.matches
  const cascaded: string[] = []
  const seeds = data.top10Teams || []

  // Helper to attach source description without mutating seed stats
  const asSlot = (p: PlayoffParticipant | null, sourceDescription: string): PlayoffParticipant | null =>
    p ? { ...p, sourceDescription } : null

  // Stage 1: Preliminary Round
  const p1 = getCompletedParticipants(m.P1_PRELIM_1)
  const p2 = getCompletedParticipants(m.P2_PRELIM_2)

  // Stage 2: Quarter-Finals
  // QF1: Rank #1 vs Winner P2
  const qf1SeedA = seeds[0] || m.QF1_QUARTER_1.teamA
  if (reconcileDownstreamMatch(m.QF1_QUARTER_1, qf1SeedA ? { ...qf1SeedA } : null, asSlot(p2.winner, 'Winner of P2'))) {
    cascaded.push('QF1')
  }
  // QF2: Rank #2 vs Winner P1
  const qf2SeedA = seeds[1] || m.QF2_QUARTER_2.teamA
  if (reconcileDownstreamMatch(m.QF2_QUARTER_2, qf2SeedA ? { ...qf2SeedA } : null, asSlot(p1.winner, 'Winner of P1'))) {
    cascaded.push('QF2')
  }
  // QF3: Rank #3 vs Rank #6 (fixed from seeding)
  const qf3 = getCompletedParticipants(m.QF3_QUARTER_3)
  // QF4: Rank #4 vs Rank #5 (fixed from seeding)
  const qf4 = getCompletedParticipants(m.QF4_QUARTER_4)

  const qf1 = getCompletedParticipants(m.QF1_QUARTER_1)
  const qf2 = getCompletedParticipants(m.QF2_QUARTER_2)

  // Stage 3: Final Four
  // Q1: Winner QF1 vs Winner QF2
  if (
    reconcileDownstreamMatch(
      m.Q1_QUALIFIER_1,
      asSlot(qf1.winner, 'Winner of QF1'),
      asSlot(qf2.winner, 'Winner of QF2')
    )
  ) {
    cascaded.push('Q1')
  }
  // E: Winner QF3 vs Winner QF4
  if (
    reconcileDownstreamMatch(
      m.E_ELIMINATOR,
      asSlot(qf3.winner, 'Winner of QF3'),
      asSlot(qf4.winner, 'Winner of QF4')
    )
  ) {
    cascaded.push('E')
  }

  const q1 = getCompletedParticipants(m.Q1_QUALIFIER_1)
  const elim = getCompletedParticipants(m.E_ELIMINATOR)

  // Q2: Loser Q1 vs Winner E
  if (
    reconcileDownstreamMatch(
      m.Q2_QUALIFIER_2,
      asSlot(q1.loser, 'Loser of Q1 (2nd Chance)'),
      asSlot(elim.winner, 'Winner of Eliminator')
    )
  ) {
    cascaded.push('Q2')
  }

  const q2 = getCompletedParticipants(m.Q2_QUALIFIER_2)
  data.thirdPlace = q2.loser ? asSlot(q2.loser, 'Qualifier 2 (3rd Place)') : null

  // Stage 4: Grand Final
  // GF: Winner Q1 vs Winner Q2
  if (
    reconcileDownstreamMatch(
      m.GF_GRAND_FINAL,
      asSlot(q1.winner, 'Winner of Q1'),
      asSlot(q2.winner, 'Winner of Q2')
    )
  ) {
    cascaded.push('GF')
  }

  const gf = getCompletedParticipants(m.GF_GRAND_FINAL)
  data.champion = gf.winner ? asSlot(gf.winner, 'Grand Final Champion') : null
  data.runnerUp = gf.loser ? asSlot(gf.loser, 'Grand Final Runner-up') : null

  return { bracket: data, cascadedMatches: cascaded }
}

/**
 * Legacy Top 6 recalculation (preserved purely for backward compatibility).
 */
function recalculateLegacyTop6Graph(current: PlayoffBracketData): {
  bracket: PlayoffBracketData
  cascadedMatches: string[]
} {
  const data: PlayoffBracketData = JSON.parse(JSON.stringify(current))
  const m = data.matches
  const cascaded: string[] = []

  const m1 = getCompletedParticipants(m.M1_QUALIFIER_1)
  const m2 = getCompletedParticipants(m.M2_ELIMINATOR_1)
  const m3 = getCompletedParticipants(m.M3_ELIMINATOR_2)

  if (
    reconcileDownstreamMatch(
      m.M4_QUARTER_FINAL,
      m2.winner ? { ...m2.winner, sourceDescription: 'Eliminator 1 Winner' } : null,
      m3.winner ? { ...m3.winner, sourceDescription: 'Eliminator 2 Winner' } : null
    )
  ) {
    cascaded.push('M4')
  }

  const m4 = getCompletedParticipants(m.M4_QUARTER_FINAL)

  if (
    reconcileDownstreamMatch(
      m.M5_SEMI_FINAL,
      m1.loser ? { ...m1.loser, sourceDescription: 'Qualifier 1 Loser (2nd Chance)' } : null,
      m4.winner ? { ...m4.winner, sourceDescription: 'Quarter-Final Winner' } : null
    )
  ) {
    cascaded.push('M5')
  }

  const m5 = getCompletedParticipants(m.M5_SEMI_FINAL)
  data.thirdPlace = m5.loser || null

  if (
    reconcileDownstreamMatch(
      m.M6_GRAND_FINALE,
      m1.winner ? { ...m1.winner, sourceDescription: 'Qualifier 1 Winner' } : null,
      m5.winner ? { ...m5.winner, sourceDescription: 'Semi-Final Winner' } : null
    )
  ) {
    cascaded.push('M6')
  }

  const m6 = getCompletedParticipants(m.M6_GRAND_FINALE)
  data.champion = m6.winner || null
  data.runnerUp = m6.loser || null

  return { bracket: data, cascadedMatches: cascaded }
}

/**
 * Recalculates all dependent match participants based on results (Top 10 or legacy Top 6).
 */
export function recalculatePlayoffGraph(current: PlayoffBracketData): PlayoffBracketData {
  if (isTop10Bracket(current)) {
    return recalculateTop10PlayoffGraph(current).bracket
  }
  return recalculateLegacyTop6Graph(current).bracket
}

export interface UpdatePlayoffResultOptions {
  allowOverwrite?: boolean
  reason?: string
  actorId?: string | null
  actorName?: string | null
  scheduledTime?: string | null
}

/**
 * Record or manually correct a match result in the playoff bracket.
 * Enforces validation, prevents duplicate progression & accidental overwrites,
 * and logs an audit entry.
 */
export function updatePlayoffMatchResult(
  current: PlayoffBracketData,
  matchId: PlayoffMatchId,
  scoreA: number,
  scoreB: number,
  winnerId: string,
  options?: UpdatePlayoffResultOptions
): PlayoffBracketData {
  const copy: PlayoffBracketData = JSON.parse(JSON.stringify(current))
  const match = copy.matches[matchId]
  if (!match) {
    throw new Error(`Match ${matchId} was not found in this bracket.`)
  }

  const currentStatus = getNormalizedMatchStatus(match.status)
  if (currentStatus === 'CANCELLED') {
    throw new Error('Cancelled matches cannot accept results. Change the match status first.')
  }

  if (!match.teamA || !match.teamB || match.teamA.isTBD || match.teamB.isTBD) {
    throw new Error('Both teams must be determined before recording this match.')
  }

  if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB) || scoreA < 0 || scoreB < 0) {
    throw new Error('Scores must be non-negative numbers.')
  }

  if (winnerId !== match.teamA.id && winnerId !== match.teamB.id) {
    throw new Error('Winner must be one of the two competing teams.')
  }

  const cleanScoreA = Math.floor(scoreA)
  const cleanScoreB = Math.floor(scoreB)
  const loserId = winnerId === match.teamA.id ? match.teamB.id : match.teamA.id
  const winnerName = winnerId === match.teamA.id ? match.teamA.name : match.teamB.name

  const isAlreadyCompleted = currentStatus === 'COMPLETED'
  if (isAlreadyCompleted && !options?.allowOverwrite) {
    throw new Error(
      `${match.stageName} is already completed. Enable Manual Correction mode and provide a reason to overwrite.`
    )
  }

  if (isAlreadyCompleted && options?.allowOverwrite && (!options.reason || !options.reason.trim())) {
    throw new Error('A correction reason is required when modifying a completed match.')
  }

  const prevState = {
    status: currentStatus,
    scoreA: match.scoreA ?? null,
    scoreB: match.scoreB ?? null,
    winnerId: match.winnerId ?? null,
    scheduledTime: match.scheduledTime ?? null,
  }

  const now = new Date().toISOString()
  match.scoreA = cleanScoreA
  match.scoreB = cleanScoreB
  match.winnerId = winnerId
  match.loserId = loserId
  match.status = isTop10Bracket(copy) ? 'COMPLETED' : 'completed'
  match.completedAt = now
  match.updatedAt = now
  if (options?.scheduledTime !== undefined) {
    match.scheduledTime = options.scheduledTime
  }

  if (isAlreadyCompleted) {
    match.correctionCount = (match.correctionCount || 0) + 1
    match.lastCorrectionReason = options?.reason?.trim() || null
  }

  const recalc = isTop10Bracket(copy)
    ? recalculateTop10PlayoffGraph(copy)
    : recalculateLegacyTop6Graph(copy)

  const nextBracket = recalc.bracket
  nextBracket.updatedAt = now

  appendAudit(nextBracket, {
    action: isAlreadyCompleted ? 'MANUAL_CORRECTION' : 'RESULT_SUBMITTED',
    matchId,
    matchCode: match.matchCode || match.shortLabel,
    actorId: options?.actorId ?? null,
    actorName: options?.actorName ?? 'Admin',
    reason: options?.reason?.trim() || null,
    previousState: prevState,
    nextState: {
      status: 'COMPLETED',
      scoreA: cleanScoreA,
      scoreB: cleanScoreB,
      winnerId,
      scheduledTime: match.scheduledTime ?? null,
    },
    cascadedMatches: recalc.cascadedMatches,
    summary: isAlreadyCompleted
      ? `Corrected ${match.matchCode || match.stageName}: ${match.teamA.name} ${cleanScoreA}–${cleanScoreB} ${match.teamB.name} (Winner: ${winnerName}).${
          recalc.cascadedMatches.length ? ` Reset downstream: ${recalc.cascadedMatches.join(', ')}.` : ''
        }`
      : `Recorded ${match.matchCode || match.stageName}: ${match.teamA.name} ${cleanScoreA}–${cleanScoreB} ${match.teamB.name} (Winner: ${winnerName}).`,
  })

  return nextBracket
}

/**
 * Updates a match's lifecycle status (UPCOMING / LIVE / CANCELLED).
 * Use updatePlayoffMatchResult to mark a match COMPLETED with a verified winner.
 */
export function updatePlayoffMatchStatus(
  current: PlayoffBracketData,
  matchId: PlayoffMatchId,
  nextStatus: Exclude<PlayoffMatchLifecycleStatus, 'COMPLETED'>,
  options?: { actorId?: string | null; actorName?: string | null; reason?: string }
): PlayoffBracketData {
  const copy: PlayoffBracketData = JSON.parse(JSON.stringify(current))
  const match = copy.matches[matchId]
  if (!match) throw new Error(`Match ${matchId} not found.`)

  const prevStatus = getNormalizedMatchStatus(match.status)
  if (prevStatus === 'COMPLETED') {
    throw new Error('Completed matches must be reset before changing their status.')
  }

  if (nextStatus === 'LIVE' && (!match.teamA || !match.teamB || match.teamA.isTBD || match.teamB.isTBD)) {
    throw new Error('Both teams must be assigned before marking a match LIVE.')
  }

  const now = new Date().toISOString()
  match.status = nextStatus
  match.updatedAt = now
  copy.updatedAt = now

  appendAudit(copy, {
    action: 'STATUS_CHANGED',
    matchId,
    matchCode: match.matchCode || match.shortLabel,
    actorId: options?.actorId ?? null,
    actorName: options?.actorName ?? 'Admin',
    reason: options?.reason?.trim() || null,
    previousState: { status: prevStatus },
    nextState: { status: nextStatus },
    summary: `Changed ${match.matchCode || match.stageName} status: ${prevStatus} → ${nextStatus}.`,
  })

  return copy
}

/**
 * Updates a match's scheduled date and time.
 */
export function updatePlayoffMatchSchedule(
  current: PlayoffBracketData,
  matchId: PlayoffMatchId,
  scheduledTime: string | null,
  options?: { actorId?: string | null; actorName?: string | null }
): PlayoffBracketData {
  const copy: PlayoffBracketData = JSON.parse(JSON.stringify(current))
  const match = copy.matches[matchId]
  if (!match) throw new Error(`Match ${matchId} not found.`)

  const prevTime = match.scheduledTime ?? null
  const now = new Date().toISOString()
  match.scheduledTime = scheduledTime && scheduledTime.trim() ? scheduledTime.trim() : null
  match.updatedAt = now
  copy.updatedAt = now

  appendAudit(copy, {
    action: 'SCHEDULE_UPDATED',
    matchId,
    matchCode: match.matchCode || match.shortLabel,
    actorId: options?.actorId ?? null,
    actorName: options?.actorName ?? 'Admin',
    previousState: { scheduledTime: prevTime },
    nextState: { scheduledTime: match.scheduledTime },
    summary: `Updated schedule for ${match.matchCode || match.stageName} to ${match.scheduledTime || 'TBD'}.`,
  })

  return copy
}

/**
 * Reset match result and cascade clears downstream dependent matches.
 */
export function resetPlayoffMatchResult(
  current: PlayoffBracketData,
  matchId: PlayoffMatchId,
  options?: { reason?: string; actorId?: string | null; actorName?: string | null }
): PlayoffBracketData {
  const copy: PlayoffBracketData = JSON.parse(JSON.stringify(current))
  const match = copy.matches[matchId]
  if (!match) return current

  const prevState = {
    status: getNormalizedMatchStatus(match.status),
    scoreA: match.scoreA ?? null,
    scoreB: match.scoreB ?? null,
    winnerId: match.winnerId ?? null,
    scheduledTime: match.scheduledTime ?? null,
  }

  const now = new Date().toISOString()
  match.scoreA = null
  match.scoreB = null
  match.winnerId = null
  match.loserId = null
  match.status = isTop10Bracket(copy) ? 'UPCOMING' : 'pending'
  match.completedAt = null
  match.updatedAt = now

  const recalc = isTop10Bracket(copy)
    ? recalculateTop10PlayoffGraph(copy)
    : recalculateLegacyTop6Graph(copy)

  const nextBracket = recalc.bracket
  nextBracket.updatedAt = now

  appendAudit(nextBracket, {
    action: 'MATCH_RESET',
    matchId,
    matchCode: match.matchCode || match.shortLabel,
    actorId: options?.actorId ?? null,
    actorName: options?.actorName ?? 'Admin',
    reason: options?.reason?.trim() || null,
    previousState: prevState,
    nextState: { status: 'UPCOMING', scoreA: null, scoreB: null, winnerId: null },
    cascadedMatches: recalc.cascadedMatches,
    summary: `Reset ${match.matchCode || match.stageName}.${
      recalc.cascadedMatches.length ? ` Also cleared downstream: ${recalc.cascadedMatches.join(', ')}.` : ''
    }`,
  })

  return nextBracket
}

/**
 * Returns the ordered array of matches for a bracket.
 */
export function getPlayoffMatchesInOrder(bracket: PlayoffBracketData): PlayoffMatchState<PlayoffMatchId>[] {
  const order: PlayoffMatchId[] = isTop10Bracket(bracket) ? TOP10_MATCH_ORDER : LEGACY_TOP6_MATCH_ORDER
  return order.map((id) => bracket.matches[id]).filter(Boolean)
}

/**
 * Computes which team IDs have been eliminated in knockout matches (and in which match).
 * NOTE: Q1 loser is NOT eliminated unless they later lose Q2.
 */
export function getPlayoffEliminationMap(bracket: PlayoffBracketData): Map<string, string> {
  const eliminated = new Map<string, string>()

  if (isTop10Bracket(bracket)) {
    const knockoutMatches: Top10PlayoffMatchId[] = [
      'P1_PRELIM_1',
      'P2_PRELIM_2',
      'QF1_QUARTER_1',
      'QF2_QUARTER_2',
      'QF3_QUARTER_3',
      'QF4_QUARTER_4',
      'E_ELIMINATOR',
      'Q2_QUALIFIER_2',
    ]
    for (const id of knockoutMatches) {
      const match = bracket.matches[id]
      const { loser } = getCompletedParticipants(match)
      if (loser && !loser.isTBD) {
        eliminated.set(loser.id, match.stageName)
      }
    }
    return eliminated
  }

  // Legacy Top 6
  const legacyKnockout: LegacyPlayoffMatchId[] = [
    'M2_ELIMINATOR_1',
    'M3_ELIMINATOR_2',
    'M4_QUARTER_FINAL',
    'M5_SEMI_FINAL',
  ]
  for (const id of legacyKnockout) {
    const match = bracket.matches[id]
    const { loser } = getCompletedParticipants(match)
    if (loser && !loser.isTBD) {
      eliminated.set(loser.id, match.stageName)
    }
  }
  return eliminated
}

/**
 * Builds the complete playoff journey for every qualified team.
 */
export function getTeamPlayoffJourneys(
  bracket: PlayoffBracketData,
  disqualifiedIds?: Set<string>
): TeamPlayoffJourney[] {
  const teams = getQualifiedTeams(bracket)
  const orderedMatches = getPlayoffMatchesInOrder(bracket)
  const elimMap = getPlayoffEliminationMap(bracket)
  const champId = bracket.champion?.id || null
  const runnerId = bracket.runnerUp?.id || null

  return teams.map((team, idx) => {
    const seed = team.seedRank ?? idx + 1
    const entryStage: TeamPlayoffJourney['entryStage'] =
      isTop10Bracket(bracket)
        ? seed <= 2
          ? 'TOP_2_QF'
          : seed <= 6
            ? 'DIRECT_QF'
            : 'PRELIMINARY'
        : seed <= 2
          ? 'TOP_2_QF'
          : 'DIRECT_QF'

    const entries: TeamJourneyEntry[] = []

    for (const match of orderedMatches) {
      const isA = match.teamA?.id === team.id
      const isB = match.teamB?.id === team.id
      if (!isA && !isB) continue

      const opponent = isA ? match.teamB : match.teamA
      const status = getNormalizedMatchStatus(match.status)
      const isWin = status === 'COMPLETED' && match.winnerId === team.id
      const isLoss = status === 'COMPLETED' && match.winnerId !== null && match.winnerId !== team.id

      let outcome: TeamJourneyEntry['outcome'] = 'UPCOMING'
      if (status === 'CANCELLED') outcome = 'CANCELLED'
      else if (status === 'LIVE') outcome = 'LIVE'
      else if (isWin) {
        outcome = match.id === 'GF_GRAND_FINAL' || match.id === 'M6_GRAND_FINALE' ? 'CHAMPION' : 'WIN'
      } else if (isLoss) {
        if (match.id === 'GF_GRAND_FINAL' || match.id === 'M6_GRAND_FINALE') outcome = 'RUNNER_UP'
        else if (match.id === 'Q1_QUALIFIER_1' || match.id === 'M1_QUALIFIER_1') outcome = 'LOSS_SECOND_CHANCE'
        else outcome = 'LOSS_ELIMINATED'
      }

      const myScore = isA ? match.scoreA : match.scoreB
      const oppScore = isA ? match.scoreB : match.scoreA
      const scoreText =
        status === 'COMPLETED' && myScore !== null && myScore !== undefined && oppScore !== null && oppScore !== undefined
          ? `${myScore} – ${oppScore}`
          : '–'

      entries.push({
        matchId: match.id,
        matchCode: match.matchCode || match.shortLabel,
        stageName: match.stageName,
        opponentName: opponent?.name || (isA ? match.teamBPlaceholder : match.teamAPlaceholder) || 'TBD',
        opponentSeed: opponent?.seedRank,
        status,
        outcome,
        scoreText,
        scheduledTime: match.scheduledTime,
      })
    }

    let currentStatus: TeamPlayoffJourney['currentStatus'] = 'ACTIVE'
    if (disqualifiedIds?.has(team.id)) {
      currentStatus = 'DISQUALIFIED'
    } else if (champId && team.id === champId) {
      currentStatus = 'CHAMPION'
    } else if (runnerId && team.id === runnerId) {
      currentStatus = 'RUNNER_UP'
    } else if (elimMap.has(team.id)) {
      currentStatus = 'ELIMINATED'
    }

    return {
      team,
      entryStage,
      currentStatus,
      eliminatedIn: elimMap.get(team.id) || null,
      matches: entries,
    }
  })
}

/**
 * Supabase read & atomic write operations
 */
export async function fetchPlayoffData(
  seasonId: string,
  tournamentId?: string
): Promise<PlayoffBracketData | null> {
  if (!seasonId) return null
  const key = getPlayoffSettingKey(seasonId)
  const live = await fetchSiteSettingJson<PlayoffBracketData | null>(key, null)
  if (live) return live

  const archive = tournamentId
    ? await fetchTournamentArchiveByTournamentId(tournamentId)
    : (await fetchTournamentArchives()).find((a) => Boolean(a.playoff_snapshot?.[seasonId])) || null

  return (archive?.playoff_snapshot?.[seasonId] as PlayoffBracketData | undefined) || null
}

/**
 * Saves playoff data with transactional RPC (when migration is installed)
 * or optimistic version checking on site_settings as a safe fallback.
 */
export async function savePlayoffData(
  seasonId: string,
  data: PlayoffBracketData,
  options?: {
    expectedVersion?: number | null
    action?: string
    metadata?: Record<string, any>
  }
): Promise<{ success: boolean; error?: string; conflict?: boolean; data?: PlayoffBracketData }> {
  if (!seasonId) return { success: false, error: 'Missing season ID' }

  const key = getPlayoffSettingKey(seasonId)
  const expectedVersion =
    options?.expectedVersion !== undefined ? options.expectedVersion : data.version ?? null
  const nextVersion = typeof expectedVersion === 'number' ? expectedVersion + 1 : (data.version || 0) + 1
  const now = new Date().toISOString()

  const payload: PlayoffBracketData = {
    ...data,
    version: nextVersion,
    updatedAt: now,
  }

  // 1. Prefer transactional Postgres RPC with FOR UPDATE row locking if installed.
  try {
    const { data: rpcRes, error: rpcError } = await supabase.rpc('save_playoff_bracket_atomic', {
      p_season_id: seasonId,
      p_expected_version: expectedVersion,
      p_bracket: payload,
      p_action: options?.action || 'PLAYOFF_UPDATED',
      p_metadata: options?.metadata || {
        tournamentId: payload.tournamentId,
        format: payload.format || (isTop10Bracket(payload) ? 'top10' : 'top6'),
        version: nextVersion,
      },
    })

    if (!rpcError && rpcRes) {
      if (rpcRes.success === false) {
        return {
          success: false,
          conflict: Boolean(rpcRes.conflict),
          error: rpcRes.error || 'Could not save playoff bracket.',
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('site_settings_updated', { detail: { key } }))
      }
      return { success: true, data: payload }
    }

    // Only fall back when the RPC function doesn't exist yet in the DB.
    const isMissingRpc =
      rpcError?.code === 'PGRST202' ||
      rpcError?.code === '42883' ||
      /could not find the function/i.test(rpcError?.message || '') ||
      /does not exist/i.test(rpcError?.message || '')

    if (rpcError && !isMissingRpc) {
      return { success: false, error: rpcError.message }
    }
  } catch {
    // Fall through to site_settings optimistic check
  }

  // 2. Safe fallback: optimistic version check on site_settings
  if (expectedVersion !== null && expectedVersion > 0) {
    const currentRemote = await fetchSiteSettingJson<PlayoffBracketData | null>(key, null)
    const remoteVersion = currentRemote?.version ?? 0
    if (currentRemote && remoteVersion > expectedVersion) {
      return {
        success: false,
        conflict: true,
        error:
          'Another administrator updated the playoff bracket. Please refresh to load the latest state before submitting.',
      }
    }
  }

  const writeRes = await updateSiteSettingJson(key, payload)
  if (!writeRes.success) {
    return { success: false, error: writeRes.error }
  }

  // Best-effort audit log insert into existing public.audit_logs table
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const latestEntry = payload.auditLog?.[0]
    await supabase.from('audit_logs').insert([
      {
        actor_id: user?.id ?? null,
        action: options?.action || latestEntry?.action || 'PLAYOFF_UPDATED',
        entity_type: 'league_playoffs',
        entity_id: seasonId,
        metadata: {
          tournament_id: payload.tournamentId,
          format: payload.format || (isTop10Bracket(payload) ? 'top10' : 'top6'),
          version: nextVersion,
          summary: latestEntry?.summary,
          match_code: latestEntry?.matchCode,
          reason: latestEntry?.reason,
          ...(options?.metadata || {}),
        },
      },
    ])
  } catch {
    // Non-fatal if audit_logs insert is unavailable
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('site_settings_updated', { detail: { key } }))
  }

  return { success: true, data: payload }
}

export async function deletePlayoffData(
  seasonId: string
): Promise<{ success: boolean; error?: string }> {
  if (!seasonId) return { success: false, error: 'Missing season ID' }
  const key = getPlayoffSettingKey(seasonId)
  const res = await updateSiteSettingJson(key, null)
  if (res.success && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('site_settings_updated', { detail: { key } }))
  }
  return res
}
