'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { deleteAccount } from '@/app/(main)/settings/actions'

// 둘러보기(익명) 모드 표시 + 종료. 종료 시 익명 계정·데이터를 cascade 삭제.
export default function DemoBanner() {
  const router = useRouter()
  const [pending, start] = useTransition()

  const end = () => {
    if (pending) return
    if (!confirm('둘러보기를 종료할까요? 체험하며 남긴 기록은 모두 삭제돼요.')) return
    start(async () => {
      await deleteAccount() // 익명 계정 + 전 데이터 삭제(delete_own_account RPC)
      const supabase = createClient()
      await supabase.auth.signOut()
      router.push('/login')
      router.refresh()
    })
  }

  return (
    <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50">
      <button
        onClick={end}
        disabled={pending}
        className="flex items-center gap-2 rounded-full bg-ink-brown/90 text-soft-white text-[11px] px-3 py-1.5 shadow-lg backdrop-blur-sm disabled:opacity-60"
      >
        <span>👀 둘러보기 모드</span>
        <span className="opacity-50">·</span>
        <span className="font-medium underline underline-offset-2">{pending ? '종료 중…' : '종료'}</span>
      </button>
    </div>
  )
}
