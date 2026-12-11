import type { SupabaseClient } from '@supabase/supabase-js'
import type { EntryWithStickers, Attachment, AttachmentWithUrl } from '@/types'

const SIGNED_URL_TTL = 60 * 60 // 1h

/**
 * Attach signed photo URLs to entries. Private bucket → each path is signed.
 * Mutates nothing; returns a new array.
 */
export async function withAttachments(
  supabase: SupabaseClient,
  entries: EntryWithStickers[],
): Promise<EntryWithStickers[]> {
  const ids = entries.map(e => e.id)
  if (ids.length === 0) return entries

  const { data: atts } = await supabase
    .from('attachments')
    .select('*')
    .in('entry_id', ids)
    .order('sort_order', { ascending: true })

  const rows = (atts ?? []) as Attachment[]
  if (rows.length === 0) return entries

  const paths = rows.map(a => a.storage_path)
  const { data: signed } = await supabase.storage.from('entry-photos').createSignedUrls(paths, SIGNED_URL_TTL)
  const urlByPath: Record<string, string> = {}
  for (const s of signed ?? []) {
    if (s.signedUrl && s.path) urlByPath[s.path] = s.signedUrl
  }

  const byEntry: Record<string, AttachmentWithUrl[]> = {}
  for (const a of rows) {
    const url = urlByPath[a.storage_path]
    if (!url) continue
    ;(byEntry[a.entry_id] ??= []).push({ ...a, url })
  }

  return entries.map(e => ({ ...e, attachments: byEntry[e.id] ?? [] }))
}
