'use client'

import { useState, useEffect } from 'react'
import { X, Search, Clock } from 'lucide-react'
import { Tournament, TournamentRegistration } from '../../lib/types'
import { fetchTournamentRegistrationsForAdmin } from '../../lib/supabase'
import { AntonBadge, CategoryMarker, StatusBanner } from '../ui/editorial'

interface ShowRegistrationModalProps {
  isOpen: boolean
  onClose: () => void
  tournament: Tournament | null
  userRegistration: TournamentRegistration | null
  avatarMap?: Map<string, string>
}

export function ShowRegistrationModal({
  isOpen,
  onClose,
  tournament,
  userRegistration,
}: ShowRegistrationModalProps) {
  const [activeTab, setActiveTab] = useState<'MY_TEAM' | 'ALL_TEAMS'>('MY_TEAM')
  const [allRegistrations, setAllRegistrations] = useState<TournamentRegistration[]>([])
  const [loadingAll, setLoadingAll] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (isOpen && tournament) {
      loadAllTeams(tournament.id)
    }
  }, [isOpen, tournament])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  async function loadAllTeams(tournamentId: string) {
    setLoadingAll(true)
    const regs = await fetchTournamentRegistrationsForAdmin(tournamentId)
    setAllRegistrations(regs)
    setLoadingAll(false)
  }

  if (!isOpen || !tournament) return null

  const isSquad =
    tournament.entry_type === 'SQUAD' ||
    tournament.game_mode?.toUpperCase().includes('SQUAD') ||
    (userRegistration?.teammate_names && userRegistration.teammate_names.length > 0)

  const filteredTeams = allRegistrations.filter((r) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    const teamNameMatch = r.team_name?.toLowerCase().includes(q)
    const captainMatch = r.captain_name?.toLowerCase().includes(q)
    const captainUidMatch = r.captain_free_fire_uid?.includes(q)
    const teammateNameMatch = r.teammate_names?.some((name) => name?.toLowerCase().includes(q))
    const teammateUidMatch = r.teammate_uids?.some((uid) => uid?.includes(q))
    return teamNameMatch || captainMatch || captainUidMatch || teammateNameMatch || teammateUidMatch
  })

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Squad registration details"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) onClose()
      }}
    >
      <div className="modal-panel relative my-auto flex max-h-[92vh] max-w-3xl flex-col p-6 sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="btn-icon absolute right-4 top-4 border border-rule bg-paper text-ink hover:border-ink"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="border-b-2 border-ink pb-5 pr-12">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <CategoryMarker accent="cobalt">
                Confirmed · {tournament.game_mode}
              </CategoryMarker>
              <h3 className="mt-2 truncate text-[26px] font-extrabold leading-[30px] text-ink">
                {tournament.title}
              </h3>
            </div>

            <div className="border border-ink bg-surface px-3.5 py-2 shrink-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Prize pool
              </span>
              <span className="text-base font-extrabold text-ink">
                {tournament.prize_pool || '₹10,000'}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('MY_TEAM')}
              className={`chip ${activeTab === 'MY_TEAM' ? 'chip-active' : ''}`}
            >
              Your squad
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ALL_TEAMS')}
              className={`chip ${activeTab === 'ALL_TEAMS' ? 'chip-active' : ''}`}
            >
              All squads ({allRegistrations.length})
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="mt-5 flex-1 overflow-y-auto pr-1 space-y-5">
          {activeTab === 'MY_TEAM' ? (
            <div className="space-y-5">
              {userRegistration ? (
                <>
                  <div
                    className={`flex flex-col justify-between gap-3 p-5 text-paper sm:flex-row sm:items-center ${
                      userRegistration.is_eliminated ? 'bg-brand-red' : 'bg-cobalt'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold uppercase tracking-wider text-paper/80">
                        Squad / Team name
                      </span>
                      <h4
                        className={`mt-1 truncate text-2xl font-extrabold uppercase text-paper ${
                          userRegistration.is_eliminated ? 'line-through' : ''
                        }`}
                      >
                        {userRegistration.team_name || userRegistration.captain_name || 'REGISTERED TEAM'}
                      </h4>
                    </div>
                    <span className="inline-flex shrink-0 items-center border border-paper px-3 py-1 text-xs font-bold uppercase tracking-wider text-paper">
                      {userRegistration.is_eliminated ? 'Eliminated · Rule Violation' : 'Slot confirmed'}
                    </span>
                  </div>

                  {/* Captain Info */}
                  <div className="border border-rule bg-paper p-5">
                    <CategoryMarker accent="black">Captain / Leader Intel</CategoryMarker>
                    <div className="mt-4 grid gap-4 sm:grid-cols-3">
                      <div className="border border-rule bg-surface p-3">
                        <span className="block text-xs font-bold uppercase text-muted">
                          Gamer name (IGN)
                        </span>
                        <span className="mt-1 block truncate text-base font-bold text-ink">
                          {userRegistration.captain_name}
                        </span>
                      </div>
                      <div className="border border-rule bg-surface p-3">
                        <span className="block text-xs font-bold uppercase text-muted">
                          Free Fire UID
                        </span>
                        <span className="mt-1 block truncate font-mono text-base font-bold text-ink">
                          {userRegistration.captain_free_fire_uid || 'N/A'}
                        </span>
                      </div>
                      <div className="border border-rule bg-surface p-3">
                        <span className="block text-xs font-bold uppercase text-muted">
                          WhatsApp / Phone
                        </span>
                        <span className="mt-1 block truncate text-base font-bold text-ink">
                          {userRegistration.phone_number || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Teammates */}
                  {isSquad && (
                    <div className="border border-rule bg-paper p-5">
                      <CategoryMarker accent="cobalt">Registered squad teammates</CategoryMarker>
                      <div className="mt-4 grid gap-4 sm:grid-cols-3">
                        {[0, 1, 2].map((idx) => {
                          const name = userRegistration.teammate_names?.[idx] || `Teammate ${idx + 2}`
                          const uid = userRegistration.teammate_uids?.[idx] || 'N/A'
                          return (
                            <div key={idx} className="border border-rule bg-surface p-3.5">
                              <span className="block text-xs font-bold uppercase text-muted">
                                Player {idx + 2}
                              </span>
                              <p className="mt-1 truncate text-base font-bold text-ink">
                                {name}
                              </p>
                              <p className="mt-2 border-t border-rule pt-2 font-mono text-xs font-bold text-cobalt">
                                UID: {uid}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <StatusBanner tone="info">
                    <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-ink">
                      <Clock size={14} /> Match day check-in protocol
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Room ID &amp; Password will be provided to the captain 15 minutes before the match start time. Ensure all players join with their verified Free Fire UIDs.
                    </p>
                  </StatusBanner>
                </>
              ) : (
                <div className="border border-rule p-10 text-center text-base text-muted">
                  You are not currently registered for this tournament.
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <span className="text-sm font-bold text-ink">
                  Total registered teams: {allRegistrations.length} / {tournament.max_slots}
                </span>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={14} />
                  <input
                    type="text"
                    placeholder="Search team, captain or UID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="field pl-9"
                  />
                </div>
              </div>

              {loadingAll ? (
                <div className="border border-rule p-10 text-center text-sm text-muted">
                  Loading registered tournament teams...
                </div>
              ) : filteredTeams.length === 0 ? (
                <div className="border border-rule p-10 text-center text-sm text-muted">
                  {searchQuery ? 'No registered teams match your search.' : 'No teams registered yet for this tournament.'}
                </div>
              ) : (
                <div className="max-h-[50vh] divide-y divide-rule overflow-y-auto border border-ink">
                  {filteredTeams
                    .slice()
                    .sort((a, b) => Number(Boolean(a.is_eliminated)) - Number(Boolean(b.is_eliminated)))
                    .map((reg, idx) => {
                      const isElim = Boolean(reg.is_eliminated)
                      const isMyTeam =
                        userRegistration &&
                        (userRegistration.id === reg.id ||
                          userRegistration.captain_free_fire_uid === reg.captain_free_fire_uid)

                      return (
                        <div
                          key={reg.id || idx}
                          className={`p-4 ${
                            isElim
                              ? 'border-l-4 border-l-brand-red bg-red-50/90'
                              : isMyTeam
                                ? 'border-l-4 border-l-cobalt bg-surface'
                                : 'bg-paper'
                          }`}
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {isElim ? (
                                <AntonBadge size="sm" variant="red">
                                  ELIM
                                </AntonBadge>
                              ) : (
                                <AntonBadge size="sm" variant={isMyTeam ? 'cobalt' : 'surface'}>
                                  #{idx + 1}
                                </AntonBadge>
                              )}
                              <h5
                                className={`truncate text-lg font-bold uppercase ${
                                  isElim ? 'text-brand-red line-through' : 'text-ink'
                                }`}
                              >
                                {reg.team_name || reg.captain_name || `Team ${idx + 1}`}
                              </h5>
                              {isMyTeam && <span className="badge-cobalt">Your team</span>}
                            </div>
                            {isElim ? (
                              <span className="bg-brand-red px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-paper">
                                Eliminated
                              </span>
                            ) : (
                              <span className="badge-ink">Confirmed</span>
                            )}
                          </div>

                        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 text-xs">
                          <div className="border border-rule bg-surface p-2.5">
                            <span className="block font-bold text-ink">Captain</span>
                            <span className="mt-0.5 block truncate font-semibold text-ink">{reg.captain_name}</span>
                            <span className="block font-mono text-muted">UID: {reg.captain_free_fire_uid || 'N/A'}</span>
                          </div>

                          {[0, 1, 2].map((pIdx) => {
                            const tmName = reg.teammate_names?.[pIdx] || 'Teammate'
                            const tmUid = reg.teammate_uids?.[pIdx] || 'N/A'
                            return (
                              <div key={pIdx} className="border border-rule bg-paper p-2.5">
                                <span className="block font-bold text-muted">Player {pIdx + 2}</span>
                                <span className="mt-0.5 block truncate font-semibold text-ink">{tmName}</span>
                                <span className="block font-mono text-muted">UID: {tmUid}</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-rule pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
