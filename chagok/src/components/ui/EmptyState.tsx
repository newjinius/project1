import { cn } from '@/lib/utils/cn'

interface EmptyStateProps {
  message: string
  description?: string
  className?: string
}

export default function EmptyState({ message, description, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center py-16 px-6 text-center', className)}>
      <p className="text-muted-brown text-sm leading-relaxed">{message}</p>
      {description && (
        <p className="text-muted-brown/70 text-xs mt-1">{description}</p>
      )}
    </div>
  )
}
