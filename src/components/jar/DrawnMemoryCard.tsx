'use client'

import { motion } from 'framer-motion'
import type { EntryWithStickers } from '@/types'
import { formatFullDateInTimezone, formatTimeInTimezone } from '@/lib/utils/timezone'
import StickerChip from '@/components/sticker/StickerChip'
import { X, Shuffle } from 'lucide-react'

interface Props {
  entry: EntryWithStickers
  onClose: () => void
  onRedraw: () => void
  timezone: string
}

export default function DrawnMemoryCard({ entry, onClose, onRedraw, timezone }: Props) {
  const bgColor = entry.stickers[0]?.color ?? '#F6E7BD'

  return (
    <>
      {/* Backdrop */}
      <motion.div
        className="fixed inset-0 z-[60] bg-ink-brown/40 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />

      {/* Card wrapper — pointer-events blocked on backdrop via onClick, card blocks propagation */}
      <div className="fixed inset-0 z-[60] flex items-center justify-center px-6 pointer-events-none">
        <motion.div
          className="relative max-w-sm w-full pointer-events-auto"
          initial={{ scale: 0.65, y: 80, opacity: 0, rotate: -4 }}
          animate={{ scale: 1, y: 0, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.7, y: 60, opacity: 0, rotate: 4 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          onClick={e => e.stopPropagation()}
        >
          {/* Memo card */}
          <div
            className="rounded-3xl px-7 pt-7 pb-6 shadow-2xl relative overflow-hidden"
            style={{
              backgroundColor: bgColor,
              backgroundImage: `repeating-linear-gradient(
                to bottom,
                transparent,
                transparent 27px,
                rgba(0,0,0,0.04) 27px,
                rgba(0,0,0,0.04) 28px
              )`,
            }}
          >
            {/* Close */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-xl bg-soft-white/40 hover:bg-soft-white/70 transition-colors"
              aria-label="닫기"
            >
              <X size={15} strokeWidth={1.5} className="text-ink-brown" />
            </button>

            {/* Date */}
            <div className="mb-4 pr-8">
              <p className="text-[11px] text-ink-brown/60 font-medium leading-tight">
                {formatFullDateInTimezone(entry.recorded_at, timezone)}
              </p>
              <p className="text-[11px] text-ink-brown/45 mt-0.5">
                {formatTimeInTimezone(entry.recorded_at, timezone)}
              </p>
            </div>

            {/* Content */}
            <p className="text-ink-brown text-[15px] leading-[28px] whitespace-pre-wrap break-words min-h-[84px]">
              {entry.plain_text}
            </p>

            {/* Stickers */}
            {entry.stickers.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-5 pt-4 border-t border-ink-brown/10">
                {entry.stickers.map(s => (
                  <StickerChip key={s.id} sticker={s} size="md" />
                ))}
              </div>
            )}
          </div>

          {/* Redraw */}
          <div className="flex justify-center mt-4">
            <motion.button
              onClick={onRedraw}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2 px-5 py-2.5 bg-soft-white/90 backdrop-blur-sm text-ink-brown text-sm font-medium rounded-2xl shadow-sm hover:bg-soft-white transition-colors"
            >
              <Shuffle size={14} strokeWidth={1.5} />
              다시 뽑기
            </motion.button>
          </div>
        </motion.div>
      </div>
    </>
  )
}
