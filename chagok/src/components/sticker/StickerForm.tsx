'use client'

import { useState } from 'react'
import { STICKER_COLORS } from '@/types'
import { STICKER_CATALOG, STICKER_LABELS } from '@/lib/sticker/stickerImages'
import StickerImage from './StickerImage'
import StickerBadge from './StickerBadge'
import { cn } from '@/lib/utils/cn'
import { Check } from 'lucide-react'

interface Props {
  onSave: (name: string, iconKey: string, color: string) => void
  onCancel: () => void
  isPending?: boolean
  initial?: { name: string; iconKey: string; color: string } // 편집 모드 초기값
}

export default function StickerForm({ onSave, onCancel, isPending, initial }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [iconKey, setIconKey] = useState(initial?.iconKey ?? 'heart')
  const [color, setColor] = useState<string>(initial?.color ?? STICKER_COLORS[0].value)

  const handleSave = () => {
    if (!name.trim() || isPending) return
    onSave(name.trim(), iconKey, color)
  }

  return (
    <div className="flex flex-col">
      {/* 미리보기 + 이름 */}
      <div className="flex items-center gap-3 px-1 pb-3">
        <StickerBadge color={color} iconKey={iconKey} size={44} />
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

      {/* 스티커북 — 카테고리별 5열 격자(스크롤) */}
      <div className="max-h-[38vh] overflow-y-auto -mx-1 px-1 py-1">
        {STICKER_CATALOG.map(group => (
          <div key={group.category} className="mb-2.5 last:mb-0">
            <p className="text-[10px] font-semibold text-muted-brown/80 mb-1.5 px-0.5">{group.category}</p>
            <div className="grid grid-cols-6 gap-1.5">
              {group.keys.map(key => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIconKey(key)}
                  aria-label={`${STICKER_LABELS[key] ?? key} 스티커`}
                  aria-pressed={iconKey === key}
                  className={cn(
                    'relative flex items-center justify-center aspect-square rounded-xl transition-all active:scale-95',
                    iconKey === key ? 'bg-warm-taupe/15 ring-2 ring-warm-taupe/55' : 'hover:bg-paper-edge/40',
                  )}
                >
                  <StickerImage iconKey={key} size={40} className="w-[84%] h-[84%]" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 메모지 색상 (기억병에서 이 색 종이로 쌓임) */}
      <div className="pt-3">
        <p className="text-[11px] font-semibold text-muted-brown uppercase tracking-wider mb-2 px-1">메모지 색상</p>
        <div className="flex gap-2 flex-wrap px-1">
          {STICKER_COLORS.map(c => (
            <button
              key={c.key}
              type="button"
              onClick={() => setColor(c.value)}
              aria-label={`메모지 색 ${c.label}`}
              aria-pressed={color === c.value}
              className={cn(
                'w-7 h-7 rounded-full border-2 transition-all active:scale-90',
                color === c.value ? 'border-ink-brown/60 scale-110' : 'border-transparent hover:border-muted-brown/30',
              )}
              style={{ backgroundColor: c.value }}
              title={c.label}
            />
          ))}
        </div>
      </div>

      {/* 액션 — 하단 고정(목록 길어도 접근 쉬움) */}
      <div className="sticky bottom-0 flex gap-2 justify-end pt-3 mt-2 bg-soft-white border-t border-paper-edge/50">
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
            'flex items-center gap-1.5 px-5 py-2 text-sm font-medium rounded-xl transition-all',
            name.trim()
              ? 'bg-warm-taupe text-soft-white hover:bg-ink-brown active:scale-95'
              : 'bg-paper-edge text-muted-brown/50 cursor-default',
          )}
        >
          <Check size={14} strokeWidth={2} />
          저장
        </button>
      </div>
    </div>
  )
}
