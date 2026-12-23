import { createClient } from '@/lib/supabase/server'
import { getUserId } from '@/lib/supabase/getUserId'
import AppHeader from '@/components/layout/AppHeader'
import JarScene from '@/components/jar/JarScene'
import { mapEntryWithStickers, type EntryWithStickersRaw, type Sticker } from '@/types'
import { DEFAULT_TIMEZONE } from '@/lib/utils/timezone'

export default async function JarPage() {
  const supabase = await createClient()
  const userId = await getUserId(supabase)

  const [{ data: rawEntries }, { data: stickers }, { data: settings }] = await Promise.all([
    // Only entries that have at least one sticker (!inner = inner join)
    supabase
      .from('entries')
      .select('*, entry_stickers!inner(sticker_id, sticker:stickers(*))')
      .order('recorded_at', { ascending: false }),
    supabase.from('stickers').select('*').order('sort_order', { ascending: true }),
    supabase.from('user_settings').select('timezone').eq('user_id', userId!).maybeSingle(),
  ])

  const entries = (rawEntries ?? []).map(r => mapEntryWithStickers(r as EntryWithStickersRaw))
  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE

  return (
    <>
      <AppHeader />
      <div className="max-w-lg mx-auto w-full px-4 pt-8 pb-24 flex flex-col items-center min-h-[calc(100vh-56px)]">
        <JarScene entries={entries} allStickers={(stickers as Sticker[]) ?? []} timezone={timezone} />
      </div>
    </>
  )
}
