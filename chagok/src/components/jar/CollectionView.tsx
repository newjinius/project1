'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import type { EntryWithStickers, Sticker } from '@/types'
import SearchResultItem from '@/components/search/SearchResultItem'
import StickerImage from '@/components/sticker/StickerImage'
import { X, Shuffle, ArrowDownNarrowWide, ArrowUpNarrowWide } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Props {
  entries: EntryWithStickers[]   // already filtered (one sticker, or all jar entries)
  sticker?: Sticker              // set when viewing a single sticker's collection
  timezone: string
  onClose: () => void
  onDraw: (entries: EntryWithStickers[]) => void  // sticker-scoped random draw
}

export default function CollectionView({ entries, sticker, timezone, onClose, onDraw }: Props) {
  const [sort, setSort] = useState<'desc' | 'asc'>('desc') // 최신순 default

  const sorted = useMemo(() => {
    const arr = [...entries]
    arr.sort((a, b) =>
      sort === 'desc'
        ? b.recorded_at.localeCompare(a.recorded_at)
        : a.recorded_at.localeCompare(b.recorded_at),
    )
    return arr
  }, [entries, sort])

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-paper-cream flex flex-col"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.22 }}
    >
      {/* Header */}
      <div className="shrink-0 bg-paper-cream/95 backdrop-blur-sm border-b border-paper-edge/60">
        <div className="max-w-lg mx-auto w-full flex items-center gap-2 h-14 px-4">
          {sticker && (
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: sticker.color }}
            >
              <StickerImage iconKey={sticker.icon_key} size={15} />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-ink-brown truncate">
              {sticker ? sticker.name : '전체 기억'}
            </h2>
            <p className="text-[11px] text-muted-brown">{entries.length}개의 기억</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-paper-edge/60 text-muted-brown transition-colors"
            aria-label="닫기"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="shrink-0 max-w-lg mx-auto w-full px-4 py-2.5 flex items-center justify-between gap-2">
        <button
          onClick={() => setSort(s => (s === 'desc' ? 'asc' : 'desc'))}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted-brown border border-paper-edge rounded-xl hover:border-paper-dark transition-colors"
        >
          {sort === 'desc' ? <ArrowUpNarrowWide size={13} strokeWidth={1.5} /> : <ArrowDownNarrowWide size={13} strokeWidth={1.5} />}
          {sort === 'desc' ? '최신순' : '오래된순'}
        </button>

        {entries.length > 0 && (
          <button
            onClick={() => onDraw(entries)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-warm-taupe text-soft-white rounded-xl hover:bg-ink-brown transition-colors"
          >
            <Shuffle size={13} strokeWidth={1.5} />
            {sticker ? '이 스티커에서 뽑기' : '랜덤 뽑기'}
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto w-full px-4 pb-8 flex flex-col gap-2">
          {sorted.length === 0 ? (
            <p className="text-center text-muted-brown/55 text-sm pt-16">담긴 기억이 없어요</p>
          ) : (
            sorted.map(entry => (
              <SearchResultItem key={entry.id} entry={entry} query="" timezone={timezone} />
            ))
          )}
        </div>
      </div>
    </motion.div>
  )
}
