'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'
import { getUserProfile } from '../../lib/supabase'
import { AdminDashboard } from '../../components/admin/AdminDashboard'

export default function AdminPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function init() {
      const prof = await getUserProfile()
      if (prof?.role === 'admin') {
        setIsAdmin(true)
      } else {
        setIsAdmin(false)
      }
      setLoading(false)
    }
    init()
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink">
        <div className="border border-ink bg-surface px-8 py-6 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-red">
            Verifying admin credentials
          </p>
        </div>
      </div>
    )
  }

  if (isAdmin === false) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-paper p-6 text-center text-ink">
        <div className="hero-frame flex max-w-md flex-col items-center bg-paper p-8">
          <span className="mb-5 grid h-14 w-14 place-items-center border border-ink bg-brand-red text-paper">
            <ShieldCheck size={28} />
          </span>
          <h1 className="font-sans text-2xl font-bold uppercase tracking-tight text-ink">
            Access restricted
          </h1>
          <p className="mt-2 text-sm text-muted">
            You must be logged in as an authorized Admin to view the Admin Control Center.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="btn-primary">
              Sign in as Admin
            </Link>
            <Link href="/" className="btn-secondary">
              Return to arena home
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return <AdminDashboard isOpen={true} onClose={() => (window.location.href = '/')} />
}
