'use client'

import { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  CheckCircle2,
  AlertCircle,
  Gamepad,
  Lock,
  Mail,
  Shield,
  User,
} from 'lucide-react'
import {
  supabase,
  getUserProfile,
  registerWithEmailPasswordUid,
  loginWithEmailAndPassword,
} from '../../lib/supabase'
import { Profile } from '../../lib/types'

interface GlobalAuthGateProps {
  children: React.ReactNode
}

export function GlobalAuthGate({ children }: GlobalAuthGateProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [authChecking, setAuthChecking] = useState(true)
  const [userProfile, setUserProfile] = useState<Profile | null>(null)

  // Auth Form State — default to 'register' so first-time non-technical players can join in one step
  // (and already-registered users can still log in seamlessly from either tab)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register')
  const [playerName, setPlayerName] = useState('')
  const [freeFireUid, setFreeFireUid] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    let isMounted = true

    async function checkCurrentSession() {
      try {
        const prof = await getUserProfile()
        if (isMounted) {
          setUserProfile(prof)
          setAuthChecking(false)
        }
      } catch {
        if (isMounted) {
          setUserProfile(null)
          setAuthChecking(false)
        }
      }
    }

    checkCurrentSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const prof = await getUserProfile(session.user.id)
        if (isMounted) {
          setUserProfile(prof)
          setAuthChecking(false)
        }
      } else {
        if (isMounted) {
          setUserProfile(null)
          setAuthChecking(false)
        }
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Force redirect to /login whenever user is unauthenticated on any other route
  useEffect(() => {
    if (!authChecking && !userProfile && pathname && pathname !== '/login') {
      try {
        if (pathname !== '/logout') {
          window.sessionStorage.setItem('post_login_redirect', pathname)
        }
      } catch {}
      router.replace('/login')
    }
  }, [authChecking, userProfile, pathname, router])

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

        // Player Registration with Name, Email, Password, and permanently bound Free Fire UID
        const res = await registerWithEmailPasswordUid({
          email,
          password,
          freeFireUid,
          name: playerName.trim(),
        })
        if (!res.success || !res.profile) {
          throw new Error(res.error || 'Registration failed. Please try again.')
        }

        setSuccessMsg(
          res.loggedInExisting
            ? `Welcome back, ${res.profile.ign || playerName.trim() || 'Player'}! Logged you in directly.`
            : `Welcome ${res.profile.ign || playerName.trim()}! Account ready. Logging you in...`
        )
        setUserProfile(res.profile)

        const targetPath =
          typeof window !== 'undefined'
            ? window.sessionStorage.getItem('post_login_redirect') || '/'
            : '/'
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.removeItem('post_login_redirect')
          } catch {}
        }

        if (pathname === '/login') {
          router.replace(targetPath === '/login' ? '/' : targetPath)
        }

        if (res.role === 'admin' && pathname !== '/admin' && typeof window !== 'undefined') {
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('open_player_dashboard', {
                detail: { role: 'admin' },
              })
            )
          }, 400)
        }
      } else {
        // Login with Email & Password (Players & Admins)
        const res = await loginWithEmailAndPassword(email, password)
        if (!res.success || !res.profile) {
          throw new Error(res.error || 'Login failed. Please verify your email and password.')
        }

        const role = res.role === 'admin' ? 'admin' : 'user'
        setSuccessMsg(
          role === 'admin'
            ? 'Welcome Administrator! Entering Control Center...'
            : `Welcome back, ${res.profile.ign || 'Player'}! Entering Arena...`
        )
        setUserProfile(res.profile)

        const targetPath =
          typeof window !== 'undefined'
            ? window.sessionStorage.getItem('post_login_redirect') || '/'
            : '/'
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.removeItem('post_login_redirect')
          } catch {}
        }

        if (pathname === '/login') {
          router.replace(targetPath === '/login' ? '/' : targetPath)
        }

        if (role === 'admin' && pathname !== '/admin' && typeof window !== 'undefined') {
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('open_player_dashboard', {
                detail: { role },
              })
            )
          }, 400)
        }
      }
    } catch (err: any) {
      const msg = err.message || ''
      if (msg.toLowerCase().includes('invalid login credentials')) {
        setErrorMsg('Invalid email or password. If you are a new player, click "Register" above.')
      } else {
        setErrorMsg(msg || 'Authentication failed. Please check your inputs.')
      }
    } finally {
      setLoading(false)
    }
  }

  // 1. Initial session verification (or redirecting unauthenticated visitor to /login)
  if (authChecking || (!userProfile && pathname !== '/login')) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas text-ink">
        <div className="h-14 w-14 animate-pulse rounded-full border border-line p-1">
          <img
            src="/logo.png"
            alt="ELITE ಕನ್ನಡಿಗ"
            className="h-full w-full rounded-full object-cover"
          />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-ink-subtle">
          {authChecking ? 'Verifying arena access...' : 'Redirecting to login...'}
        </p>
      </div>
    )
  }

  // 2. Login / Registration Gate (no pages rendered until authenticated)
  if (!userProfile) {
    return (
      <div className="relative min-h-screen overflow-hidden bg-canvas text-ink">
        <div
          className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand/10 blur-[120px]"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-start gap-5 px-3 pb-8 pt-4 sm:gap-10 sm:px-4 sm:pb-10 sm:pt-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16 lg:px-8">
          {/* Brand panel */}
          <div className="hidden lg:block">
            <div className="inline-flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-full border border-line bg-surface">
                <img src="/logo.png" alt="" className="h-full w-full object-cover" />
              </span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-base font-bold tracking-[0.12em] text-ink">
                  ELITE
                </span>
                <span className="font-kannada text-sm font-semibold text-brand-bright">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </div>

            <h1 className="display-hero mt-10 text-ink">
              Enter the{' '}
              <span className="block text-brand-bright">arena.</span>
            </h1>
            <p className="text-lead mt-5 max-w-md">
              One player identity for verified tournaments, live standings,
              guild rosters, and every ELITE ಕನ್ನಡಿಗ event.
            </p>

            <ul className="mt-8 space-y-3.5">
              {[
                'Verified tournament brackets and results',
                'One Free Fire UID across every event',
                'Secure player and admin access',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-ink-muted">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand-bright" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Form */}
          <div className="mx-auto w-full max-w-md">
            <div className="mb-3.5 sm:mb-6 flex items-center gap-2.5 lg:hidden">
              <span className="grid h-8 w-8 sm:h-10 sm:w-10 place-items-center overflow-hidden rounded-full border border-line bg-surface">
                <img src="/logo.png" alt="" className="h-full w-full object-cover" />
              </span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-sm font-bold tracking-[0.12em] text-ink">ELITE</span>
                <span className="font-kannada text-xs font-semibold text-brand-bright">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </div>

            <div className="card p-3.5 sm:p-7">
              <p className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
                <Shield size={13} className="text-brand-bright" />
                Secure player access
              </p>
              <h2 className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-bold tracking-tight text-ink">
                {authMode === 'register' ? 'Create your player account' : 'Welcome back'}
              </h2>
              <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-ink-muted">
                {authMode === 'register'
                  ? 'Register with a unique email, password, and Free Fire UID (permanently bound).'
                  : 'Sign in with your registered email and password.'}
              </p>

              <div className="mt-3.5 sm:mt-5 grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface-2 p-1">
                {(
                  [
                    ['login', 'Login'],
                    ['register', 'Register'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setAuthMode(mode)
                      setErrorMsg('')
                      setSuccessMsg('')
                    }}
                    className={`min-h-9 min-w-0 rounded-md px-2 text-xs font-semibold uppercase tracking-[0.06em] transition-colors ${
                      authMode === mode
                        ? 'bg-brand text-white'
                        : 'text-ink-muted hover:bg-surface-3 hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div
                  className="mt-4 flex items-start gap-2 rounded-lg border border-brand-border bg-brand-muted p-3 text-xs text-brand-bright"
                  role="alert"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-line-strong bg-surface-3 p-3 text-xs text-ink">
                  <CheckCircle2 size={16} className="shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                {authMode === 'register' && (
                  <div>
                    <label className="label mb-1.5 block" htmlFor="register-name">
                      Player Name / In-Game Name (IGN) <span className="text-brand-bright">*</span>
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
                        size={16}
                      />
                      <input
                        id="register-name"
                        type="text"
                        required
                        value={playerName}
                        onChange={(event) => setPlayerName(event.target.value)}
                        placeholder="e.g. RAJESH FF, DEVA, SNIPER_99"
                        className="field h-11 pl-10"
                        autoComplete="nickname"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="label mb-1.5 block" htmlFor="auth-email">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
                      size={16}
                    />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="player@example.com"
                      className="field h-11 pl-10"
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div>
                  <label className="label mb-1.5 block" htmlFor="auth-password">
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
                      size={16}
                    />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="••••••••"
                      className="field h-11 pl-10"
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    />
                  </div>
                </div>

                {authMode === 'register' && (
                  <div>
                    <label className="label mb-1.5 block" htmlFor="register-uid">
                      Free Fire UID
                    </label>
                    <div className="relative">
                      <Gamepad
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
                        size={16}
                      />
                      <input
                        id="register-uid"
                        type="text"
                        inputMode="numeric"
                        required
                        value={freeFireUid}
                        onChange={(event) => setFreeFireUid(event.target.value)}
                        placeholder="e.g. 1928374650"
                        className="field h-11 pl-10"
                        autoComplete="off"
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-ink-subtle">
                      Unique key permanently bound to this email. If already registered, submitting logs you right in.
                    </p>
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading
                    ? 'Verifying...'
                    : authMode === 'register'
                      ? 'Create account & bind UID'
                      : 'Login'}
                </button>
              </form>

              <div className="mt-5 border-t border-line-subtle pt-4 text-center">
                {authMode === 'register' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login')
                      setErrorMsg('')
                      setSuccessMsg('')
                    }}
                    className="text-xs font-medium text-ink-muted transition-colors hover:text-brand-bright"
                  >
                    Already registered?{' '}
                    <span className="font-semibold text-brand-bright underline">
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
                    className="text-xs font-medium text-ink-muted transition-colors hover:text-brand-bright"
                  >
                    New player?{' '}
                    <span className="font-semibold text-brand-bright underline">
                      Create an account
                    </span>
                  </button>
                )}
              </div>
            </div>

            <p className="mt-4 text-center text-xs leading-relaxed text-ink-subtle">
              By continuing you agree to the{' '}
              <a href="/terms" className="text-ink-muted underline hover:text-brand-bright">
                terms of service
              </a>{' '}
              and{' '}
              <a href="/privacy" className="text-ink-muted underline hover:text-brand-bright">
                privacy policy
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
