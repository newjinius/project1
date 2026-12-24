import { Settings } from 'lucide-react'
import Link from 'next/link'
import Logo from '@/components/ui/Logo'

interface AppHeaderProps {
  right?: React.ReactNode
}

export default function AppHeader({ right }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-paper-cream/95 backdrop-blur-sm border-b border-paper-edge/60">
      <div className="max-w-lg mx-auto flex items-center justify-between h-14 px-4">
        <Logo size="md" />
        <div className="flex items-center gap-1">
          {right}
          <Link
            href="/settings"
            className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-paper-edge/60 transition-colors text-muted-brown"
            aria-label="설정"
          >
            <Settings size={21} strokeWidth={1.7} />
          </Link>
        </div>
      </div>
    </header>
  )
}
