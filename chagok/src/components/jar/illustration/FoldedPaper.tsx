import { motion } from 'framer-motion'
import { MEMO_ITEM_WIDTH, type MemoSlot } from './jarGeometry'
import { getStickerImagePath } from '@/lib/sticker/stickerImages'

// 메모 위 스티커 부착 지점(좌/상 %, 회전). 정중앙 피하고 상단·모서리 등 다양하게.
const STICKER_SPOTS = [
  { l: 30, t: 16, r: -11 },
  { l: 50, t: 22, r: 9 },
  { l: 22, t: 28, r: -6 },
  { l: 46, t: 13, r: 13 },
  { l: 34, t: 32, r: -3 },
  { l: 40, t: 20, r: 6 },
]

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

// 접힌 메모지 1장(Paper Cut WebP) + 해당 기록 스티커(손으로 붙인 듯 위치·각도 고정).
// 위에서 병 안으로 떨어지듯 들어오는 연출.
export default function FoldedPaper({ slot, src, stickerKey, seed, index = 0, reduce = false }: {
  slot: MemoSlot; src: string; stickerKey?: string | null; seed?: string; index?: number; reduce?: boolean
}) {
  const stickerSrc = stickerKey ? getStickerImagePath(stickerKey) : undefined
  const spot = STICKER_SPOTS[hash((seed ?? '') + (stickerKey ?? '')) % STICKER_SPOTS.length]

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
          className="absolute w-[38%] h-auto object-contain select-none pointer-events-none drop-shadow-sm"
          style={{ left: `${spot.l}%`, top: `${spot.t}%`, rotate: `${spot.r}deg` }}
        />
      )}
    </motion.div>
  )
}
