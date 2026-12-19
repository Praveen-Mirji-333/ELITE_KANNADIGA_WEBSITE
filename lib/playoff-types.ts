export type LegacyPlayoffMatchId =
  | 'M1_QUALIFIER_1'
  | 'M2_ELIMINATOR_1'
  | 'M3_ELIMINATOR_2'
  | 'M4_QUARTER_FINAL'
  | 'M5_SEMI_FINAL'
  | 'M6_GRAND_FINALE'

export type Top10PlayoffMatchId =
  | 'P1_PRELIM_1'
  | 'P2_PRELIM_2'
  | 'QF1_QUARTER_1'
  | 'QF2_QUARTER_2'
  | 'QF3_QUARTER_3'
  | 'QF4_QUARTER_4'
  | 'Q1_QUALIFIER_1'
  | 'E_ELIMINATOR'
  | 'Q2_QUALIFIER_2'
  | 'GF_GRAND_FINAL'

export type PlayoffMatchId = LegacyPlayoffMatchId | Top10PlayoffMatchId

export type PlayoffFormat = 'top6' | 'top10'

export type PlayoffMatchLifecycleStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'CANCELLED'

/** Includes legacy lowercase statuses so archived Top 6 brackets remain readable. */
export type PlayoffMatchStatus = PlayoffMatchLifecycleStatus | 'pending' | 'completed'

export type Top10StageKey =
  | 'PRELIMINARY'
  | 'QUARTER_FINAL'
  | 'QUALIFIER_1'
  | 'ELIMINATOR'
  | 'QUALIFIER_2'
  | 'GRAND_FINAL'

export interface PlayoffParticipant {
  id: string
  name: string
  seedRank?: number
  sourceDescription: string
  isTBD?: boolean
  logoUrl?: string | null
  // League statistics snapshot preserved from points table at finalization
  points?: number
  played?: number
  wins?: number
  losses?: number
  roundsLost?: number
  scoreFor?: number
  scoreAgainst?: number
  diff?: number
}

export interface PlayoffAuditEntry {
  id: string
  timestamp: string
  action:
    | 'FINALIZE'
    | 'RESULT_SUBMITTED'
    | 'MANUAL_CORRECTION'
    | 'MATCH_RESET'
    | 'STATUS_CHANGED'
    | 'SCHEDULE_UPDATED'
  matchId?: PlayoffMatchId
  matchCode?: string
  actorId?: string | null
  actorName?: string | null
  reason?: string | null
  summary: string
  previousState?: {
    status?: string
    scoreA?: number | null
    scoreB?: number | null
    winnerId?: string | null
    scheduledTime?: string | null
  } | null
  nextState?: {
    status?: string
    scoreA?: number | null
    scoreB?: number | null
    winnerId?: string | null
    scheduledTime?: string | null
  } | null
  cascadedMatches?: string[]
}

export interface PlayoffMatchState<TId extends string = PlayoffMatchId> {
  id: TId
  matchCode?: string
  matchNumber: number
  stageKey?: Top10StageKey
  stageName: string
  shortLabel: string
  tagline: string
  ruleExplanation: string
  teamAPlaceholder?: string
  teamBPlaceholder?: string
  teamA: PlayoffParticipant | null
  teamB: PlayoffParticipant | null
  scoreA?: number | null
  scoreB?: number | null
  winnerId?: string | null
  loserId?: string | null
  status: PlayoffMatchStatus
  completedAt?: string | null
  scheduledTime?: string | null
  updatedAt?: string | null
  correctionCount?: number
  lastCorrectionReason?: string | null
}

export interface PlayoffBracketData {
  format?: PlayoffFormat
  version?: number
  seasonId: string
  tournamentId: string
  finalizedAt: string
  finalizedBy?: string
  finalizedById?: string | null
  /** Legacy Top 6 list (kept for backward compatibility with archived Top 6 seasons). */
  top6Teams: PlayoffParticipant[]
  /** Top 10 qualified teams seeded #1..#10 from league standings. */
  top10Teams?: PlayoffParticipant[]
  matches: Record<string, PlayoffMatchState<PlayoffMatchId>>
  champion?: PlayoffParticipant | null
  runnerUp?: PlayoffParticipant | null
  thirdPlace?: PlayoffParticipant | null
  auditLog?: PlayoffAuditEntry[]
  updatedAt?: string
}

export interface TeamJourneyEntry {
  matchId: PlayoffMatchId
  matchCode: string
  stageName: string
  opponentName: string
  opponentSeed?: number
  status: PlayoffMatchLifecycleStatus
  outcome: 'WIN' | 'LOSS_ELIMINATED' | 'LOSS_SECOND_CHANCE' | 'RUNNER_UP' | 'CHAMPION' | 'UPCOMING' | 'LIVE' | 'CANCELLED'
  scoreText: string
  scheduledTime?: string | null
}

export interface TeamPlayoffJourney {
  team: PlayoffParticipant
  entryStage: 'TOP_2_QF' | 'DIRECT_QF' | 'PRELIMINARY'
  currentStatus: 'CHAMPION' | 'RUNNER_UP' | 'ACTIVE' | 'ELIMINATED' | 'DISQUALIFIED'
  eliminatedIn?: string | null
  matches: TeamJourneyEntry[]
}
