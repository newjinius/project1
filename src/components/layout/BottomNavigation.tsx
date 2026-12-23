'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, Search } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

const NAV_ITEMS = [
  {
    href: '/today',
    label: '타임라인',
    icon: TodayIcon,
  },
  {
    href: '/past',
    label: '지난날',
    icon: CalendarDays,
  },
  {
    href: '/jar',
    label: '기억병',
    icon: JarIcon,
  },
  {
    href: '/search',
    label: '찾기',
    icon: Search,
  },
]

function TodayIcon({ size = 22, ...props }: { size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={props.strokeWidth ?? 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      {/* Simple timeline icon: vertical line + dots */}
      <line x1="8" y1="6" x2="8" y2="18" />
      <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="8" cy="13" r="1.5" fill="currentColor" stroke="none" />
      <line x1="12" y1="8" x2="20" y2="8" />
      <line x1="12" y1="13" x2="17" y2="13" />
    </svg>
  )
}

function JarIcon({ size = 22, ...props }: { size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={props.strokeWidth ?? 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      {/* Simple jar silhouette */}
      <path d="M9 3h6" />
      <path d="M8 3c0 0-2 1-2 4v11a2 2 0 002 2h8a2 2 0 002-2V7c0-3-2-4-2-4" />
      {/* Memo slips */}
      <line x1="10" y1="10" x2="14" y2="10" strokeWidth="1" />
      <line x1="10" y1="13" x2="13" y2="13" strokeWidth="1" />
    </svg>
  )
}

export default function BottomNavigation() {
  const pathname = usePathname()

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-soft-white/95 backdrop-blur-sm border-t border-paper-edge"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="max-w-lg mx-auto flex">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || (href !== '/' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className="flex flex-1 flex-col items-center justify-center gap-1 py-2 min-h-16"
            >
              <span
                className={cn(
                  'flex items-center justify-center rounded-full px-5 py-1 transition-all',
                  isActive
                    ? 'bg-warm-taupe text-soft-white shadow-sm'
                    : 'text-muted-brown/70'
                )}
              >
                <Icon size={22} strokeWidth={isActive ? 2.2 : 1.5} className="transition-all" />
              </span>
              <span
                className={cn(
                  'text-[10px] transition-all',
                  isActive ? 'font-semibold text-ink-brown' : 'font-normal text-muted-brown/70'
                )}
              >
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
