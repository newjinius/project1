import FoldedPaper from './FoldedPaper'
import { MEMO_POSITIONS, MEMO_FALLBACK_COLORS } from './jarGeometry'

// 유리병 내부 메모지 레이어. clipPath로 병 내부에 마스킹(밖으로 넘치지 않음).
// colors: 각 메모의 스티커 색상(없으면 fallback).
export default function MemoryPapers({ colors, clipId }: { colors: string[]; clipId: string }) {
  const shown = colors.slice(0, MEMO_POSITIONS.length)
  return (
    <g clipPath={`url(#${clipId})`}>
      {shown.map((c, i) => (
        <FoldedPaper key={i} pos={MEMO_POSITIONS[i]} color={c || MEMO_FALLBACK_COLORS[i % MEMO_FALLBACK_COLORS.length]} index={i} />
      ))}
    </g>
  )
}
