'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { seedDemoData } from './actions'
import Logo from '@/components/ui/Logo'

// 히든 데모 경로. 공개 버튼 없음(AI 체험용). 접속 시 익명 로그인 + 샘플 데이터 후 타임라인으로.
export default function DemoPage() {
  const router = useRouter()
  const ran = useRef(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    ;(async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      // 이미 로그인(실계정 포함)된 경우엔 시드 없이 통과 — 실계정 오염 방지
      if (user) { router.replace('/today'); return }
      const { error: signErr } = await supabase.auth.signInAnonymously()
      if (signErr) { setError(true); return }
      await seedDemoData()
      router.replace('/today')
    })()
  }, [router])

  return (
    <div className="min-h-screen bg-paper-cream flex flex-col items-center justify-center gap-5 px-6">
      <Logo size="lg" />
      {error ? (
        <p className="text-sm text-muted-brown text-center leading-relaxed">
          지금은 체험을 시작할 수 없어요.<br />잠시 후 다시 시도해 주세요.
        </p>
      ) : (
        <p className="text-sm text-muted-brown">체험 준비 중…</p>
      )}
    </div>
  )
}
