'use client'

import { parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getWeekDates, formatDayNumber, formatDayOfWeek, toDateString, isSameDayAs } from '@/lib/utils/date'
import { todayInTimezone } from '@/lib/utils/timezone'
import { cn } from '@/lib/utils/cn'

interface Props {
  selectedDateStr: string
  timezone: string
  onSelectDate: (dateStr: string) => void
  loading?: boolean
  // 날짜별 기록 요약(점 표시용) — 지난날 월간 캘린더와 동일 디자인 언어
  dayMap?: Record<string, { count: number; colors: string[] }>
}

export default function WeekCalendar({ selectedDateStr, timezone, onSelectDate, loading, dayMap }: Props) {
  const selectedDate = parseISO(selectedDateStr)
  // today in the user's timezone — consistent with server-side todayInTimezone()
  const todayStr = todayInTimezone(timezone)
  const today = parseISO(todayStr)
  const weekDays = getWeekDates(selectedDate)
  const weekSpansMonths = weekDays[0].getMonth() !== weekDays[6].getMonth()
  const isToday = isSameDayAs(selectedDate, today)
  const showTodayBtn = !isToday
  const isPast = selectedDateStr < todayStr

  const shiftWeek = (offsetDays: number) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + offsetDays)
    onSelectDate(toDateString(d))
  }

  return (
    <div className="sticky top-14 z-20 bg-paper-cream/95 backdrop-blur-sm border-b border-paper-edge/40">
      <div className="max-w-lg mx-auto w-full px-4 pt-2 pb-1.5">
        {/* Row 1: 월 타이틀 + 오늘로 */}
        <div className="flex items-center justify-between mb-1.5 h-6">
          {isToday ? (
            <span className="text-sm font-medium text-ink-brown">
              {selectedDate.getFullYear()}년 {selectedDate.getMonth() + 1}월
            </span>
          ) : (
            // 과거/미래 날짜를 보는 중임을 명확히 (하단 네비 '오늘' 탭과의 괴리 보완)
            <span className="flex items-baseline gap-1.5">
              <span className="text-sm font-semibold text-ink-brown">
                {selectedDate.getMonth() + 1}월 {formatDayNumber(selectedDate)}일 ({formatDayOfWeek(selectedDate)})
              </span>
              <span className="text-[10px] text-muted-brown">{isPast ? '지난 기록' : '예정'}</span>
            </span>
          )}
          {showTodayBtn && (
            <button
              onClick={() => onSelectDate(todayStr)}
              className="text-[11px] font-medium text-warm-taupe border border-warm-taupe/40 rounded-full px-2.5 py-0.5 hover:bg-warm-taupe hover:text-soft-white transition-colors"
            >
              오늘로
            </button>
          )}
        </div>

        {/* Row 2: ‹ 요일 strip › — 화살표가 strip 양옆 → 주차 이동임이 명확 */}
        <div className={cn('flex items-center gap-1 transition-opacity', loading && 'opacity-60')}>
          <button
            onClick={() => shiftWeek(-7)}
            className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg hover:bg-paper-edge/60 text-muted-brown transition-colors"
            aria-label="이전 주"
          >
            <ChevronLeft size={18} strokeWidth={1.5} />
          </button>

          <div className="grid grid-cols-7 gap-0.5 flex-1">
            {weekDays.map((d, i) => {
              const isSelected = isSameDayAs(d, selectedDate)
              const isToday = isSameDayAs(d, today)
              const ds = toDateString(d)
              // 주가 두 달(또는 두 해)에 걸치면 월 시작 지점에 월 라벨 → 날짜 혼동 방지
              const startsMonth = i === 0 || d.getDate() === 1
              const data = dayMap?.[ds]
              const hasEntries = !!data?.count
              const dots = data ? [...new Set(data.colors)].filter(Boolean).slice(0, 3) : []
              return (
                <button
                  key={ds}
                  onClick={() => onSelectDate(ds)}
                  className={cn(
                    'flex flex-col items-center py-1.5 rounded-xl transition-colors',
                    isSelected
                      ? 'bg-warm-taupe text-soft-white'
                      : 'hover:bg-paper-edge/40 active:bg-paper-edge/70'
                  )}
                >
                  {weekSpansMonths && (
                    <span className={cn(
                      'h-3 text-[9px] font-semibold leading-none',
                      isSelected ? 'text-soft-white/85' : 'text-warm-taupe',
                    )}>
                      {startsMonth ? `${d.getMonth() + 1}월` : ''}
                    </span>
                  )}
                  <span className={cn(
                    'text-[11px] font-medium',
                    isSelected ? 'text-soft-white/90' : 'text-muted-brown'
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
                  {/* 기록 존재 점 — 스티커색(최대3) 또는 무스티커 중립점. 지난날 캘린더와 동일 규칙 */}
                  <div className="flex gap-0.5 mt-1 h-1.5 items-center">
                    {hasEntries && (
                      dots.length > 0
                        ? dots.map((c, di) => (
                            <span key={di} className="w-1 h-1 rounded-full"
                              style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.92)' : c }} />
                          ))
                        : <span className="w-1 h-1 rounded-full"
                            style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.85)' : 'var(--color-muted-brown)' }} />
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          <button
            onClick={() => shiftWeek(7)}
            className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg hover:bg-paper-edge/60 text-muted-brown transition-colors"
            aria-label="다음 주"
          >
            <ChevronRight size={18} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  )
}
