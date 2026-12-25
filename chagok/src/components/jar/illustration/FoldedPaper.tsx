import { motion } from 'framer-motion'
import { MEMO_ITEM_WIDTH, type MemoSlot } from './jarGeometry'
import { getStickerImagePath } from '@/lib/sticker/stickerImages'

// 접힌 메모지 1장(Paper Cut WebP) + 해당 기록의 스티커를 종이 위에 작게.
// 위에서 병 안으로 떨어지듯 들어오는 연출.
export default function FoldedPaper({ slot, src, stickerKey, index = 0, reduce = false }: {
  slot: MemoSlot; src: string; stickerKey?: string | null; index?: number; reduce?: boolean
}) {
  const stickerSrc = stickerKey ? getStickerImagePath(stickerKey) : undefined
  return (
    <motion.div
      className="absolute"
      style={{ width: `${MEMO_ITEM_WIDTH}%`, left: `${slot.left}%`, bottom: `${slot.bottom}%` }}
      initial={reduce ? false : { opacity: 0, y: -26, rotate: slot.rot * 0.4 }}
      animate={{ opacity: 1, y: 0, rotate: slot.rot }}
      transition={{ delay: index * 0.06, type: 'spring', stiffness: 220, damping: 18 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} className="w-full h-auto object-contain select-none" />
      {stickerSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stickerSrc}
          alt=""
          draggable={false}
          className="absolute left-1/2 top-[26%] w-[40%] h-auto -translate-x-1/2 object-contain select-none pointer-events-none drop-shadow-sm"
        />
      )}
    </motion.div>
  )
}
