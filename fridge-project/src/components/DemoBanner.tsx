import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// 둘러보기(익명) 모드 표시 + 종료. 종료 시 익명 계정·데이터 삭제(delete_own_account RPC) 후 로그아웃.
export default function DemoBanner() {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)

  const end = async () => {
    if (pending) return
    if (!confirm('둘러보기를 종료할까요? 체험하며 남긴 데이터는 모두 삭제돼요.')) return
    setPending(true)
    try { await supabase.rpc('delete_own_account') } catch { /* ignore */ }
    try { await supabase.auth.signOut() } catch { /* ignore */ }
    navigate('/', { replace: true })
    setTimeout(() => window.location.reload(), 50)
  }

  return (
    <div style={{ position: 'fixed', bottom: 'calc(var(--tab-bar-height, 56px) + env(safe-area-inset-bottom, 0px) + 10px)', left: '50%', transform: 'translateX(-50%)', zIndex: 55, pointerEvents: 'none' }}>
      <button
        onClick={end}
        disabled={pending}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(89,76,64,0.92)', color: '#FFFDFA',
          fontSize: 11, padding: '6px 12px', borderRadius: 999, boxShadow: '0 2px 10px rgba(0,0,0,0.18)',
          backdropFilter: 'blur(4px)', pointerEvents: 'auto',
        }}
      >
        <span>👀 둘러보기 모드</span>
        <span style={{ opacity: 0.5 }}>·</span>
        <span style={{ fontWeight: 600, textDecoration: 'underline' }}>{pending ? '종료 중…' : '종료'}</span>
      </button>
    </div>
  )
}
