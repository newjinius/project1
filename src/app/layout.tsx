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
    icon: '/icon-192.png',
    apple: '/icon-192.png',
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
