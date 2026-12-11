'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일']

type DayData = { count: number; colors: string[] }

interface Props {
  monthStr: string
  dayMap: Record<string, DayData>
  todayStr: string
}

export default function MonthCalendar({ monthStr, dayMap, todayStr }: Props) {
  const router = useRouter()
  const [year, month] = monthStr.split('-').map(Number)

  const firstDayOfWeek = (new Date(year, month - 1, 1).getDay() + 6) % 7 // Mon=0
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
    router.push(`/past?month=${y}-${String(m).padStart(2, '0')}`)
  }

  const monthLabel = new Date(year, month - 1, 1)
    .toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })

  return (
    <div className="px-4 pt-5 pb-6">
      <div className="flex items-center justify-between mb-5">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-xl hover:bg-paper-edge transition-colors"
          aria-label="이전 달"
        >
          <ChevronLeft size={18} className="text-muted-brown" strokeWidth={1.5} />
        </button>
        <span className="text-ink-brown font-semibold text-[15px]">{monthLabel}</span>
        <button
          onClick={() => navigate(1)}
          className="p-2 rounded-xl hover:bg-paper-edge transition-colors"
          aria-label="다음 달"
        >
          <ChevronRight size={18} className="text-muted-brown" strokeWidth={1.5} />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map(d => (
          <div key={d} className="text-center text-[11px] font-medium text-muted-brown/55 py-1.5">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`e-${idx}`} className="h-14" />

          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const data = dayMap[dateStr]
          const isToday = dateStr === todayStr
          const isFuture = dateStr > todayStr
          const hasEntries = !!data?.count
          const dotColors = data
            ? [...new Set(data.colors)].filter(Boolean).slice(0, 3)
            : []

          return (
            <button
              key={dateStr}
              onClick={() => router.push(`/today?date=${dateStr}`)}
              className={cn(
                'flex flex-col items-center justify-center h-14 rounded-2xl transition-all active:scale-95',
                hasEntries ? 'hover:bg-paper-edge' : 'hover:bg-paper-edge/40',
                isToday ? 'bg-warm-taupe/10' : '',
              )}
            >
              <span className={cn(
                'text-sm font-medium leading-none',
                isToday
                  ? 'text-warm-taupe font-bold'
                  : isFuture
                    ? 'text-muted-brown/30'
                    : hasEntries
                      ? 'text-ink-brown'
                      : 'text-muted-brown/55',
              )}>
                {day}
              </span>

              <div className="flex gap-0.5 mt-1.5 h-2 items-center">
                {hasEntries && (
                  dotColors.length > 0 ? (
                    dotColors.map((color, i) => (
                      <span
                        key={i}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                    ))
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-warm-taupe/50" />
                  )
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
