import type { Sticker } from '@/types'
import StickerImage from './StickerImage'
import { cn } from '@/lib/utils/cn'

interface Props {
  sticker: Sticker
  onClick?: () => void
  selected?: boolean
  size?: 'sm' | 'md'
}

export default function StickerChip({ sticker, onClick, selected, size = 'sm' }: Props) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      {...(onClick ? { onClick, type: 'button' } : {})}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border transition-all',
        size === 'sm'
          ? 'px-2 py-0.5 text-[11px]'
          : 'px-2.5 py-1 text-xs',
        selected
          ? 'ring-1 ring-offset-1 ring-ink-brown/30'
          : '',
        onClick && 'hover:brightness-95 active:scale-95 cursor-pointer'
      )}
      style={{
        backgroundColor: sticker.color + '99', // 60% opacity
        borderColor: sticker.color,
        color: '#594C40',
      }}
    >
      <StickerImage iconKey={sticker.icon_key} size={size === 'sm' ? 12 : 14} />
      <span className="font-medium leading-none">{sticker.name}</span>
    </Tag>
  )
}
