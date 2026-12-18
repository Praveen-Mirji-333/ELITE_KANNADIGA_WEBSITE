'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Gamepad,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react'
import {
  supabase,
  getUserProfile,
  registerWithEmailPasswordUid,
  loginWithEmailAndPassword,
} from '../../lib/supabase'
import { Profile } from '../../lib/types'
import { CategoryMarker, StatusBanner } from '../ui/editorial'

interface GlobalAuthGateProps {
  children: React.ReactNode
}

export function GlobalAuthGate({ children }: GlobalAuthGateProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [authChecking, setAuthChecking] = useState(true)
  const [userProfile, setUserProfile] = useState<Profile | null>(null)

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
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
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

  // Only render the standalone auth gate screen on /login; all other routes
  // (including Home '/') render directly for every visitor.
  if (pathname !== '/login') {
    return <>{children}</>
  }

  if (authChecking) {
    return (
      <div className="fixed inset-0 z-[115] flex flex-col items-center justify-center bg-paper px-4 text-ink">
        <div className="h-14 w-14 border border-ink bg-paper p-1">
          <img
            src="/logo.png"
            alt="ELITE ಕನ್ನಡಿಗ"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="mt-5 flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.1em] text-ink">
          <Loader2 size={16} className="animate-spin text-ink" />
          <span>Checking your session...</span>
        </div>
      </div>
    )
  }

  if (!userProfile) {
    return (
      <div className="min-h-screen bg-paper text-ink">
        <div className="h-2 w-full grid grid-cols-4" aria-hidden="true">
          <span className="bg-brand-red" />
          <span className="bg-cobalt" />
          <span className="bg-ink" />
          <span className="bg-cobalt" />
        </div>

        <div className="site-container grid min-h-[calc(100vh-8px)] items-start gap-10 py-8 sm:py-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-[50px]">
          {/* Brand column */}
          <div className="hidden lg:block">
            <div className="inline-flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center overflow-hidden border border-ink bg-paper">
                <img src="/logo.png" alt="" className="h-full w-full object-cover" />
              </span>
              <span className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold tracking-tight text-ink">
                  ELITE
                </span>
                <span className="font-kannada text-lg font-bold text-brand-red">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </div>

            <h1 className="display-hero mt-10 text-ink">
              Enter the
              <span className="block text-brand-red">arena.</span>
            </h1>

            <p className="text-lead mt-6 max-w-[480px]">
              One player identity for verified tournaments, live standings,
              guild rosters, and every ELITE ಕನ್ನಡಿಗ event.
            </p>

            <ul className="mt-8 space-y-4 border-t border-rule pt-8">
              {[
                'Verified tournament brackets and match results',
                'One Free Fire UID permanently bound to your account',
                'Direct access to squad leaderboards and guild challenges',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-base font-medium text-ink">
                  <span className="mt-2 h-2 w-2 shrink-0 bg-cobalt" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Auth form frame */}
          <div className="mx-auto w-full max-w-md lg:max-w-[520px]">
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <span className="grid h-10 w-10 place-items-center overflow-hidden border border-ink bg-paper">
                <img src="/logo.png" alt="" className="h-full w-full object-cover" />
              </span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-lg font-extrabold text-ink">ELITE</span>
                <span className="font-kannada text-base font-bold text-brand-red">
                  ಕನ್ನಡಿಗ
                </span>
              </span>
            </div>

            <div className="border border-rule-box bg-paper p-5 sm:p-8 hero-frame">
              <CategoryMarker accent="red">Secure player access</CategoryMarker>

              <h2 className="mt-4 text-[28px] font-extrabold leading-[32px] tracking-[-0.02em] text-ink">
                {authMode === 'register' ? 'Create your player account' : 'Welcome back'}
              </h2>
              <p className="mt-2 text-base leading-[22px] text-muted">
                {authMode === 'register'
                  ? 'Register with your email, password, and Free Fire UID.'
                  : 'Sign in with your registered email and password.'}
              </p>

              {/* Mode toggle chips */}
              <div className="mt-6 grid grid-cols-2 gap-3" role="tablist" aria-label="Authentication mode">
                {(
                  [
                    ['register', 'Register'],
                    ['login', 'Login'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={authMode === mode}
                    onClick={() => {
                      setAuthMode(mode)
                      setErrorMsg('')
                      setSuccessMsg('')
                    }}
                    className={`chip w-full ${authMode === mode ? 'chip-active' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div className="mt-5">
                  <StatusBanner tone="error">{errorMsg}</StatusBanner>
                </div>
              )}

              {successMsg && (
                <div className="mt-5">
                  <StatusBanner tone="success">{successMsg}</StatusBanner>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {authMode === 'register' && (
                  <div>
                    <label
                      className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
                      htmlFor="register-name"
                    >
                      Player name / IGN *
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                        size={16}
                      />
                      <input
                        id="register-name"
                        type="text"
                        required
                        value={playerName}
                        onChange={(event) => setPlayerName(event.target.value)}
                        placeholder="e.g. RAJESH FF, DEVA"
                        className="field pl-10"
                        autoComplete="nickname"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
                    htmlFor="auth-email"
                  >
                    Email address *
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                      size={16}
                    />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="player@example.com"
                      className="field pl-10"
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div>
                  <label
                    className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
                    htmlFor="auth-password"
                  >
                    Password *
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                      size={16}
                    />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Minimum 6 characters"
                      className="field pl-10"
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    />
                  </div>
                </div>

                {authMode === 'register' && (
                  <div>
                    <label
                      className="mb-1.5 block text-[16px] font-semibold leading-[22px] text-ink"
                      htmlFor="register-uid"
                    >
                      Free Fire UID *
                    </label>
                    <div className="relative">
                      <Gamepad
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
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
                        className="field pl-10 font-mono"
                        autoComplete="off"
                      />
                    </div>
                    <p className="mt-1.5 text-sm leading-[21px] text-muted">
                      Permanently bound to this email. If already registered, submitting logs you right in.
                    </p>
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : authMode === 'register' ? (
                    'Create account & bind UID'
                  ) : (
                    'Login to arena'
                  )}
                </button>
              </form>

              <div className="mt-6 flex flex-col items-center gap-2 border-t border-rule pt-4 text-center">
                {authMode === 'register' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login')
                      setErrorMsg('')
                      setSuccessMsg('')
                    }}
                    className="min-h-[44px] text-sm font-medium text-muted transition-colors hover:text-ink"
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
                    className="min-h-[44px] text-sm font-medium text-muted transition-colors hover:text-ink"
                  >
                    New player?{' '}
                    <span className="font-bold text-cobalt hover:underline">
                      Create an account
                    </span>
                  </button>
                )}

                <Link
                  href="/"
                  className="text-xs font-bold uppercase tracking-[0.08em] text-ink underline hover:text-brand-red"
                >
                  ← Back to Home
                </Link>
              </div>
            </div>

            <p className="mt-5 text-center text-sm leading-[21px] text-muted">
              By continuing you agree to the{' '}
              <a href="/terms" className="font-semibold text-cobalt hover:underline">
                terms of service
              </a>{' '}
              and{' '}
              <a href="/privacy" className="font-semibold text-cobalt hover:underline">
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
