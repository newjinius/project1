import { createClient } from '@/lib/supabase/server'
import AppHeader from '@/components/layout/AppHeader'
import WeekCalendar from '@/components/today/WeekCalendar'
import TodayClient from '@/components/today/TodayClient'
import { mapEntryWithStickers, type EntryWithStickersRaw, type Sticker } from '@/types'
import { getDayRange, todayInTimezone, DEFAULT_TIMEZONE } from '@/lib/utils/timezone'
import { withAttachments } from '@/lib/supabase/withAttachments'

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const { date: dateParam } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: settings } = await supabase
    .from('user_settings')
    .select('timezone, timeline_sort_order')
    .eq('user_id', user!.id)
    .maybeSingle()

  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE
  const ascending = settings?.timeline_sort_order !== 'desc'

  const dateStr = dateParam || todayInTimezone(timezone)
  const { start, end } = getDayRange(dateStr, timezone)

  const [{ data: rawEntries }, { data: stickers }] = await Promise.all([
    supabase
      .from('entries')
      .select('*, entry_stickers(sticker_id, sticker:stickers(*))')
      .gte('recorded_at', start)
      .lte('recorded_at', end)
      .order('recorded_at', { ascending }),
    supabase
      .from('stickers')
      .select('*')
      .order('sort_order', { ascending: true }),
  ])

  const entriesBase = (rawEntries ?? []).map(r => mapEntryWithStickers(r as EntryWithStickersRaw))
  const entries = await withAttachments(supabase, entriesBase)

  return (
    <>
      <AppHeader />
      <WeekCalendar selectedDateStr={dateStr} timezone={timezone} />
      <div
        className="max-w-lg mx-auto w-full px-4 pt-3"
        style={{ paddingBottom: 'calc(var(--composer-height, 96px) + 12px)' }}
      >
        <TodayClient
          entries={entries}
          allStickers={(stickers as Sticker[]) ?? []}
          selectedDateStr={dateStr}
          timezone={timezone}
          userId={user!.id}
        />
      </div>
    </>
  )
}
