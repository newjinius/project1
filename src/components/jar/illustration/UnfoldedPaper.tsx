import type { ReactNode } from 'react'

// 펼쳐진 메모지(기억을 꺼내 볼 때). 스티커 색상을 배경에 반영.
// 현재는 임시 HTML 메모지 — 추후 에셋 기반으로 교체 가능.
export default function UnfoldedPaper({ color, className, children }: {
  color: string
  className?: string
  children?: ReactNode
}) {
  return (
    <div
      className={`relative rounded-xl px-4 py-3 ${className ?? ''}`}
      style={{ backgroundColor: color, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)' }}
    >
      <span className="pointer-events-none absolute left-3 right-3 top-1/2 h-px bg-black/5" />
      {children}
    </div>
  )
}
