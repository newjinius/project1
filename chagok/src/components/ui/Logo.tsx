import { cn } from '@/lib/utils/cn'

interface LogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export default function Logo({ size = 'md', className }: LogoProps) {
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl',
  }

  return (
    <span
      className={cn(
        'font-semibold tracking-tight text-ink-brown select-none',
        sizeClasses[size],
        className
      )}
      style={{ letterSpacing: '-0.02em' }}
    >
      차곡
    </span>
  )
}
