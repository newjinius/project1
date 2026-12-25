'use client'

import { motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import { JAR_RATIO } from './jarGeometry'
import JarBack from './JarBack'
import MemoryPapers from './MemoryPapers'
import JarFront from './JarFront'
import JarLid from './JarLid'

type JarControls = ReturnType<typeof useAnimationControls>

interface Props {
  memos: { id: string; color?: string | null; stickerKey?: string | null }[]
  width?: number
  controls?: JarControls
  interactive?: boolean
  onActivate?: () => void
  ariaLabel?: string
  lidOpen?: boolean
}

// Paper Cut 유리병 — 레이어 합성: 뒷면 → 메모지 → 앞면 → 뚜껑.
// 앞면·뚜껑은 pointer-events:none, 상호작용은 전면 투명 버튼으로 처리.
export default function JarIllustration({
  memos, width = 320, controls, interactive, onActivate, ariaLabel, lidOpen,
}: Props) {
  const reduce = useReducedMotion()
  const height = Math.round(width / JAR_RATIO)

  return (
    <motion.div
      animate={controls}
      style={{ width, height, transformOrigin: '50% 92%' }}
      className="relative select-none"
    >
      <JarBack />
      <MemoryPapers memos={memos} reduce={!!reduce} />
      <JarFront />
      <JarLid open={lidOpen} reduce={!!reduce} />
      {interactive && (
        <button
          type="button"
          onClick={onActivate}
          aria-label={ariaLabel}
          className="absolute inset-0 z-10 cursor-pointer rounded-[36px] outline-none focus-visible:ring-2 focus-visible:ring-warm-taupe/50"
        />
      )}
    </motion.div>
  )
}
