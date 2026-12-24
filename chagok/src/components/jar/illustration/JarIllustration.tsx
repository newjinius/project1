'use client'

import { useId } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { JAR_VIEWBOX, JAR_INTERIOR_PATH, JAR_RATIO } from './jarGeometry'

type JarControls = ReturnType<typeof useAnimationControls>
import JarBack from './JarBack'
import MemoryPapers from './MemoryPapers'
import JarFront from './JarFront'
import JarLid from './JarLid'

interface Props {
  colors: string[]          // 내부 메모지 색(스티커 색)
  width?: number
  controls?: JarControls
  interactive?: boolean
  onActivate?: () => void
  ariaLabel?: string
}

// 유리병 일러스트 — 레이어(뒷면/메모지/앞면/뚜껑)를 합성.
// 각 레이어는 독립 컴포넌트라 추후 에셋 교체·개별 애니메이션이 가능하고,
// 메모지는 clipPath로 병 내부에 마스킹된다.
export default function JarIllustration({ colors, width = 220, controls, interactive, onActivate, ariaLabel }: Props) {
  const rawId = useId()
  const clipId = 'jar-clip-' + rawId.replace(/:/g, '')
  const height = Math.round(width / JAR_RATIO)

  return (
    <motion.svg
      width={width} height={height} viewBox={JAR_VIEWBOX} fill="none" xmlns="http://www.w3.org/2000/svg"
      role={interactive ? 'button' : 'img'}
      tabIndex={interactive ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={interactive ? onActivate : undefined}
      onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate?.() } } : undefined}
      animate={controls}
      className={interactive ? 'cursor-pointer outline-none' : 'outline-none'}
      style={{ transformOrigin: '50% 90%' }}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={JAR_INTERIOR_PATH} />
        </clipPath>
      </defs>
      <JarBack />
      <MemoryPapers colors={colors} clipId={clipId} />
      <JarFront />
      <JarLid />
    </motion.svg>
  )
}
