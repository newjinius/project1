import { format, isToday, isYesterday, isSameDay, parseISO } from 'date-fns'
import { ko } from 'date-fns/locale'

export function formatTime(dateString: string): string {
  return format(parseISO(dateString), 'HH:mm')
}

export function formatDate(dateString: string): string {
  const date = parseISO(dateString)
  if (isToday(date)) return '오늘'
  if (isYesterday(date)) return '어제'
  return format(date, 'M월 d일 EEEE', { locale: ko })
}

export function formatFullDate(date: Date): string {
  return format(date, 'yyyy년 M월 d일 EEEE', { locale: ko })
}

export function formatMonthDay(date: Date): string {
  return format(date, 'M월 d일', { locale: ko })
}

export function formatDayOfWeek(date: Date): string {
  return format(date, 'E', { locale: ko })
}

export function formatDayNumber(date: Date): string {
  return format(date, 'd')
}

export function isSameDayAs(a: Date, b: Date): boolean {
  return isSameDay(a, b)
}

export function toDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function getWeekDates(referenceDate: Date): Date[] {
  const day = referenceDate.getDay() // 0=Sun
  const monday = new Date(referenceDate)
  monday.setDate(referenceDate.getDate() - ((day + 6) % 7)) // Monday-based week
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

export function nowInTimezone(timezone: string): Date {
  // Returns a Date object representing "now" with correct local date for given timezone
  const now = new Date()
  const local = new Date(now.toLocaleString('en-US', { timeZone: timezone }))
  return local
}
