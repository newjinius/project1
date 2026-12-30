'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, ChevronRight as ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { EntryWithStickers } from '@/types'
import { formatTimeInTimezone } from '@/lib/utils/timezone'
import StickerChip from '@/components/sticker/StickerChip'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

type DayData = { count: number; keptCount: number; colors: string[] }

interface Props {
  monthStr: string
  dayMap: Record<string, DayData>
  entriesByDate: Record<string, EntryWithStickers[]>
  todayStr: string
  timezone: string
}

export default function MonthCalendar({ monthStr, dayMap, entriesByDate, todayStr, timezone }: Props) {
  const router = useRouter()
  const [year, month] = monthStr.split('-').map(Number)
  const [selected, setSelected] = useState<string | null>(null)

  const firstDayOfWeek = new Date(year, month - 1, 1).getDay() // 일요일 시작(Sun=0) — 주간 캘린더와 통일
  const daysInMonth = new Date(year, month, 0).getDate()

  const cells: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const navigate = (dir: -1 | 1) => {
    let y = year, m = month + dir
    if (m < 1) { m = 12; y-- }
    if (m > 12) { m = 1; y++ }
    setSelected(null)
    router.push(`/past?month=${y}-${String(m).padStart(2, '0')}`)
  }

  const monthLabel = new Date(year, month - 1, 1)
    .toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })

  const selData = selected ? dayMap[selected] : null
  const selEntries = selected ? (entriesByDate[selected] ?? []) : []
  const selLabel = selected
    ? new Date(selected + 'T00:00:00').toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })
    : ''

  return (
    <div className="px-4 pt-5 pb-6">
      <div className="flex items-center justify-between mb-5">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-paper-edge transition-colors" aria-label="이전 달">
          <ChevronLeft size={18} className="text-muted-brown" strokeWidth={1.5} />
        </button>
        <span className="text-ink-brown font-semibold text-[15px]">{monthLabel}</span>
        <button onClick={() => navigate(1)} className="p-2 rounded-xl hover:bg-paper-edge transition-colors" aria-label="다음 달">
          <ChevronRight size={18} className="text-muted-brown" strokeWidth={1.5} />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map(d => (
          <div key={d} className="text-center text-[11px] font-medium text-muted-brown py-1.5">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`e-${idx}`} className="h-14" />

          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const data = dayMap[dateStr]
          const isToday = dateStr === todayStr
          const isFuture = dateStr > todayStr
          const isSelected = dateStr === selected
          const hasEntries = !!data?.count
          const dotColors = data ? [...new Set(data.colors)].filter(Boolean).slice(0, 3) : []

          return (
            <button
              key={dateStr}
              onClick={() => setSelected(isSelected ? null : dateStr)}
              aria-label={`${month}월 ${day}일${hasEntries ? ` · 기록 ${data!.count}개` : ''}${isToday ? ' · 오늘' : ''}`}
              aria-pressed={isSelected}
              className={cn(
                'relative flex flex-col items-center justify-center h-14 rounded-2xl transition-all active:scale-95',
                !isSelected && (hasEntries ? 'hover:bg-paper-edge' : 'hover:bg-paper-edge/40'),
                // 선택일 = 채움(가장 강조) · 오늘 = 테두리 링 · 기록일 = 은은한 채움 · 그 외 = 없음
                isSelected ? 'bg-warm-taupe shadow-sm'
                  : isToday ? 'ring-[1.5px] ring-warm-taupe'
                  : hasEntries ? 'bg-paper-edge/45' : '',
              )}
            >
              <span className={cn(
                'text-sm leading-none',
                isSelected ? 'text-soft-white font-bold'
                  : isToday ? 'text-warm-taupe font-bold'
                  : isFuture ? 'text-muted-brown/40 font-medium'
                  : hasEntries ? 'text-ink-brown font-semibold' : 'text-muted-brown font-medium',
              )}>
                {day}
              </span>
              <div className="flex gap-0.5 mt-1.5 h-2 items-center">
                {hasEntries && (
                  dotColors.length > 0
                    ? dotColors.map((color, i) => (
                        <span key={i} className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.92)' : color }} />
                      ))
                    : <span className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.85)' : 'var(--color-warm-taupe)' }} />
                )}
              </div>
            </button>
          )
        })}
      </div>

      {/* 선택 날짜 미리보기 */}
      <AnimatePresence mode="wait">
        {selected && (
          <motion.div
            key={selected}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className="mt-4 bg-soft-white rounded-2xl border border-paper-edge overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-paper-edge/60">
              <div>
                <p className="text-sm font-semibold text-ink-brown">{selLabel}</p>
                <p className="text-[11px] text-muted-brown mt-0.5">
                  {selData ? `기록 ${selData.count}개` : '기록 없음'}
                  {selData && selData.keptCount > 0 && ` · 간직 ${selData.keptCount}개`}
                </p>
              </div>
              {selData && (
                <Link
                  href={`/today?date=${selected}`}
                  className="flex items-center gap-1 text-xs text-warm-taupe font-medium hover:text-ink-brown transition-colors"
                >
                  타임라인
                  <ArrowRight size={13} strokeWidth={1.5} />
                </Link>
              )}
            </div>

            {selEntries.length === 0 ? (
              <p className="text-center text-muted-brown/50 text-sm py-6">이 날의 기록이 없어요</p>
            ) : (
              <div className="divide-y divide-paper-edge/50">
                {selEntries.slice(0, 6).map(entry => (
                  <Link
                    key={entry.id}
                    href={`/today?date=${selected}`}
                    className="flex items-start gap-3 px-4 py-2.5 hover:bg-paper-cream/60 transition-colors"
                  >
                    <time className="text-[11px] text-muted-brown/70 font-mono pt-0.5 w-9 shrink-0 text-right">
                      {formatTimeInTimezone(entry.recorded_at, timezone)}
                    </time>
                    <div className="flex-1 min-w-0">
                      <p className="text-[length:var(--entry-font-size)] text-ink-brown leading-relaxed line-clamp-2 break-words">{entry.plain_text}</p>
                      {entry.stickers.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {entry.stickers.map(s => <StickerChip key={s.id} sticker={s} size="sm" />)}
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
                {selEntries.length > 6 && (
                  <Link href={`/today?date=${selected}`} className="block text-center text-xs text-muted-brown py-2.5 hover:text-ink-brown transition-colors">
                    +{selEntries.length - 6}개 더 보기
                  </Link>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
