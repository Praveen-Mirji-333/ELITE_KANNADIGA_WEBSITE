'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { SitePage } from '../../components/layout/SitePage'
import { getUserProfile } from '../../lib/supabase'

export default function LoginPage() {
  const router = useRouter()

  useEffect(() => {
    async function checkUser() {
      const profile = await getUserProfile()
      if (profile) {
        let nextPath = '/'
        try {
          const saved = window.sessionStorage.getItem('post_login_redirect')
          if (saved && saved !== '/login') nextPath = saved
          window.sessionStorage.removeItem('post_login_redirect')
        } catch {}
        router.replace(nextPath)
      }
    }
    checkUser()
  }, [router])

  return (
    <SitePage>
      <div className="site-container flex min-h-[60vh] items-center justify-center py-20">
        <div className="w-full max-w-sm border border-ink bg-paper p-8 text-center">
          <Loader2 size={24} className="mx-auto animate-spin text-ink" />
          <p className="mt-4 text-sm font-bold uppercase tracking-[0.08em] text-ink">
            Checking your session...
          </p>
        </div>
      </div>
    </SitePage>
  )
}
