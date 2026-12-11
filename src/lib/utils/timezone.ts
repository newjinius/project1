// Timezone-aware date helpers.
// Avoids hardcoded KST (+09:00) so entries land in the correct local day
// for whichever timezone the user picked in settings.

export const SUPPORTED_TIMEZONES = [
  { value: 'Asia/Seoul',          label: '서울 (KST)' },
  { value: 'Asia/Tokyo',          label: '도쿄 (JST)' },
  { value: 'Asia/Shanghai',       label: '상하이 (CST)' },
  { value: 'Asia/Singapore',      label: '싱가포르 (SGT)' },
  { value: 'Asia/Kolkata',        label: '인도 (IST)' },
  { value: 'Europe/London',       label: '런던 (GMT/BST)' },
  { value: 'Europe/Paris',        label: '파리 (CET/CEST)' },
  { value: 'America/New_York',    label: '뉴욕 (ET)' },
  { value: 'America/Los_Angeles', label: '로스앤젤레스 (PT)' },
  { value: 'Australia/Sydney',    label: '시드니 (AET)' },
  { value: 'UTC',                 label: 'UTC' },
] as const

export const DEFAULT_TIMEZONE = 'Asia/Seoul'

/**
 * Offset of `timeZone` from UTC in minutes at the given instant.
 * Positive = ahead of UTC (e.g. Asia/Seoul => 540). Accounts for DST.
 */
export function getTimezoneOffsetMinutes(timeZone: string, date: Date = new Date()): number {
  const utc = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }))
  const local = new Date(date.toLocaleString('en-US', { timeZone }))
  return Math.round((local.getTime() - utc.getTime()) / 60000)
}

/** Offset string like "+09:00" / "-05:00" for a timezone on a given date. */
export function tzOffsetString(timeZone: string, date: Date): string {
  const min = getTimezoneOffsetMinutes(timeZone, date)
  const sign = min >= 0 ? '+' : '-'
  const abs = Math.abs(min)
  const hh = String(Math.floor(abs / 60)).padStart(2, '0')
  const mm = String(abs % 60).padStart(2, '0')
  return `${sign}${hh}:${mm}`
}

/** Today's date (YYYY-MM-DD) in the given timezone. */
export function todayInTimezone(timeZone: string): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/**
 * UTC ISO range [start, end] covering the full local day `localDateStr`
 * (YYYY-MM-DD) in the given timezone.
 */
export function getDayRange(localDateStr: string, timeZone: string): { start: string; end: string } {
  // offset at local noon avoids DST edge ambiguity at midnight
  const noon = new Date(`${localDateStr}T12:00:00Z`)
  const off = tzOffsetString(timeZone, noon)
  return {
    start: new Date(`${localDateStr}T00:00:00.000${off}`).toISOString(),
    end: new Date(`${localDateStr}T23:59:59.999${off}`).toISOString(),
  }
}

/** ISO string for `localDateStr` at local noon in the given timezone. */
export function localNoonISO(localDateStr: string, timeZone: string): string {
  return localTimeISO(localDateStr, '12:00', timeZone)
}

/** ISO string for `localDateStr` at local `HH:mm` in the given timezone. */
export function localTimeISO(localDateStr: string, timeHHmm: string, timeZone: string): string {
  const noon = new Date(`${localDateStr}T12:00:00Z`)
  const off = tzOffsetString(timeZone, noon)
  return new Date(`${localDateStr}T${timeHHmm}:00.000${off}`).toISOString()
}

/** Group a local date string from a UTC ISO timestamp, in the given timezone. */
export function dateStrInTimezone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso))
}

// Timezone-fixed display formatters.
// Use these (not date-fns format) wherever a timestamp is rendered, so SSR
// (UTC on Vercel) and client (user's browser) produce identical text — avoids
// React hydration mismatch (#418).

/** "01:27" — 24h time in the given timezone. */
export function formatTimeInTimezone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso))
}

/** "2026년 12월 11일 금요일" in the given timezone. */
export function formatFullDateInTimezone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date(iso))
}
