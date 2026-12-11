import { createClient } from '@/lib/supabase/server'
import AppHeader from '@/components/layout/AppHeader'
import MonthCalendar from '@/components/past/MonthCalendar'
import { getDayRange, todayInTimezone, dateStrInTimezone, DEFAULT_TIMEZONE } from '@/lib/utils/timezone'

type DayData = { count: number; colors: string[] }

export default async function PastPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const { month: monthParam } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: settings } = await supabase
    .from('user_settings')
    .select('timezone')
    .eq('user_id', user!.id)
    .maybeSingle()

  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE

  const monthStr = monthParam || todayInTimezone(timezone).substring(0, 7)

  // Month range in the user's timezone: first day 00:00 → last day 23:59
  const [year, month] = monthStr.split('-').map(Number)
  const lastDay = new Date(year, month, 0).getDate()
  const { start } = getDayRange(`${monthStr}-01`, timezone)
  const { end } = getDayRange(`${monthStr}-${String(lastDay).padStart(2, '0')}`, timezone)

  // Fetch entries WITHOUT a sticker join — a nested embed acts like an inner
  // join and drops entries that have no sticker, so stickerless days wouldn't
  // show a dot. Sticker colors are fetched separately below.
  const { data: rawEntries } = await supabase
    .from('entries')
    .select('id, recorded_at')
    .gte('recorded_at', start)
    .lte('recorded_at', end)

  const entryIds = (rawEntries ?? []).map(e => e.id)

  // Sticker colors per entry (only for entries in range)
  const colorByEntry: Record<string, string[]> = {}
  if (entryIds.length > 0) {
    const { data: links } = await supabase
      .from('entry_stickers')
      .select('entry_id, sticker:stickers(color)')
      .in('entry_id', entryIds)
    const rows = (links ?? []) as unknown as Array<{ entry_id: string; sticker: { color: string } | null }>
    for (const row of rows) {
      const c = row.sticker?.color
      if (!c) continue
      ;(colorByEntry[row.entry_id] ??= []).push(c)
    }
  }

  // Group by local date in the user's timezone
  const dayMap: Record<string, DayData> = {}
  for (const entry of rawEntries ?? []) {
    const localDate = dateStrInTimezone(entry.recorded_at, timezone)
    if (!dayMap[localDate]) dayMap[localDate] = { count: 0, colors: [] }
    dayMap[localDate].count++
    dayMap[localDate].colors.push(...(colorByEntry[entry.id] ?? []))
  }

  const todayStr = todayInTimezone(timezone)

  return (
    <>
      <AppHeader />
      <div className="max-w-lg mx-auto w-full pb-24">
        <MonthCalendar monthStr={monthStr} dayMap={dayMap} todayStr={todayStr} />
      </div>
    </>
  )
}
