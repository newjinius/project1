import { createClient } from '@/lib/supabase/server'
import { getUserId } from '@/lib/supabase/getUserId'
import AppHeader from '@/components/layout/AppHeader'
import MonthCalendar from '@/components/past/MonthCalendar'
import { getDayRange, todayInTimezone, dateStrInTimezone, DEFAULT_TIMEZONE } from '@/lib/utils/timezone'
import type { Entry, EntryWithStickers, Sticker } from '@/types'

export type DayData = { count: number; keptCount: number; colors: string[] }

export default async function PastPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const { month: monthParam } = await searchParams

  const supabase = await createClient()
  const userId = await getUserId(supabase)

  const { data: settings } = await supabase
    .from('user_settings')
    .select('timezone')
    .eq('user_id', userId!)
    .maybeSingle()

  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE
  const monthStr = monthParam || todayInTimezone(timezone).substring(0, 7)

  const [year, month] = monthStr.split('-').map(Number)
  const lastDay = new Date(year, month, 0).getDate()
  const { start } = getDayRange(`${monthStr}-01`, timezone)
  const { end } = getDayRange(`${monthStr}-${String(lastDay).padStart(2, '0')}`, timezone)

  // Full entries (no sticker join — avoids inner-join dropping stickerless rows)
  const { data: rawEntries } = await supabase
    .from('entries')
    .select('*')
    .gte('recorded_at', start)
    .lte('recorded_at', end)
    .order('recorded_at', { ascending: true })

  const base = (rawEntries ?? []) as Entry[]
  const entryIds = base.map(e => e.id)

  // Stickers per entry (separate query)
  const stickersByEntry: Record<string, Sticker[]> = {}
  if (entryIds.length > 0) {
    const { data: links } = await supabase
      .from('entry_stickers')
      .select('entry_id, sticker:stickers(*)')
      .in('entry_id', entryIds)
    const rows = (links ?? []) as unknown as Array<{ entry_id: string; sticker: Sticker | null }>
    for (const row of rows) {
      if (!row.sticker) continue
      ;(stickersByEntry[row.entry_id] ??= []).push(row.sticker)
    }
  }

  const entries: EntryWithStickers[] = base.map(e => ({ ...e, stickers: stickersByEntry[e.id] ?? [] }))

  // Group by local date in the user's timezone
  const dayMap: Record<string, DayData> = {}
  const entriesByDate: Record<string, EntryWithStickers[]> = {}
  for (const entry of entries) {
    const d = dateStrInTimezone(entry.recorded_at, timezone)
    if (!dayMap[d]) dayMap[d] = { count: 0, keptCount: 0, colors: [] }
    dayMap[d].count++
    if (entry.stickers.length > 0) {
      dayMap[d].keptCount++
      dayMap[d].colors.push(...entry.stickers.map(s => s.color))
    }
    ;(entriesByDate[d] ??= []).push(entry)
  }

  const todayStr = todayInTimezone(timezone)

  return (
    <>
      <AppHeader />
      <div className="max-w-lg mx-auto w-full pb-24">
        <MonthCalendar
          monthStr={monthStr}
          dayMap={dayMap}
          entriesByDate={entriesByDate}
          todayStr={todayStr}
          timezone={timezone}
        />
      </div>
    </>
  )
}
