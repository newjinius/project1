import { motion } from 'framer-motion'
import { MEMO_ITEM_WIDTH, type MemoSlot } from './jarGeometry'

// 접힌 메모지 1장(Paper Cut PNG). 위에서 병 안으로 떨어지듯 들어오는 연출.
export default function FoldedPaper({ slot, src, index = 0, reduce = false }: {
  slot: MemoSlot; src: string; index?: number; reduce?: boolean
}) {
  return (
    <motion.img
      src={src}
      alt=""
      draggable={false}
      className="absolute object-contain select-none"
      style={{ width: `${MEMO_ITEM_WIDTH}%`, left: `${slot.left}%`, bottom: `${slot.bottom}%` }}
      initial={reduce ? false : { opacity: 0, y: -26, rotate: slot.rot * 0.4 }}
      animate={{ opacity: 1, y: 0, rotate: slot.rot }}
      transition={{ delay: index * 0.06, type: 'spring', stiffness: 220, damping: 18 }}
    />
  )
}
