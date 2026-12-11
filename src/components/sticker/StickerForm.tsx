'use client'

import { useState } from 'react'
import { STICKER_ICONS } from '@/lib/icons/index'
import { STICKER_COLORS } from '@/types'
import StickerIcon from './StickerIcon'
import { cn } from '@/lib/utils/cn'
import { Check } from 'lucide-react'

interface Props {
  onSave: (name: string, iconKey: string, color: string) => void
  onCancel: () => void
  isPending?: boolean
}

export default function StickerForm({ onSave, onCancel, isPending }: Props) {
  const [name, setName] = useState('')
  const [iconKey, setIconKey] = useState('heart')
  const [color, setColor] = useState<string>(STICKER_COLORS[0].value)

  const handleSave = () => {
    if (!name.trim() || isPending) return
    onSave(name.trim(), iconKey, color)
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 미리보기 */}
      <div className="flex items-center gap-3 px-1">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: color }}
        >
          <StickerIcon iconKey={iconKey} size={20} />
        </div>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="스티커 이름"
          maxLength={12}
          className="flex-1 bg-transparent text-ink-brown text-sm font-medium outline-none border-b border-paper-dark pb-1 placeholder:text-muted-brown/50"
          autoFocus
        />
      </div>

      {/* 색상 선택 */}
      <div>
        <p className="text-[11px] font-semibold text-muted-brown uppercase tracking-wider mb-2 px-1">색상</p>
        <div className="flex gap-2 flex-wrap px-1">
          {STICKER_COLORS.map(c => (
            <button
              key={c.key}
              type="button"
              onClick={() => setColor(c.value)}
              className={cn(
                'w-7 h-7 rounded-full border-2 transition-all active:scale-90',
                color === c.value ? 'border-ink-brown/60 scale-110' : 'border-transparent hover:border-muted-brown/30'
              )}
              style={{ backgroundColor: c.value }}
              title={c.label}
            />
          ))}
        </div>
      </div>

      {/* 아이콘 선택 */}
      <div>
        <p className="text-[11px] font-semibold text-muted-brown uppercase tracking-wider mb-2 px-1">아이콘</p>
        <div className="grid grid-cols-8 gap-1">
          {STICKER_ICONS.map(icon => (
            <button
              key={icon.key}
              type="button"
              onClick={() => setIconKey(icon.key)}
              className={cn(
                'flex items-center justify-center w-9 h-9 rounded-xl transition-all active:scale-90',
                iconKey === icon.key
                  ? 'ring-2 ring-offset-1 ring-warm-taupe'
                  : 'hover:bg-paper-edge/50'
              )}
              style={iconKey === icon.key ? { backgroundColor: color } : {}}
              title={icon.label}
            >
              <StickerIcon iconKey={icon.key} size={18} />
            </button>
          ))}
        </div>
      </div>

      {/* 액션 */}
      <div className="flex gap-2 justify-end pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm text-muted-brown hover:text-ink-brown transition-colors"
        >
          취소
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!name.trim() || isPending}
          className={cn(
            'flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl transition-all',
            name.trim()
              ? 'bg-warm-taupe text-soft-white hover:bg-ink-brown active:scale-95'
              : 'bg-paper-edge text-muted-brown/50 cursor-default'
          )}
        >
          <Check size={14} strokeWidth={2} />
          저장
        </button>
      </div>
    </div>
  )
}
