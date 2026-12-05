'use client'

import { useState, useEffect } from 'react'
import { Loader2, X } from 'lucide-react'
import { Tournament, Profile } from '../../lib/types'
import { registerTournamentTeam, fetchTournamentRegistrationsForAdmin } from '../../lib/supabase'
import { CategoryMarker, StatusBanner } from '../ui/editorial'

interface TournamentRegisterModalProps {
  isOpen: boolean
  onClose: () => void
  tournament: Tournament | null
  onSuccess: () => void
  currentUserProfile?: Profile | null
}

export function TournamentRegisterModal({
  isOpen,
  onClose,
  tournament,
  onSuccess,
  currentUserProfile,
}: TournamentRegisterModalProps) {
  const [captainName, setCaptainName] = useState('')
  const [captainUid, setCaptainUid] = useState('')
  const [phone, setPhone] = useState('')
  const [teamName, setTeamName] = useState('')

  const [tm1Name, setTm1Name] = useState('')
  const [tm1Uid, setTm1Uid] = useState('')
  const [tm2Name, setTm2Name] = useState('')
  const [tm2Uid, setTm2Uid] = useState('')
  const [tm3Name, setTm3Name] = useState('')
  const [tm3Uid, setTm3Uid] = useState('')

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('')
      setSuccessMsg('')
      setLoading(false)

      if (currentUserProfile) {
        setCaptainName(currentUserProfile.ign || currentUserProfile.username || '')
        setCaptainUid(currentUserProfile.free_fire_uid || '')
      }
    }
  }, [isOpen, currentUserProfile])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  const isAdmin = currentUserProfile?.role === 'admin'
  const isClosed =
    tournament?.status !== 'registration_open' ||
    (tournament?.max_slots > 0 && (tournament?.slots_filled || 0) >= tournament?.max_slots) ||
    (tournament?.registration_end ? new Date(tournament.registration_end) < new Date() : false)

  if (!isOpen || !tournament) return null

  const isSquad =
    tournament.entry_type === 'SQUAD' ||
    tournament.game_mode?.toUpperCase().includes('SQUAD') ||
    tournament.game_mode?.toUpperCase().includes('CS') ||
    tournament.entry_type === 'GUILD'

  const handleResetForNewTeam = () => {
    setCaptainName('')
    setCaptainUid('')
    setPhone('')
    setTeamName('')
    setTm1Name('')
    setTm1Uid('')
    setTm2Name('')
    setTm2Uid('')
    setTm3Name('')
    setTm3Uid('')
    setErrorMsg('')
    setSuccessMsg('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (isClosed && !isAdmin) {
      setErrorMsg('Registrations for this tournament are currently closed.')
      return
    }

    const cleanCaptainName = captainName.trim()
    const cleanCaptainUid = captainUid.trim()
    const cleanPhone = phone.trim()
    const cleanTeamName = teamName.trim()

    if (!cleanCaptainName) {
      setErrorMsg('Captain Gamer Name (IGN) cannot be empty. Please fill in your name.')
      return
    }
    if (!cleanCaptainUid) {
      setErrorMsg('Captain Free Fire UID cannot be empty. Please enter your numeric UID.')
      return
    }
    if (!cleanPhone && !isAdmin) {
      setErrorMsg('Phone Number / WhatsApp cannot be empty. Please provide your contact number.')
      return
    }

    if (!/^\d+$/.test(cleanCaptainUid)) {
      setErrorMsg('Captain Free Fire UID must contain numbers only (digits 0-9).')
      return
    }

    const cleanTm1Name = tm1Name.trim()
    const cleanTm1Uid = tm1Uid.trim()
    const cleanTm2Name = tm2Name.trim()
    const cleanTm2Uid = tm2Uid.trim()
    const cleanTm3Name = tm3Name.trim()
    const cleanTm3Uid = tm3Uid.trim()

    if (isSquad) {
      if (!cleanTeamName) {
        setErrorMsg('Team / Squad Name cannot be empty. Every field must be filled.')
        return
      }
      if (!cleanTm1Name || !cleanTm1Uid) {
        setErrorMsg('Teammate 1 Name and Free Fire UID are required. No field can be left empty.')
        return
      }
      if (!cleanTm2Name || !cleanTm2Uid) {
        setErrorMsg('Teammate 2 Name and Free Fire UID are required. No field can be left empty.')
        return
      }
      if (!cleanTm3Name || !cleanTm3Uid) {
        setErrorMsg('Teammate 3 Name and Free Fire UID are required. No field can be left empty.')
        return
      }

      if (!/^\d+$/.test(cleanTm1Uid)) {
        setErrorMsg('Teammate 1 Free Fire UID must contain numbers only (digits 0-9).')
        return
      }
      if (!/^\d+$/.test(cleanTm2Uid)) {
        setErrorMsg('Teammate 2 Free Fire UID must contain numbers only (digits 0-9).')
        return
      }
      if (!/^\d+$/.test(cleanTm3Uid)) {
        setErrorMsg('Teammate 3 Free Fire UID must contain numbers only (digits 0-9).')
        return
      }
    }

    const teamUids = [cleanCaptainUid]
    if (isSquad) {
      teamUids.push(cleanTm1Uid, cleanTm2Uid, cleanTm3Uid)
    }

    const seenUids = new Set<string>()
    for (const uid of teamUids) {
      if (seenUids.has(uid)) {
        setErrorMsg(`Duplicate Free Fire UID (${uid}) detected inside your team! Each player must have a unique numeric UID.`)
        return
      }
      seenUids.add(uid)
    }

    setLoading(true)

    if (!isAdmin) {
      try {
        const existingRegs = await fetchTournamentRegistrationsForAdmin(tournament.id)
        for (const reg of existingRegs) {
          const teamLabel = reg.team_name || reg.captain_name || 'an existing team'
          const existingUidsInReg = [
            reg.captain_free_fire_uid?.trim(),
            ...(Array.isArray(reg.teammate_uids) ? reg.teammate_uids.map((t: any) => String(t).trim()) : []),
          ].filter(Boolean) as string[]

          for (const uid of teamUids) {
            if (existingUidsInReg.includes(uid)) {
              setErrorMsg(
                `Player with Free Fire UID "${uid}" is already registered in team "${teamLabel}" for this tournament! A player cannot register in a second team.`
              )
              setLoading(false)
              return
            }
          }
        }
      } catch {
        // Continue to backend validation
      }
    }

    const teammateNames = isSquad ? [cleanTm1Name, cleanTm2Name, cleanTm3Name] : []
    const teammateUids = isSquad ? [cleanTm1Uid, cleanTm2Uid, cleanTm3Uid] : []

    const res = await registerTournamentTeam({
      tournamentId: tournament.id,
      captainName: cleanCaptainName,
      captainUid: cleanCaptainUid,
      phone: cleanPhone || '+91 9000000000',
      teamName: isSquad ? cleanTeamName : cleanCaptainName,
      teammateNames,
      teammateUids,
      isAdmin,
    })

    setLoading(false)

    if (res.success) {
      setSuccessMsg(res.message || 'Successfully registered for the tournament!')
      setTimeout(() => {
        onSuccess()
        onClose()
      }, 1500)
    } else {
      setErrorMsg(res.error || 'Registration failed. Please check your details.')
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Tournament registration"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) onClose()
      }}
    >
      <div className="modal-panel relative my-auto max-w-xl p-6 sm:p-8 no-scrollbar">
        <button
          type="button"
          onClick={onClose}
          className="btn-icon absolute right-4 top-4 border border-rule bg-paper text-ink hover:border-ink"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="border-b border-ink pb-5 pr-12">
          <CategoryMarker accent="red">
            {tournament.entry_type} tournament registration
          </CategoryMarker>
          <h3 className="mt-2.5 truncate text-[26px] font-extrabold leading-[30px] text-ink">
            {tournament.title}
          </h3>
          <p className="mt-1.5 text-sm text-muted">
            Prize: <strong className="text-ink">{tournament.prize_pool}</strong> · Map:{' '}
            <strong className="text-ink">{tournament.map}</strong> · Slots:{' '}
            <strong className="text-ink">
              {tournament.slots_filled || 0}/{tournament.max_slots}
            </strong>
          </p>
        </div>

        <div className="mt-5 space-y-4">
          {isClosed && !isAdmin && (
            <StatusBanner tone="error">
              Registrations for this tournament are currently closed or full.
            </StatusBanner>
          )}

          {isClosed && isAdmin && (
            <StatusBanner tone="info">
              <strong>Admin override active:</strong> Tournament registrations are closed (
              {tournament.status.toUpperCase()}), but you can register any team as Admin.
            </StatusBanner>
          )}

          {errorMsg && <StatusBanner tone="error">{errorMsg}</StatusBanner>}
          {successMsg && <StatusBanner tone="success">{successMsg}</StatusBanner>}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Captain Section */}
          <div className="border border-rule-box bg-surface p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <CategoryMarker accent="black">Captain / Leader Intel *</CategoryMarker>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleResetForNewTeam}
                  className="text-sm font-bold text-cobalt hover:underline"
                >
                  Clear / enter other team
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[15px] font-semibold text-ink">
                  Captain gamer name (IGN) *
                </label>
                <input
                  type="text"
                  required
                  value={captainName}
                  onChange={(e) => setCaptainName(e.target.value)}
                  placeholder="e.g. PlayerName"
                  className="field"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[15px] font-semibold text-ink">
                  Free Fire UID (numbers only) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={captainUid}
                  onChange={(e) => setCaptainUid(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 1928374650"
                  className="field font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[15px] font-semibold text-ink">
                Phone number / WhatsApp *
              </label>
              <input
                type="text"
                required={!isAdmin}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 9876543210"
                className="field"
              />
            </div>

            {isSquad && (
              <div>
                <label className="mb-1.5 block text-[15px] font-semibold text-ink">
                  Team / Squad name *
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. RED WARRIORS"
                  className="field"
                />
              </div>
            )}
          </div>

          {/* Squad Teammates */}
          {isSquad && (
            <div className="border border-rule-box bg-surface p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CategoryMarker accent="cobalt">Squad teammates (all mandatory)</CategoryMarker>
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Numeric UIDs only
                </span>
              </div>
              <p className="text-sm leading-snug text-muted">
                Every squad member must have a valid name and unique numeric Free Fire UID.
              </p>

              {[
                { label: 'Player 2 *', name: tm1Name, setName: setTm1Name, uid: tm1Uid, setUid: setTm1Uid, idx: 1 },
                { label: 'Player 3 *', name: tm2Name, setName: setTm2Name, uid: tm2Uid, setUid: setTm2Uid, idx: 2 },
                { label: 'Player 4 *', name: tm3Name, setName: setTm3Name, uid: tm3Uid, setUid: setTm3Uid, idx: 3 },
              ].map((player) => (
                <div key={player.idx} className="space-y-1.5">
                  <label className="block text-[15px] font-semibold text-ink">
                    {player.label}
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder={`Teammate ${player.idx} Name *`}
                      value={player.name}
                      onChange={(e) => player.setName(e.target.value)}
                      className="field"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      required
                      placeholder={`Teammate ${player.idx} UID *`}
                      value={player.uid}
                      onChange={(e) => player.setUid(e.target.value.replace(/\D/g, ''))}
                      className="field font-mono"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (isClosed && !isAdmin)}
            className="btn-primary w-full"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Validating UIDs &amp; registering...</span>
              </>
            ) : isClosed && !isAdmin ? (
              'Registrations closed'
            ) : isClosed && isAdmin ? (
              'Confirm team registration (Admin override)'
            ) : (
              'Confirm tournament registration'
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
