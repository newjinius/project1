import FoldedPaper from './FoldedPaper'
import { MEMO_REGION, MEMO_SLOTS, MAX_JAR_MEMOS } from './jarGeometry'
import { getMemoImagePath } from '@/lib/sticker/stickerImages'

// 병 내부 메모지 레이어. 내부 영역 박스로 clip(밖으로 안 넘침).
// 각 메모 색은 스티커 색(없으면 기록 id 기반 안정 색), 위치/회전은 슬롯 고정.
export default function MemoryPapers({ memos, reduce = false }: {
  memos: { id: string; color?: string | null; stickerKey?: string | null }[]
  reduce?: boolean
}) {
  const shown = memos.slice(0, MAX_JAR_MEMOS)
  return (
    <div
      className="absolute overflow-hidden pointer-events-none"
      style={{
        left: `${MEMO_REGION.left}%`, right: `${MEMO_REGION.right}%`,
        top: `${MEMO_REGION.top}%`, bottom: `${MEMO_REGION.bottom}%`,
      }}
    >
      {shown.map((m, i) => (
        <FoldedPaper
          key={m.id}
          slot={MEMO_SLOTS[i]}
          src={getMemoImagePath(m.color, m.id)}
          stickerKey={m.stickerKey}
          seed={m.id}
          index={i}
          reduce={reduce}
        />
      ))}
    </div>
  )
}
