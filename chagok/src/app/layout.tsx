import type { Metadata, Viewport } from 'next'
import { Noto_Sans_KR } from 'next/font/google'
import './globals.css'

const notoSansKR = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: '차곡',
  description: '하루를 기록하고, 순간을 간직하다.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16.png', type: 'image/png', sizes: '16x16' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '차곡',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  // 키보드가 뜰 때 레이아웃 뷰포트를 줄여 고정 입력창이 키보드 위로 올라오게 함.
  // (입력창 포커스 시 페이지가 강제 스크롤돼 날짜/빈 상태가 가려지던 문제 방지)
  interactiveWidget: 'resizes-content',
  themeColor: '#F7F3EC',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko" className={notoSansKR.variable}>
      <head>
        {/* 타임라인 글자 크기를 페인트 전에 적용(깜빡임 방지) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var f=localStorage.getItem('chagok-entry-font');if(f==='sm'||f==='md'||f==='lg')document.documentElement.dataset.entryFont=f;}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
