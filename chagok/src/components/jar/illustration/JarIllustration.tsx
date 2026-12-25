'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import { JAR_RATIO } from './jarGeometry'
import { JAR_LAYER_SRCS, getMemoImagePath, getStickerImagePath } from '@/lib/sticker/stickerImages'
import { MAX_JAR_MEMOS } from './jarGeometry'
import JarBack from './JarBack'
import MemoryPapers from './MemoryPapers'
import JarFront from './JarFront'
import JarLid from './JarLid'

type JarControls = ReturnType<typeof useAnimationControls>

// 이미 로딩/디코딩 완료된 이미지 캐시 — 재진입 시 fade 생략(불필요한 애니메이션 방지).
const decodedCache = new Set<string>()

function preload(src: string): Promise<void> {
  if (decodedCache.has(src)) return Promise.resolve()
  return new Promise<void>(resolve => {
    const img = new Image()
    const done = () => { decodedCache.add(src); resolve() }
    img.onload = () => { (img.decode?.() ?? Promise.resolve()).then(done, done) }
    img.onerror = () => resolve() // 실패해도 병 노출은 진행(예외 처리)
    img.src = src
  })
}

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
// 필요한 이미지(병/메모/스티커)가 모두 로딩된 뒤 병 전체를 fade-in(공중에 뜬 듯한 현상 방지).
export default function JarIllustration({
  memos, width = 320, controls, interactive, onActivate, ariaLabel, lidOpen,
}: Props) {
  const reduce = useReducedMotion()
  const height = Math.round(width / JAR_RATIO)

  // 노출할 전체 이미지 소스(병 레이어 + 현재 메모/스티커)
  const srcs = useMemo(() => {
    const shown = memos.slice(0, MAX_JAR_MEMOS)
    const list = [...JAR_LAYER_SRCS]
    for (const m of shown) {
      list.push(getMemoImagePath(m.color, m.id))
      if (m.stickerKey) { const s = getStickerImagePath(m.stickerKey); if (s) list.push(s) }
    }
    return Array.from(new Set(list))
  }, [memos])

  const allCached = srcs.every(s => decodedCache.has(s))
  const [ready, setReady] = useState(allCached)

  useEffect(() => {
    if (allCached) { setReady(true); return }
    let alive = true
    Promise.all(srcs.map(preload)).then(() => { if (alive) setReady(true) })
    return () => { alive = false }
  }, [srcs, allCached])

  return (
    <motion.div
      animate={controls}
      style={{ width, height, transformOrigin: '50% 92%' }}
      className="relative select-none"
    >
      {/* 로딩 완료 후 병 전체 동시 노출(짧은 fade). 영역 크기는 항상 유지(레이아웃 이동 방지). */}
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: reduce ? 0 : 0.35, ease: 'easeOut' }}
      >
        <JarBack />
        <MemoryPapers memos={memos} reduce={!!reduce} />
        <JarFront />
        <JarLid open={lidOpen} reduce={!!reduce} />
      </motion.div>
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
