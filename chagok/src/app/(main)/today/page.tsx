import { createClient } from '@/lib/supabase/server'
import { getUserId } from '@/lib/supabase/getUserId'
import AppHeader from '@/components/layout/AppHeader'
import TodayView from '@/components/today/TodayView'
import FontSizeToggle from '@/components/today/FontSizeToggle'
import { mapEntryWithStickers, type EntryWithStickersRaw, type Sticker } from '@/types'
import { getDayRange, todayInTimezone, DEFAULT_TIMEZONE } from '@/lib/utils/timezone'
import { withAttachments } from '@/lib/supabase/withAttachments'

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; focus?: string }>
}) {
  const { date: dateParam, focus: focusParam } = await searchParams

  const supabase = await createClient()
  const userId = await getUserId(supabase)

  const { data: settings } = await supabase
    .from('user_settings')
    .select('timezone, timeline_sort_order')
    .eq('user_id', userId!)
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
      <AppHeader right={<FontSizeToggle />} />
      <TodayView
        initialEntries={entries}
        allStickers={(stickers as Sticker[]) ?? []}
        initialDateStr={dateStr}
        timezone={timezone}
        userId={userId!}
        ascending={ascending}
        initialFocusId={focusParam}
      />
    </>
  )
}
