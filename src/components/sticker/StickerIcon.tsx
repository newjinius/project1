import { getIcon } from '@/lib/icons/icon-map'
import { Tag } from 'lucide-react'

interface Props {
  iconKey: string
  size?: number
  className?: string
}

export default function StickerIcon({ iconKey, size = 16, className }: Props) {
  const Icon = getIcon(iconKey) ?? Tag
  return <Icon size={size} strokeWidth={1.5} className={className} />
}
