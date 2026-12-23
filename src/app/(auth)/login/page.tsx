'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { seedDemoData } from './demoActions'
import Logo from '@/components/ui/Logo'

export default function LoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState<'google' | 'kakao' | 'demo' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function signInWith(provider: 'google' | 'kakao') {
    if (loading) return
    setLoading(provider)
    setError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: provider === 'kakao' ? { prompt: 'select_account' } : undefined,
      },
    })
    if (error) {
      setError('로그인에 실패했습니다. 다시 시도해 주세요.')
      setLoading(null)
    }
  }

  async function startDemo() {
    if (loading) return
    setLoading('demo')
    setError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInAnonymously()
    if (error) {
      // 익명 로그인 미활성화 등
      setError('지금은 둘러보기를 사용할 수 없어요. 잠시 후 다시 시도해 주세요.')
      setLoading(null)
      return
    }
    await seedDemoData()
    router.push('/today')
  }

  return (
    <div className="min-h-screen bg-paper-cream flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm flex flex-col items-center gap-8">

        {/* Logo */}
        <div className="flex flex-col items-center gap-2">
          <Logo size="lg" />
          <p className="text-muted-brown text-sm text-center leading-relaxed">
            하루를 기록하고, 순간을 간직하다.
          </p>
        </div>

        {/* Jar Illustration */}
        <MemoryJarIllustration />

        {/* Service intro */}
        <p className="text-muted-brown text-sm text-center leading-relaxed max-w-xs">
          그때그때 가볍게 기록하고,<br />
          간직하고 싶은 순간을 색색깔의 메모로 모아두세요.
        </p>

        {/* OAuth Buttons */}
        <div className="w-full flex flex-col gap-3">
          {error && (
            <p className="text-red-500 text-xs text-center">{error}</p>
          )}

          {/* Kakao */}
          <button
            onClick={() => signInWith('kakao')}
            disabled={loading !== null}
            className="w-full flex items-center justify-center gap-3 h-13 rounded-xl font-medium text-sm transition-opacity disabled:opacity-60"
            style={{ backgroundColor: '#FEE500', color: 'rgba(0,0,0,0.85)' }}
          >
            <KakaoLogo />
            {loading === 'kakao' ? '로그인 중...' : '카카오로 시작하기'}
          </button>

          {/* Google */}
          <button
            onClick={() => signInWith('google')}
            disabled={loading !== null}
            className="w-full flex items-center justify-center gap-3 h-13 rounded-xl font-medium text-sm bg-white border border-paper-edge text-ink-brown transition-opacity disabled:opacity-60 hover:bg-paper-cream"
          >
            <GoogleLogo />
            {loading === 'google' ? '로그인 중...' : 'Google로 시작하기'}
          </button>

          {/* 둘러보기(로그인 없이 체험) */}
          <button
            onClick={startDemo}
            disabled={loading !== null}
            className="w-full h-11 rounded-xl text-sm text-muted-brown underline underline-offset-4 transition-opacity disabled:opacity-60 hover:text-ink-brown"
          >
            {loading === 'demo' ? '체험 준비 중...' : '로그인 없이 둘러보기'}
          </button>
        </div>

        {/* Legal */}
        <p className="text-muted-brown/70 text-xs text-center leading-relaxed">
          시작하면{' '}
          <a href="/terms" className="underline underline-offset-2 hover:text-muted-brown">
            이용약관
          </a>
          {' '}및{' '}
          <a href="/privacy" className="underline underline-offset-2 hover:text-muted-brown">
            개인정보처리방침
          </a>
          에 동의하게 됩니다.
        </p>
      </div>
    </div>
  )
}

function MemoryJarIllustration() {
  return (
    <svg
      width="140"
      height="160"
      viewBox="0 0 140 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Jar body back */}
      <path
        d="M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z"
        fill="#EDE7DC"
        opacity="0.6"
      />

      {/* Memo slips inside */}
      {/* Butter yellow */}
      <rect x="38" y="90" width="30" height="22" rx="3" fill="#F6E7BD" transform="rotate(-8 38 90)" opacity="0.9" />
      {/* Dusty peach */}
      <rect x="62" y="96" width="28" height="20" rx="3" fill="#F1D5CF" transform="rotate(5 62 96)" opacity="0.9" />
      {/* Soft blue */}
      <rect x="45" y="112" width="26" height="18" rx="3" fill="#DCE7F3" transform="rotate(-3 45 112)" opacity="0.9" />
      {/* Lavender */}
      <rect x="70" y="110" width="24" height="19" rx="3" fill="#E5DDF0" transform="rotate(7 70 110)" opacity="0.9" />
      {/* Muted mint */}
      <rect x="40" y="76" width="22" height="16" rx="3" fill="#DFE9D5" transform="rotate(-5 40 76)" opacity="0.85" />
      {/* Soft orange */}
      <rect x="68" y="78" width="25" height="15" rx="3" fill="#F2D8B8" transform="rotate(4 68 78)" opacity="0.85" />

      {/* Jar body front (transparent glass) */}
      <path
        d="M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z"
        fill="#F7F3EC"
        opacity="0.35"
        stroke="#C8BBAA"
        strokeWidth="1.5"
      />

      {/* Jar neck */}
      <rect x="44" y="46" width="52" height="16" rx="4" fill="#EDE7DC" stroke="#C8BBAA" strokeWidth="1.5" />

      {/* Lid */}
      <rect x="40" y="36" width="60" height="12" rx="5" fill="#C8BBAA" />
      <rect x="44" y="39" width="52" height="6" rx="3" fill="#D6CCC0" />

      {/* Glass shine */}
      <path
        d="M32 72 Q31 90 31 110"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M36 68 Q35 72 35 78"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.4"
      />

      {/* Small label on jar */}
      <rect x="50" y="88" width="40" height="20" rx="3" fill="#FFFDFA" opacity="0.5" />
      <line x1="55" y1="96" x2="85" y2="96" stroke="#C8BBAA" strokeWidth="1" />
      <line x1="55" y1="102" x2="80" y2="102" stroke="#C8BBAA" strokeWidth="1" />
    </svg>
  )
}

function KakaoLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M9 1.5C4.858 1.5 1.5 4.134 1.5 7.37c0 2.1 1.395 3.942 3.49 4.983l-.89 3.3a.188.188 0 00.286.207L8.33 13.5A9.9 9.9 0 009 13.24c4.142 0 7.5-2.634 7.5-5.87C16.5 4.134 13.142 1.5 9 1.5z"
        fill="rgba(0,0,0,0.85)"
      />
    </svg>
  )
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853" />
      <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335" />
    </svg>
  )
}
