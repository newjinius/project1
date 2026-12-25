'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import type { EntryWithStickers } from '@/types'
import { formatFullDateInTimezone, formatTimeInTimezone, dateStrInTimezone } from '@/lib/utils/timezone'
import StickerChip from '@/components/sticker/StickerChip'
import RichText from '@/components/ui/RichText'
import { UNFOLDED_MEMO } from '@/lib/sticker/stickerImages'
import { X, Shuffle, CalendarDays, Package } from 'lucide-react'

interface Props {
  entry: EntryWithStickers
  onClose: () => void
  onRedraw: () => void
  timezone: string
}

export default function DrawnMemoryCard({ entry, onClose, onRedraw, timezone }: Props) {
  const bgColor = entry.stickers[0]?.color ?? '#F6E7BD'
  const dateStr = dateStrInTimezone(entry.recorded_at, timezone)
  const reduceMotion = useReducedMotion()
  const [returning, setReturning] = useState(false)

  // §11 다시 병에 넣기 — 메모지가 접혀 병으로 돌아가는 연출 후 닫기
  const handleReturn = () => {
    if (reduceMotion) { onClose(); return }
    setReturning(true)
    window.setTimeout(onClose, 440)
  }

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
          style={{ transformOrigin: '50% 100%' }}
          initial={{ scale: 0.65, y: 80, opacity: 0, rotate: -4 }}
          animate={
            returning
              ? { scale: 0.45, scaleY: 0.12, y: 360, opacity: 0, rotate: 3 }
              : { scale: 1, scaleY: 1, y: 0, opacity: 1, rotate: 0 }
          }
          exit={{ scale: 0.7, y: 60, opacity: 0, rotate: 4 }}
          transition={returning ? { duration: 0.42, ease: 'easeIn' } : { type: 'spring', stiffness: 240, damping: 22 }}
          onClick={e => e.stopPropagation()}
        >
          {/* Memo card — 펼친 Paper Cut 종이 자체(둥근 카드 배경 최소화) */}
          <div
            className="rounded-[14px] px-7 pt-7 pb-6 shadow-xl relative overflow-hidden"
            style={{ backgroundColor: bgColor }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={UNFOLDED_MEMO}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover opacity-80 mix-blend-multiply pointer-events-none select-none"
            />
            {/* Close */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-20 p-1.5 rounded-xl bg-soft-white/40 hover:bg-soft-white/70 transition-colors"
              aria-label="닫기"
            >
              <X size={15} strokeWidth={1.5} className="text-ink-brown" />
            </button>

            {/* Date */}
            <div className="relative z-10 mb-4 pr-8">
              <p className="text-[11px] text-ink-brown/60 font-medium leading-tight">
                {formatFullDateInTimezone(entry.recorded_at, timezone)}
              </p>
              <p className="text-[11px] text-ink-brown/45 mt-0.5">
                {formatTimeInTimezone(entry.recorded_at, timezone)}
              </p>
            </div>

            {/* Content */}
            <RichText
              content={entry.content}
              plainText={entry.plain_text}
              className="relative z-10 text-ink-brown text-[15px] leading-[28px] min-h-[84px] max-h-[52vh] overflow-y-auto"
            />

            {/* Stickers */}
            {entry.stickers.length > 0 && (
              <div className="relative z-10 flex flex-wrap gap-1.5 mt-5 pt-4 border-t border-ink-brown/10">
                {entry.stickers.map(s => (
                  <StickerChip key={s.id} sticker={s} size="md" />
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <motion.div
            className="flex flex-wrap justify-center items-center gap-2 mt-4"
            animate={{ opacity: returning ? 0 : 1 }}
            transition={{ duration: 0.15 }}
          >
            <motion.button
              onClick={onRedraw}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2 px-5 py-2.5 bg-soft-white/90 backdrop-blur-sm text-ink-brown text-sm font-medium rounded-2xl shadow-sm hover:bg-soft-white transition-colors"
            >
              <Shuffle size={14} strokeWidth={1.5} />
              다시 뽑기
            </motion.button>
            <button
              onClick={handleReturn}
              className="flex items-center gap-2 px-4 py-2.5 bg-soft-white/60 backdrop-blur-sm text-muted-brown text-sm font-medium rounded-2xl shadow-sm hover:bg-soft-white/90 transition-colors"
            >
              <Package size={14} strokeWidth={1.5} />
              다시 병에 넣기
            </button>
            <Link
              href={`/today?date=${dateStr}`}
              className="flex items-center gap-2 px-4 py-2.5 bg-soft-white/60 backdrop-blur-sm text-muted-brown text-sm font-medium rounded-2xl shadow-sm hover:bg-soft-white/90 transition-colors"
            >
              <CalendarDays size={14} strokeWidth={1.5} />
              그날로 가기
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </>
  )
}
