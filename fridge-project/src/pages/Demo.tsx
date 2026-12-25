import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { seedFridgeDemo } from '../lib/demoSeed'

// 히든 데모 경로(/demo). 공개 진입점 없음. 익명 로그인 + 샘플 냉장고 시드 후 홈으로.
export default function DemoPage() {
  const navigate = useNavigate()
  const ran = useRef(false)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => { ran.current = false }, [attempt])

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    setError(false)
    let done = false
    const timer = setTimeout(() => { if (!done) setError(true) }, 12000)
    ;(async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        // 이미 로그인(실계정 포함)된 경우 시드 없이 통과 — 실계정 오염 방지
        if (user) { done = true; clearTimeout(timer); navigate('/', { replace: true }); return }
        const { error: signErr } = await supabase.auth.signInAnonymously()
        if (signErr) throw signErr
        await seedFridgeDemo()
        done = true; clearTimeout(timer); navigate('/', { replace: true })
      } catch {
        done = true; clearTimeout(timer); setError(true)
      }
    })()
    return () => clearTimeout(timer)
  }, [navigate, attempt])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, minHeight: '70vh', padding: 24, textAlign: 'center' }}>
      {error ? (
        <>
          <p style={{ color: '#9C8B76', lineHeight: 1.6, fontSize: 14 }}>체험을 시작하지 못했어요.<br />다시 시도해 주세요.</p>
          <button
            onClick={() => setAttempt(a => a + 1)}
            style={{ padding: '10px 18px', borderRadius: 12, background: '#8D7962', color: '#fff', fontWeight: 600, fontSize: 14 }}
          >다시 시도</button>
        </>
      ) : (
        <p style={{ color: '#9C8B76', fontSize: 14 }}>체험 준비 중…</p>
      )}
    </div>
  )
}
