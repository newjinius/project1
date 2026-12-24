'use client'

import { useEffect } from 'react'
import { motion } from 'framer-motion'

export interface ToastState {
  message: string
  actionLabel?: string
  onAction?: () => void
}

interface Props extends ToastState {
  onDone: () => void
  duration?: number
}

// 하단 고정 토스트. 액션(실행취소 등) 선택적. duration 후 자동 종료.
export default function Toast({ message, actionLabel, onAction, onDone, duration = 5000 }: Props) {
  useEffect(() => {
    const t = setTimeout(onDone, duration)
    return () => clearTimeout(t)
  }, [onDone, duration, message])

  return (
    <div
      className="fixed inset-x-0 z-[70] flex justify-center px-4 pointer-events-none"
      style={{ bottom: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px) + 72px)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="pointer-events-auto flex items-center gap-3 max-w-sm w-full bg-ink-brown text-soft-white rounded-2xl px-4 py-3 shadow-xl"
      >
        <span className="text-[13px] flex-1 min-w-0">{message}</span>
        {actionLabel && onAction && (
          <button
            onClick={() => { onAction(); onDone() }}
            className="text-[13px] font-semibold text-[#F6E7BD] shrink-0 px-1 hover:underline"
          >
            {actionLabel}
          </button>
        )}
      </motion.div>
    </div>
  )
}
