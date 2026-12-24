'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence, useAnimationControls, useReducedMotion } from 'framer-motion'
import type { EntryWithStickers, Sticker } from '@/types'
import { Shuffle, Settings2, Layers, HelpCircle } from 'lucide-react'
import { dateStrInTimezone } from '@/lib/utils/timezone'
import StickerIcon from '@/components/sticker/StickerIcon'
import DrawnMemoryCard from './DrawnMemoryCard'
import CollectionView from './CollectionView'
import StickerTutorial from './StickerTutorial'

// Max 8 positions inside the jar SVG (viewBox 0 0 140 160). Fill: bottom → top
const MEMO_POSITIONS = [
  { x: 32, y: 120, w: 36, h: 22, rot: -7 },
  { x: 70, y: 118, w: 32, h: 22, rot:  6 },
  { x: 36, y: 100, w: 32, h: 20, rot: -5 },
  { x: 72, y: 102, w: 28, h: 20, rot:  7 },
  { x: 54, y: 114, w: 24, h: 16, rot: -3 },
  { x: 38, y:  82, w: 28, h: 18, rot: -6 },
  { x: 70, y:  80, w: 26, h: 18, rot:  5 },
  { x: 46, y:  65, w: 22, h: 15, rot: -4 },
]

const FALLBACK_COLORS = ['#F6E7BD', '#F1D5CF', '#DCE7F3', '#DFE9D5', '#E5DDF0', '#F2D8B8']

interface Props {
  entries: EntryWithStickers[]
  allStickers: Sticker[]
  timezone: string
}

type Collection = { kind: 'all' } | { kind: 'sticker'; sticker: Sticker } | null

export default function JarScene({ entries, allStickers, timezone }: Props) {
  const [drawn, setDrawn] = useState<EntryWithStickers | null>(null)
  const [drawPool, setDrawPool] = useState<EntryWithStickers[]>(entries)
  const [collection, setCollection] = useState<Collection>(null)
  const jarControls = useAnimationControls()
  const reduceMotion = useReducedMotion()
  const [showHelp, setShowHelp] = useState(false)

  // Count of jar entries per sticker (only stickers that actually appear)
  const stickerCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const e of entries) {
      for (const s of e.stickers) m[s.id] = (m[s.id] ?? 0) + 1
    }
    return m
  }, [entries])

  const activeStickers = allStickers.filter(s => stickerCounts[s.id] > 0)

  // Oldest jar entry = 담기 시작 날짜 (entries are desc, so last one)
  const startDate = entries.length > 0
    ? dateStrInTimezone(entries[entries.length - 1].recorded_at, timezone).replace(/-/g, '.')
    : null

  const drawFrom = (pool: EntryWithStickers[]) => {
    if (pool.length === 0) return
    const avoid = pool.length > 1 ? pool.filter(e => e.id !== drawn?.id) : pool
    const pick = avoid[Math.floor(Math.random() * avoid.length)]
    setDrawPool(pool)
    if (reduceMotion) {
      setDrawn(pick)
      return
    }
    // 유리병 흔들림 → 메모가 나오는 듯한 연출 후 카드 표시
    jarControls.start({ rotate: [0, -4, 4, -3, 3, -1, 0], transition: { duration: 0.55 } })
    window.setTimeout(() => setDrawn(pick), 320)
  }

  const entriesForSticker = (s: Sticker) =>
    entries.filter(e => e.stickers.some(st => st.id === s.id))

  const displayEntries = entries.slice(0, Math.min(entries.length, MEMO_POSITIONS.length))

  return (
    <>
      <div className="flex flex-col items-center gap-5 w-full">

        {/* 도움말 버튼 */}
        <div className="w-full flex justify-end -mb-2">
          <button
            onClick={() => setShowHelp(true)}
            className="flex items-center gap-1 text-[11px] text-muted-brown hover:text-ink-brown transition-colors"
            aria-label="도움말"
          >
            <HelpCircle size={14} strokeWidth={1.5} />
            도움말
          </button>
        </div>

        {/* Jar SVG */}
        <motion.svg
          width="220" height="251" viewBox="0 0 140 160" fill="none" xmlns="http://www.w3.org/2000/svg"
          role="button" tabIndex={0}
          aria-label={entries.length > 0 ? '기억병 — 눌러서 기억 꺼내기' : '기억병'}
          onClick={() => entries.length > 0 && drawFrom(entries)}
          onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && entries.length > 0) { e.preventDefault(); drawFrom(entries) } }}
          animate={jarControls}
          className={entries.length > 0 ? 'cursor-pointer outline-none' : 'outline-none'}
          style={{ transformOrigin: '50% 90%' }}
        >
          <path d="M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z" fill="#EDE7DC" opacity="0.6" />
          {displayEntries.map((entry, i) => {
            const pos = MEMO_POSITIONS[i]
            const color = entry.stickers[0]?.color ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length]
            const cx = pos.x + pos.w / 2
            const cy = pos.y + pos.h / 2
            const fold = Math.min(8, pos.w * 0.28)
            return (
              <motion.g
                key={entry.id}
                transform={`rotate(${pos.rot} ${cx} ${cy})`}
                initial={{ opacity: 0, y: 3 }} animate={{ opacity: 0.96, y: 0 }}
                transition={{ delay: i * 0.08, duration: 0.35 }}
              >
                {/* 접힌 메모지: 본체 + 접힘선 + 접힌 모서리 */}
                <rect x={pos.x} y={pos.y} width={pos.w} height={pos.h} rx={2.5} fill={color} />
                <line x1={pos.x + 2} y1={pos.y + pos.h / 2} x2={pos.x + pos.w - 2} y2={pos.y + pos.h / 2} stroke="rgba(89,76,64,0.14)" strokeWidth="0.8" />
                <line x1={pos.x + pos.w / 2} y1={pos.y + 2} x2={pos.x + pos.w / 2} y2={pos.y + pos.h - 2} stroke="rgba(89,76,64,0.08)" strokeWidth="0.8" />
                <path d={`M${pos.x + pos.w - fold} ${pos.y} L${pos.x + pos.w} ${pos.y} L${pos.x + pos.w} ${pos.y + fold} Z`} fill="rgba(0,0,0,0.10)" />
              </motion.g>
            )
          })}
          <path d="M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z" fill="#F7F3EC" opacity="0.22" stroke="#AE9E89" strokeWidth="1.9" />
          {/* 우측 테두리 음영으로 유리 입체감 */}
          <path d="M112 62 Q114 70 114 82 L114 128 Q114 140 102 142" stroke="#C8BBAA" strokeWidth="1" opacity="0.6" fill="none" />
          <rect x="44" y="46" width="52" height="16" rx="4" fill="#EDE7DC" stroke="#AE9E89" strokeWidth="1.6" />
          <rect x="40" y="35" width="60" height="13" rx="5" fill="#C2B4A1" />
          <rect x="44" y="38" width="52" height="6" rx="3" fill="#D8CEC1" />
          {/* 반사광 */}
          <path d="M32 72 Q31 92 31 114" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.6" />
          <path d="M36 68 Q35 73 35 82" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <rect x="49" y="88" width="42" height="22" rx="3" fill="#FFFDFA" opacity="0.55" />
          <line x1="54" y1="96" x2="86" y2="96" stroke="#C8BBAA" strokeWidth="1" />
          <line x1="54" y1="102" x2="82" y2="102" stroke="#C8BBAA" strokeWidth="1" />
        </motion.svg>

        {/* Count + start date */}
        <div className="text-center -mt-1">
          <p className="text-ink-brown text-sm font-medium">
            {entries.length === 0 ? '아직 담긴 기억이 없어요' : `${entries.length}개의 기억이 담겼어요`}
          </p>
          {startDate && (
            <p className="text-[11px] text-muted-brown/70 mt-0.5">{startDate}부터 모으는 중</p>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="text-muted-brown/55 text-xs text-center max-w-[220px] leading-relaxed">
            다시 만나고 싶은 순간이 있다면<br />기록에 스티커를 붙여 여기에 담아보세요
          </p>
        ) : (
          <>
            {/* Draw + 전체 모아보기 */}
            <div className="flex items-center gap-2">
              <motion.button
                onClick={() => drawFrom(entries)}
                whileTap={{ scale: 0.95 }}
                className="flex items-center gap-2 px-5 py-2.5 bg-warm-taupe text-soft-white rounded-2xl text-sm font-medium hover:bg-ink-brown transition-colors shadow-sm"
              >
                <Shuffle size={15} strokeWidth={1.5} />
                기억 하나 꺼내보기
              </motion.button>
              <button
                onClick={() => setCollection({ kind: 'all' })}
                className="flex items-center gap-2 px-4 py-2.5 border border-paper-edge text-muted-brown rounded-2xl text-sm hover:border-paper-dark transition-colors"
              >
                <Layers size={15} strokeWidth={1.5} />
                전체 모아보기
              </button>
            </div>

            {/* Sticker-wise collection */}
            <div className="w-full mt-1">
              <div className="flex items-center justify-between px-1 mb-2">
                <p className="text-[11px] font-semibold text-muted-brown uppercase tracking-wider">스티커별 모아보기</p>
                <Link href="/settings" className="flex items-center gap-1 text-[11px] text-muted-brown hover:text-ink-brown transition-colors">
                  <Settings2 size={12} strokeWidth={1.5} />
                  스티커 관리
                </Link>
              </div>

              {activeStickers.length === 0 ? (
                <p className="text-muted-brown/50 text-xs text-center py-4">스티커가 붙은 기록이 없어요</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {activeStickers.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setCollection({ kind: 'sticker', sticker: s })}
                      className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-paper-edge bg-soft-white hover:border-paper-dark transition-all active:scale-[0.98]"
                    >
                      <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: s.color }}>
                        <StickerIcon iconKey={s.icon_key} size={17} />
                      </span>
                      <span className="flex-1 min-w-0 text-left">
                        <span className="block text-[13px] text-ink-brown font-medium truncate">{s.name}</span>
                        <span className="block text-[11px] text-muted-brown">{stickerCounts[s.id]}개</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Drawn memory overlay */}
      <AnimatePresence mode="wait">
        {drawn && (
          <DrawnMemoryCard
            key={drawn.id}
            entry={drawn}
            onClose={() => setDrawn(null)}
            onRedraw={() => drawFrom(drawPool)}
            timezone={timezone}
          />
        )}
      </AnimatePresence>

      {/* Collection overlay */}
      <AnimatePresence>
        {collection && (
          <CollectionView
            key={collection.kind === 'sticker' ? collection.sticker.id : 'all'}
            entries={collection.kind === 'sticker' ? entriesForSticker(collection.sticker) : entries}
            sticker={collection.kind === 'sticker' ? collection.sticker : undefined}
            timezone={timezone}
            onClose={() => setCollection(null)}
            onDraw={drawFrom}
          />
        )}
      </AnimatePresence>

      {/* Help — 애니메이션 튜토리얼 (§13) */}
      <AnimatePresence>
        {showHelp && <StickerTutorial onClose={() => setShowHelp(false)} />}
      </AnimatePresence>
    </>
  )
}
