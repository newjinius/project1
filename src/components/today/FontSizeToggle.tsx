'use client'

import { useEntryFontSize, ENTRY_FONT_ORDER } from '@/lib/utils/fontSize'

// 타임라인 상단 빠른 글자 크기 조절 (설정과 같은 값 공유)
export default function FontSizeToggle() {
  const [size, setSize] = useEntryFontSize()
  const idx = ENTRY_FONT_ORDER.indexOf(size)

  return (
    <div className="flex items-center rounded-full border border-paper-edge overflow-hidden">
      <button
        onClick={() => idx > 0 && setSize(ENTRY_FONT_ORDER[idx - 1])}
        disabled={idx <= 0}
        aria-label="기록 글자 작게"
        className="px-2.5 py-1 text-muted-brown disabled:opacity-30 hover:bg-paper-edge/60 transition-colors"
      >
        <span className="text-[11px] leading-none">가−</span>
      </button>
      <button
        onClick={() => idx < ENTRY_FONT_ORDER.length - 1 && setSize(ENTRY_FONT_ORDER[idx + 1])}
        disabled={idx >= ENTRY_FONT_ORDER.length - 1}
        aria-label="기록 글자 크게"
        className="px-2.5 py-1 text-muted-brown disabled:opacity-30 hover:bg-paper-edge/60 transition-colors border-l border-paper-edge"
      >
        <span className="text-[15px] leading-none">가+</span>
      </button>
    </div>
  )
}
