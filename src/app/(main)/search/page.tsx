import { createClient } from '@/lib/supabase/server'
import AppHeader from '@/components/layout/AppHeader'
import SearchClient from '@/components/search/SearchClient'
import { mapEntryWithStickers, type EntryWithStickersRaw, type EntryWithStickers } from '@/types'
import { DEFAULT_TIMEZONE } from '@/lib/utils/timezone'

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q } = await searchParams
  const query = (q?.trim() ?? '').substring(0, 200)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Escape LIKE wildcards so literal % and _ in the query don't become wildcards
  const escaped = query.replace(/[\\%_]/g, '\\$&')

  let entries: EntryWithStickers[] = []
  const settingsPromise = supabase
    .from('user_settings')
    .select('timezone')
    .eq('user_id', user!.id)
    .maybeSingle()

  if (query.length >= 1) {
    const [{ data: raw }] = await Promise.all([
      supabase
        .from('entries')
        .select('*, entry_stickers(sticker_id, sticker:stickers(*))')
        .ilike('plain_text', `%${escaped}%`)
        .order('recorded_at', { ascending: false })
        .limit(50),
    ])
    entries = (raw ?? []).map(r => mapEntryWithStickers(r as EntryWithStickersRaw))
  }

  const { data: settings } = await settingsPromise
  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE

  return (
    <>
      <AppHeader />
      <div className="max-w-lg mx-auto w-full px-4 pt-4 pb-24">
        <SearchClient initialQuery={query} entries={entries} timezone={timezone} />
      </div>
    </>
  )
}
