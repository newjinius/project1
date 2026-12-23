'use client'

import { useEntryFontSize, type EntryFontSize } from '@/lib/utils/fontSize'
import { cn } from '@/lib/utils/cn'

const OPTS: { v: EntryFontSize; label: string; px: string }[] = [
  { v: 'sm', label: '작게', px: '13px' },
  { v: 'md', label: '보통', px: '15px' },
  { v: 'lg', label: '크게', px: '17px' },
]

export default function FontSizeSetting() {
  const [size, setSize] = useEntryFontSize()

  return (
    <div className="bg-soft-white rounded-2xl border border-paper-edge px-4 py-3.5">
      <p className="text-sm text-ink-brown font-medium mb-0.5">타임라인 글자 크기</p>
      <p className="text-[11px] text-muted-brown/70 mb-3">기록 본문 글자 크기 · 이 기기에 저장돼요</p>
      <div className="flex gap-2">
        {OPTS.map(o => (
          <button
            key={o.v}
            onClick={() => setSize(o.v)}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border transition-all active:scale-[0.98]',
              size === o.v
                ? 'bg-warm-taupe text-soft-white border-warm-taupe'
                : 'bg-transparent text-muted-brown border-paper-edge hover:border-paper-dark',
            )}
          >
            <span style={{ fontSize: o.px }} className="font-semibold leading-none">가</span>
            <span className="text-xs">{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
