'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence, useAnimationControls, useReducedMotion } from 'framer-motion'
import type { EntryWithStickers, Sticker } from '@/types'
import { Shuffle, Layers, HelpCircle } from 'lucide-react'
import { dateStrInTimezone } from '@/lib/utils/timezone'
import JarIllustration from './illustration/JarIllustration'
import { JAR_LAYER_SRCS } from '@/lib/sticker/stickerImages'
import StickerBoard from './StickerBoard'
import DrawnMemoryCard from './DrawnMemoryCard'
import CollectionView from './CollectionView'
import StickerTutorial from './StickerTutorial'

const MAX_JAR_MEMOS = 8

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
  // 진입 시 뚜껑이 잠깐 열렸다 닫힘(수집 공간 느낌). 기억을 꺼낸 동안엔 열어둠.
  const [justEntered, setJustEntered] = useState(true)
  useEffect(() => {
    if (reduceMotion) { setJustEntered(false); return }
    const t = setTimeout(() => setJustEntered(false), 1300)
    return () => clearTimeout(t)
  }, [reduceMotion])

  // 병 핵심 레이어 사전 로딩(진입 시 빈 공간/깜빡임 완화)
  useEffect(() => {
    JAR_LAYER_SRCS.forEach(src => { const img = new Image(); img.src = src })
  }, [])

  // Count of jar entries per sticker (only stickers that actually appear)
  const stickerCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const e of entries) {
      for (const s of e.stickers) m[s.id] = (m[s.id] ?? 0) + 1
    }
    return m
  }, [entries])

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

  const displayEntries = entries.slice(0, Math.min(entries.length, MAX_JAR_MEMOS))
  // 메모: 기록 id(색/위치 안정) + 스티커 색/아이콘(없으면 id 해시로 메모색)
  const jarMemos = displayEntries.map(e => ({
    id: e.id,
    color: e.stickers[0]?.color ?? null,
    stickerKey: e.stickers[0]?.icon_key ?? null,
  }))

  return (
    <>
      <div className="flex flex-col items-center gap-4 w-full">

        {/* 제목 + 도움말 */}
        <div className="w-full flex items-center justify-between">
          <h1 className="text-base font-semibold text-ink-brown">간직함</h1>
          <button
            onClick={() => setShowHelp(true)}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-muted-brown hover:bg-paper-edge/60 transition-colors"
            aria-label="스티커 도움말"
          >
            <HelpCircle size={18} strokeWidth={1.75} />
          </button>
        </div>

        {/* 유리병 (화면 중심 요소) */}
        <JarIllustration
          memos={jarMemos}
          width={320}
          controls={jarControls}
          interactive={entries.length > 0}
          onActivate={() => drawFrom(entries)}
          ariaLabel={entries.length > 0 ? '간직함 — 눌러서 한 조각 꺼내기' : '간직함'}
          lidOpen={justEntered || !!drawn}
        />

        {/* 개수 + 시작일 */}
        <div className="text-center -mt-2">
          <p className="text-ink-brown text-sm font-medium">
            {entries.length === 0 ? '아직 간직한 순간이 없어요' : `${entries.length}개의 순간을 간직하고 있어요`}
          </p>
          {startDate && (
            <p className="text-[11px] text-muted-brown mt-0.5">{startDate}부터 모으는 중</p>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="text-muted-brown text-xs text-center max-w-[220px] leading-relaxed">
            다시 만나고 싶은 순간이 있다면<br />기록에 스티커를 붙여 여기에 담아보세요
          </p>
        ) : (
          <div className="flex items-center gap-2">
            <motion.button
              onClick={() => drawFrom(entries)}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2 px-5 py-3 bg-warm-taupe text-soft-white rounded-2xl text-sm font-semibold hover:bg-ink-brown transition-colors shadow-sm"
            >
              <Shuffle size={16} strokeWidth={1.75} />
              한 조각 꺼내보기
            </motion.button>
            <button
              onClick={() => setCollection({ kind: 'all' })}
              className="flex items-center gap-1.5 px-3.5 py-3 border border-paper-edge text-muted-brown rounded-2xl text-xs hover:border-paper-dark transition-colors"
            >
              <Layers size={14} strokeWidth={1.5} />
              모아보기
            </button>
          </div>
        )}

        {/* 나만의 스티커 (관리) */}
        <div className="w-full mt-2 pt-4 border-t border-paper-edge/60">
          <StickerBoard
            stickers={allStickers}
            counts={stickerCounts}
            onOpenCollection={(s) => setCollection({ kind: 'sticker', sticker: s })}
          />
        </div>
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
