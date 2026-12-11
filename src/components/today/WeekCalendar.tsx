'use client'

import { useRouter } from 'next/navigation'
import { parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getWeekDates, formatDayNumber, formatDayOfWeek, toDateString, isSameDayAs } from '@/lib/utils/date'
import { todayInTimezone } from '@/lib/utils/timezone'
import { cn } from '@/lib/utils/cn'

export default function WeekCalendar({ selectedDateStr, timezone }: { selectedDateStr: string; timezone: string }) {
  const router = useRouter()
  const selectedDate = parseISO(selectedDateStr)
  // today in the user's timezone — consistent with server-side todayInTimezone()
  const today = parseISO(todayInTimezone(timezone))
  const weekDays = getWeekDates(selectedDate)

  const navigate = (offsetDays: number) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + offsetDays)
    router.push(`/today?date=${toDateString(d)}`)
  }

  return (
    <div className="sticky top-14 z-20 bg-paper-cream/95 backdrop-blur-sm border-b border-paper-edge/40">
      <div className="max-w-lg mx-auto w-full px-4 pt-2 pb-1">
        {/* Month + nav */}
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium text-ink-brown">
            {selectedDate.getFullYear()}년 {selectedDate.getMonth() + 1}월
          </span>
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => navigate(-7)}
              className="p-1.5 rounded-lg hover:bg-paper-edge/60 text-muted-brown transition-colors"
              aria-label="이전 주"
            >
              <ChevronLeft size={15} strokeWidth={1.5} />
            </button>
            <button
              onClick={() => router.push('/today')}
              className="px-2 py-0.5 text-[11px] text-muted-brown hover:text-ink-brown hover:bg-paper-edge/60 rounded-lg transition-colors"
            >
              오늘
            </button>
            <button
              onClick={() => navigate(7)}
              className="p-1.5 rounded-lg hover:bg-paper-edge/60 text-muted-brown transition-colors"
              aria-label="다음 주"
            >
              <ChevronRight size={15} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Day strip */}
        <div className="grid grid-cols-7 gap-0.5">
          {weekDays.map(d => {
            const isSelected = isSameDayAs(d, selectedDate)
            const isToday = isSameDayAs(d, today)
            const ds = toDateString(d)
            return (
              <button
                key={ds}
                onClick={() => router.push(`/today?date=${ds}`)}
                className={cn(
                  'flex flex-col items-center py-1.5 rounded-xl transition-colors',
                  isSelected
                    ? 'bg-warm-taupe text-soft-white'
                    : 'hover:bg-paper-edge/40 active:bg-paper-edge/70'
                )}
              >
                <span className={cn(
                  'text-[10px] font-medium',
                  isSelected ? 'text-soft-white/80' : 'text-muted-brown'
                )}>
                  {formatDayOfWeek(d)}
                </span>
                <span className={cn(
                  'text-sm mt-0.5 leading-tight',
                  isSelected
                    ? 'font-semibold text-soft-white'
                    : isToday
                      ? 'font-semibold text-warm-taupe'
                      : 'text-ink-brown'
                )}>
                  {formatDayNumber(d)}
                </span>
                {isToday && !isSelected && (
                  <span className="w-1 h-1 rounded-full bg-warm-taupe mt-0.5" />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
