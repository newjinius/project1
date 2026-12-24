import { motion } from 'framer-motion'
import type { MemoPos } from './jarGeometry'

// 접힌 메모 조각 1개(SVG group). 유리병 내부 및 향후 애니메이션에서 재사용.
export default function FoldedPaper({ pos, color, index = 0, animate = true }: {
  pos: MemoPos; color: string; index?: number; animate?: boolean
}) {
  const cx = pos.x + pos.w / 2
  const cy = pos.y + pos.h / 2
  const fold = Math.min(8, pos.w * 0.28)
  return (
    <motion.g
      transform={`rotate(${pos.rot} ${cx} ${cy})`}
      initial={animate ? { opacity: 0, y: 3 } : false}
      animate={{ opacity: 0.96, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.35 }}
    >
      <rect x={pos.x} y={pos.y} width={pos.w} height={pos.h} rx={2.5} fill={color} />
      <line x1={pos.x + 2} y1={cy} x2={pos.x + pos.w - 2} y2={cy} stroke="rgba(89,76,64,0.14)" strokeWidth="0.8" />
      <line x1={cx} y1={pos.y + 2} x2={cx} y2={pos.y + pos.h - 2} stroke="rgba(89,76,64,0.08)" strokeWidth="0.8" />
      <path d={`M${pos.x + pos.w - fold} ${pos.y} L${pos.x + pos.w} ${pos.y} L${pos.x + pos.w} ${pos.y + fold} Z`} fill="rgba(0,0,0,0.10)" />
    </motion.g>
  )
}
