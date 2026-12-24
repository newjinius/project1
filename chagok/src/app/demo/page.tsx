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
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    ran.current = false
  }, [attempt])

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    setError(false)
    let done = false
    // 초기화가 일정 시간 넘게 멈추면 무한 로딩 대신 오류 안내
    const timer = setTimeout(() => { if (!done) setError(true) }, 12000)
    ;(async () => {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        // 이미 로그인(실계정 포함)된 경우엔 시드 없이 통과 — 실계정 오염 방지
        if (user) { done = true; clearTimeout(timer); router.replace('/today'); return }
        const { error: signErr } = await supabase.auth.signInAnonymously()
        if (signErr) throw signErr
        await seedDemoData()
        done = true
        clearTimeout(timer)
        router.replace('/today')
      } catch {
        done = true
        clearTimeout(timer)
        setError(true)
      }
    })()
    return () => clearTimeout(timer)
  }, [router, attempt])

  return (
    <div className="min-h-screen bg-paper-cream flex flex-col items-center justify-center gap-5 px-6">
      <Logo size="lg" />
      {error ? (
        <div className="flex flex-col items-center gap-4">
          <p className="text-sm text-muted-brown text-center leading-relaxed">
            체험을 시작하지 못했어요.<br />다시 시도해 주세요.
          </p>
          <button
            onClick={() => setAttempt(a => a + 1)}
            className="px-4 py-2 rounded-xl bg-warm-taupe text-soft-white text-sm font-medium hover:bg-ink-brown transition-colors"
          >
            다시 시도
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted-brown">체험 준비 중…</p>
      )}
    </div>
  )
}
