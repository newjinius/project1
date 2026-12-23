import { createClient } from '@/lib/supabase/server'
import { getUserId } from '@/lib/supabase/getUserId'
import AppHeader from '@/components/layout/AppHeader'
import SearchClient from '@/components/search/SearchClient'
import { mapEntryWithStickers, type EntryWithStickersRaw, type EntryWithStickers, type Sticker } from '@/types'
import { DEFAULT_TIMEZONE, getDayRange } from '@/lib/utils/timezone'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; st?: string; jar?: string; sort?: string; from?: string; to?: string }>
}) {
  const sp = await searchParams
  const query = (sp.q?.trim() ?? '').substring(0, 200)
  const stickerId = sp.st?.trim() || ''
  const jarOnly = sp.jar === '1'
  const sort: 'asc' | 'desc' = sp.sort === 'asc' ? 'asc' : 'desc'
  const from = sp.from && DATE_RE.test(sp.from) ? sp.from : ''
  const to = sp.to && DATE_RE.test(sp.to) ? sp.to : ''

  const supabase = await createClient()
  const userId = await getUserId(supabase)

  // Escape LIKE wildcards so literal % and _ in the query don't become wildcards
  const escaped = query.replace(/[\\%_]/g, '\\$&')

  const [{ data: stickers }, { data: settings }] = await Promise.all([
    supabase.from('stickers').select('*').order('sort_order', { ascending: true }),
    supabase.from('user_settings').select('timezone').eq('user_id', userId!).maybeSingle(),
  ])
  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE

  // A query runs when there's a keyword OR any active filter
  const hasCriteria = query.length >= 1 || !!stickerId || jarOnly || !!from || !!to

  let entries: EntryWithStickers[] = []
  if (hasCriteria) {
    // Inner join when filtering by sticker / jar-only; otherwise left join (to still show stickers)
    const join = stickerId || jarOnly ? 'entry_stickers!inner(sticker_id, sticker:stickers(*))' : 'entry_stickers(sticker_id, sticker:stickers(*))'
    let q = supabase
      .from('entries')
      .select(`*, ${join}`)
      .order('recorded_at', { ascending: sort === 'asc' })
      .limit(100)

    if (query.length >= 1) q = q.ilike('plain_text', `%${escaped}%`)
    if (stickerId) q = q.eq('entry_stickers.sticker_id', stickerId)
    if (from) q = q.gte('recorded_at', getDayRange(from, timezone).start)
    if (to) q = q.lte('recorded_at', getDayRange(to, timezone).end)

    const { data: raw } = await q
    entries = (raw ?? []).map(r => mapEntryWithStickers(r as EntryWithStickersRaw))
  }

  return (
    <>
      <AppHeader />
      <div className="max-w-lg mx-auto w-full px-4 pt-4 pb-24">
        <SearchClient
          initialQuery={query}
          entries={entries}
          allStickers={(stickers as Sticker[]) ?? []}
          activeStickerId={stickerId}
          jarOnly={jarOnly}
          sort={sort}
          from={from}
          to={to}
          timezone={timezone}
        />
      </div>
    </>
  )
}
