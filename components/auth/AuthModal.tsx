'use client'

import { useState, useEffect } from 'react'
import { Gamepad, Loader2, Lock, Mail, User, X } from 'lucide-react'
import {
  registerWithEmailPasswordUid,
  loginWithEmailAndPassword,
} from '../../lib/supabase'
import { CategoryMarker, StatusBanner } from '../ui/editorial'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (role: 'admin' | 'user') => void
  forceLock?: boolean
}

export function AuthModal({ isOpen, onClose, onSuccess, forceLock = false }: AuthModalProps) {
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register')

  const [playerName, setPlayerName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [freeFireUid, setFreeFireUid] = useState('')

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('')
      setSuccessMsg('')
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || forceLock) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, forceLock, onClose])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setLoading(true)

    try {
      if (authMode === 'register') {
        if (!playerName.trim()) {
          setErrorMsg('Please enter your Player Name / In-Game Name (IGN).')
          setLoading(false)
          return
        }

        const res = await registerWithEmailPasswordUid({
          email,
          password,
          freeFireUid,
          name: playerName.trim(),
        })
        if (!res.success || !res.profile) {
          throw new Error(res.error || 'Registration failed.')
        }

        setSuccessMsg(
          res.loggedInExisting
            ? `Welcome back, ${res.profile.ign || playerName.trim() || 'Player'}! Logged you in directly.`
            : `Registered! Welcome ${res.profile.ign || playerName.trim()}. Logging you in...`
        )
        setTimeout(() => {
          onSuccess(res.role === 'admin' ? 'admin' : 'user')
          if (!forceLock) onClose()
        }, 450)
      } else {
        const res = await loginWithEmailAndPassword(email, password)
        if (!res.success || !res.profile) {
          throw new Error(res.error || 'Login failed.')
        }

        const role = res.role === 'admin' ? 'admin' : 'user'
        setSuccessMsg(
          role === 'admin'
            ? 'Welcome Administrator! Entering Control Center...'
            : `Welcome back, ${res.profile.ign || 'Player'}! Logging you in...`
        )

        setTimeout(() => {
          onSuccess(role)
          if (!forceLock) onClose()
        }, 450)
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed. Please verify your inputs.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="ELITE ಕನ್ನಡಿಗ authentication"
      onMouseDown={(e) => {
        if (!forceLock && e.currentTarget === e.target) onClose()
      }}
    >
      <div className="modal-panel relative my-auto max-w-md p-6 sm:p-8 no-scrollbar">
        {!forceLock && (
          <button
            type="button"
            onClick={onClose}
            className="btn-icon absolute right-4 top-4 border border-rule bg-paper text-ink transition-colors hover:border-ink hover:bg-surface"
            aria-label="Close authentication modal"
          >
            <X size={18} />
          </button>
        )}

        <div className="border-b border-rule pb-5 pr-10">
          <div className="mb-3 flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden border border-ink bg-paper">
              <img src="/logo.png" alt="ELITE ಕನ್ನಡಿಗ" className="h-full w-full object-cover" />
            </span>
            <CategoryMarker accent="red">
              {forceLock ? 'Access restricted' : 'ELITE ಕನ್ನಡಿಗ Arena'}
            </CategoryMarker>
          </div>

          <h2 className="text-[28px] font-extrabold leading-[32px] tracking-[-0.02em] text-ink">
            ELITE <span className="font-kannada text-brand-red">ಕನ್ನಡಿಗ</span>
          </h2>
          <p className="mt-1.5 text-sm leading-[21px] text-muted">
            {forceLock
              ? 'Log in with your Email & Password or register with Email, Password & UID.'
              : 'Join the premier Free Fire competitive community in Karnataka.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 gap-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'register'}
            onClick={() => {
              setAuthMode('register')
              setErrorMsg('')
              setSuccessMsg('')
            }}
            className={`chip w-full ${authMode === 'register' ? 'chip-active' : ''}`}
          >
            Register
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'login'}
            onClick={() => {
              setAuthMode('login')
              setErrorMsg('')
              setSuccessMsg('')
            }}
            className={`chip w-full ${authMode === 'login' ? 'chip-active' : ''}`}
          >
            Login
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4">
            <StatusBanner tone="error">{errorMsg}</StatusBanner>
          </div>
        )}

        {successMsg && (
          <div className="mt-4">
            <StatusBanner tone="success">{successMsg}</StatusBanner>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {authMode === 'register' && (
            <div>
              <label
                htmlFor="modal-register-ign"
                className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
              >
                Player name / IGN *
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  size={16}
                />
                <input
                  id="modal-register-ign"
                  type="text"
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="e.g. RAJESH FF, DEVA"
                  autoComplete="nickname"
                  className="field pl-10"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="modal-auth-email"
              className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
            >
              Email address *
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                size={16}
              />
              <input
                id="modal-auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="player@example.com"
                autoComplete="email"
                className="field pl-10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-auth-password"
              className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
            >
              Password *
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                size={16}
              />
              <input
                id="modal-auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                className="field pl-10"
              />
            </div>
          </div>

          {authMode === 'register' && (
            <div>
              <label
                htmlFor="modal-register-uid"
                className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
              >
                Free Fire game UID *
              </label>
              <div className="relative">
                <Gamepad
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  size={16}
                />
                <input
                  id="modal-register-uid"
                  type="text"
                  inputMode="numeric"
                  required
                  value={freeFireUid}
                  onChange={(e) => setFreeFireUid(e.target.value.replace(/\s+/g, ''))}
                  placeholder="e.g. 1928374650"
                  className="field pl-10 font-mono"
                />
              </div>
              <p className="mt-1.5 text-sm leading-[21px] text-muted">
                Unique UID permanently bound to your email. If already registered, submitting logs you right in.
              </p>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary mt-2 w-full">
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Verifying credentials...</span>
              </>
            ) : authMode === 'register' ? (
              'Register & bind email + UID'
            ) : (
              'Login to arena'
            )}
          </button>
        </form>

        <div className="mt-5 border-t border-rule pt-4 text-center">
          {authMode === 'register' ? (
            <button
              type="button"
              onClick={() => {
                setAuthMode('login')
                setErrorMsg('')
                setSuccessMsg('')
              }}
              className="min-h-[44px] text-sm font-medium text-muted hover:text-ink"
            >
              Already registered?{' '}
              <span className="font-bold text-cobalt hover:underline">
                Login with Email
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthMode('register')
                setErrorMsg('')
                setSuccessMsg('')
              }}
              className="min-h-[44px] text-sm font-medium text-muted hover:text-ink"
            >
              New player?{' '}
              <span className="font-bold text-cobalt hover:underline">
                Register with Email &amp; UID
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
