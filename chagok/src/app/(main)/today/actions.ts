'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// Entries surface on every data page — revalidate all of them on any mutation.
function revalidateEntryViews() {
  revalidatePath('/today')
  revalidatePath('/past')
  revalidatePath('/jar')
  revalidatePath('/search')
}

function toTiptapDoc(text: string) {
  return {
    type: 'doc',
    content: text.split('\n').map(line => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  }
}

export async function createEntry(
  text: string,
  recordedAt: string,
  timezone: string,
  contentJson?: object, // rich Tiptap doc from the expanded editor; falls back to plain text
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data, error } = await supabase.from('entries').insert({
    user_id: user.id,
    content: contentJson ?? toTiptapDoc(text),
    plain_text: text,
    recorded_at: recordedAt,
    recorded_timezone: timezone,
  }).select('id').single()

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true, id: data.id as string }
}

export async function createAttachment(
  entryId: string,
  storagePath: string,
  width: number,
  height: number,
  byteSize: number,
  sortOrder = 0,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase.from('attachments').insert({
    entry_id: entryId,
    user_id: user.id,
    storage_path: storagePath,
    width,
    height,
    byte_size: byteSize,
    sort_order: sortOrder,
  })

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true }
}

// 여러 첨부를 한 번에 insert (getUser 1회 + insert 1회) — 사진 N장 업로드 시 왕복 축소
export async function createAttachments(
  entryId: string,
  items: { storagePath: string; width: number; height: number; byteSize: number; sortOrder: number }[],
) {
  if (items.length === 0) return { success: true }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase.from('attachments').insert(
    items.map(it => ({
      entry_id: entryId,
      user_id: user.id,
      storage_path: it.storagePath,
      width: it.width,
      height: it.height,
      byte_size: it.byteSize,
      sort_order: it.sortOrder,
    })),
  )

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true }
}

export async function deleteEntry(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // 첨부 사진의 Storage 파일 정리 (DB row는 FK CASCADE로 함께 삭제됨)
  const { data: atts } = await supabase
    .from('attachments')
    .select('storage_path')
    .eq('entry_id', id)
    .eq('user_id', user.id)
  const paths = (atts ?? []).map(a => a.storage_path as string)
  if (paths.length > 0) {
    await supabase.storage.from('entry-photos').remove(paths)
  }

  const { error } = await supabase
    .from('entries')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true }
}

// §5 기록 날짜·시간 변경. recordedAt만 수정하며 createdAt은 보존(§18).
export async function updateEntryRecordedAt(id: string, recordedAt: string, timezone: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase
    .from('entries')
    .update({ recorded_at: recordedAt, recorded_timezone: timezone })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true }
}

export async function updateEntry(id: string, text: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase
    .from('entries')
    .update({ content: toTiptapDoc(text), plain_text: text })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true }
}
