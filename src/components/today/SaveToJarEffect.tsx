'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { useEffect } from 'react'

interface Props {
  color: string
  onDone: () => void
}

// 최초 스티커 부착 시: 작은 메모 조각이 하단 기억병 쪽으로 빨려 들어가고
// "소중한 순간을 기억병에 담았어요" 토스트를 보여준다. (기획 §9)
export default function SaveToJarEffect({ color, onDone }: Props) {
  const reduce = useReducedMotion()

  useEffect(() => {
    const t = window.setTimeout(onDone, reduce ? 1400 : 1700)
    return () => window.clearTimeout(t)
  }, [onDone, reduce])

  return (
    <div className="fixed inset-0 z-[70] pointer-events-none">
      {/* 날아가는 메모 조각 */}
      {!reduce && (
        <motion.div
          className="absolute w-10 h-10 rounded-md shadow-md overflow-hidden"
          style={{ backgroundColor: color, left: '50%', top: '46%' }}
          initial={{ x: '-50%', y: '-50%', scale: 1, opacity: 0, rotate: -6 }}
          animate={{
            left: ['50%', '58%', '62%'],
            top: ['46%', '68%', '96%'],
            scale: [1, 0.75, 0.18],
            opacity: [0, 1, 0],
            rotate: [-6, 10, 22],
          }}
          transition={{ duration: 0.8, ease: 'easeIn' }}
        >
          {/* 접힌 메모 느낌 — 중앙 접힘선 + 접힌 모서리 */}
          <span className="absolute left-0 right-0 top-1/2 h-px bg-black/10" />
          <span className="absolute top-0 right-0 border-t-[10px] border-l-[10px] border-t-black/10 border-l-transparent" />
        </motion.div>
      )}

      {/* 토스트 */}
      <motion.div
        className="absolute left-1/2 -translate-x-1/2 bottom-28 px-4 py-2.5 rounded-2xl bg-ink-brown/90 text-soft-white text-xs font-medium shadow-lg whitespace-nowrap"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: [0, 1, 1, 0], y: [10, 0, 0, 0] }}
        transition={{ duration: 1.6, times: [0, 0.25, 0.75, 1], delay: reduce ? 0 : 0.5 }}
      >
        소중한 순간을 기억병에 담았어요
      </motion.div>
    </div>
  )
}
