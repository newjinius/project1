'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function SignOutButton() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSignOut() {
    setLoading(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <button
      onClick={handleSignOut}
      disabled={loading}
      className="w-full flex items-center gap-3 px-4 py-3.5 text-sm text-ink-brown hover:bg-paper-cream/60 transition-colors rounded-2xl disabled:opacity-50"
    >
      <LogOut size={16} strokeWidth={1.5} className="text-muted-brown" />
      {loading ? '로그아웃 중…' : '로그아웃'}
    </button>
  )
}
