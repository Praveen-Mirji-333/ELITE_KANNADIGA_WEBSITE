'use client'

import { useEffect, useState } from 'react'
import { Edit2, User, X } from 'lucide-react'
import type { TournamentRegistration } from '../../lib/types'
import { updateTournamentRegistration } from '../../lib/supabase'

interface EditRegistrationModalProps {
  registration: TournamentRegistration | null
  tournamentIdFallback?: string
  onClose: () => void
  onSaved: (
    updated: TournamentRegistration,
    oldHints: { oldTeamName: string; oldCaptainUid: string }
  ) => void | Promise<void>
  notify: (message: string, type?: 'success' | 'error') => void
}

export function EditRegistrationModal({
  registration,
  tournamentIdFallback,
  onClose,
  onSaved,
  notify,
}: EditRegistrationModalProps) {
  const [teamName, setTeamName] = useState('')
  const [captainName, setCaptainName] = useState('')
  const [captainUid, setCaptainUid] = useState('')
  const [phone, setPhone] = useState('')
  const [p2Name, setP2Name] = useState('')
  const [p2Uid, setP2Uid] = useState('')
  const [p3Name, setP3Name] = useState('')
  const [p3Uid, setP3Uid] = useState('')
  const [p4Name, setP4Name] = useState('')
  const [p4Uid, setP4Uid] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!registration) return
    setTeamName(registration.team_name || registration.captain_name || '')
    setCaptainName(registration.captain_name || '')
    setCaptainUid(registration.captain_free_fire_uid || '')
    setPhone(registration.phone_number || '')
    setP2Name(registration.teammate_names?.[0] || '')
    setP2Uid(registration.teammate_uids?.[0] || '')
    setP3Name(registration.teammate_names?.[1] || '')
    setP3Uid(registration.teammate_uids?.[1] || '')
    setP4Name(registration.teammate_names?.[2] || '')
    setP4Uid(registration.teammate_uids?.[2] || '')
  }, [registration])

  if (!registration) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!teamName.trim() && !captainName.trim()) {
      notify('Team Name or Captain Name is required.', 'error')
      return
    }

    const targetTourneyId = registration.tournament_id || tournamentIdFallback || ''
    if (!targetTourneyId) {
      notify('Missing tournament ID for this registration.', 'error')
      return
    }

    const oldHints = {
      oldTeamName: (registration.team_name || registration.captain_name || '').trim().toLowerCase(),
      oldCaptainUid: (registration.captain_free_fire_uid || '').trim().toLowerCase(),
    }

    setSaving(true)
    const res = await updateTournamentRegistration({
      registrationId: registration.id,
      tournamentId: targetTourneyId,
      team_name: teamName,
      captain_name: captainName,
      captain_free_fire_uid: captainUid,
      phone_number: phone,
      teammate_names: [p2Name, p3Name, p4Name],
      teammate_uids: [p2Uid, p3Uid, p4Uid],
    })
    setSaving(false)

    if (!res.success || !res.data) {
      notify(res.error || 'Failed to update registered team', 'error')
      return
    }

    notify(
      `Updated "${res.data.team_name || res.data.captain_name}" across registrations, points table & playoffs!`
    )
    await onSaved(res.data, oldHints)
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Edit registered team and players"
    >
      <div className="modal-panel relative max-h-[92vh] max-w-xl space-y-4 overflow-y-auto p-5 text-ink sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="btn-ghost btn-icon absolute right-4 top-4"
          aria-label="Close edit modal"
        >
          <X size={18} />
        </button>

        <div className="border-b border-ink pb-3 pr-10">
          <h3 className="flex items-center gap-2 font-sans text-lg font-bold uppercase text-brand-red">
            <Edit2 size={18} /> Edit registered team &amp; players
          </h3>
          <p className="mt-1 text-xs text-muted">
            Changes sync automatically across registrations, points table, Top 6 playoffs &amp; tournament results.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-red">
                Team / squad name *
              </label>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. KARNATAKA KINGS"
                className="field text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
                Phone / WhatsApp number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="field text-xs"
              />
            </div>
          </div>

          <div className="space-y-2 border border-ink border-l-4 border-l-brand-red bg-surface p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-brand-red">
              <User size={13} /> Player 1 (Captain / Leader) *
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Leader IGN *"
                value={captainName}
                onChange={(e) => setCaptainName(e.target.value)}
                className="field !min-h-9 !px-2.5 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Leader Free Fire UID *"
                value={captainUid}
                onChange={(e) => setCaptainUid(e.target.value)}
                className="field !min-h-9 !px-2.5 font-mono text-xs text-cobalt"
              />
            </div>
          </div>

          {[
            { label: 'Player 2 (Teammate 1)', name: p2Name, setName: setP2Name, uid: p2Uid, setUid: setP2Uid, idx: 2 },
            { label: 'Player 3 (Teammate 2)', name: p3Name, setName: setP3Name, uid: p3Uid, setUid: setP3Uid, idx: 3 },
            { label: 'Player 4 (Teammate 3)', name: p4Name, setName: setP4Name, uid: p4Uid, setUid: setP4Uid, idx: 4 },
          ].map((slot) => (
            <div key={slot.idx} className="space-y-2 border border-rule bg-surface p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{slot.label}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder={`Player ${slot.idx} Name`}
                  value={slot.name}
                  onChange={(e) => slot.setName(e.target.value)}
                  className="field !min-h-9 !px-2.5 text-xs"
                />
                <input
                  type="text"
                  placeholder={`Player ${slot.idx} FF UID`}
                  value={slot.uid}
                  onChange={(e) => slot.setUid(e.target.value)}
                  className="field !min-h-9 !px-2.5 font-mono text-xs text-cobalt"
                />
              </div>
            </div>
          ))}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 sm:flex-initial">
              {saving ? 'Saving & syncing...' : 'Save & sync everywhere'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
