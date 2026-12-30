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

// §5 기존 기록의 첨부 사진 편집(추가/삭제/교체/순서).
// keep: 유지할 기존 첨부(id + 새 정렬), add: 새로 업로드된 항목.
// 안전: 신규 insert를 먼저 수행하고(실패 시 기존 보존) 그 다음 유지 항목 정렬 갱신·제거를 처리.
// 소유권: 모든 쿼리에 user_id 필터 + entry 소유 확인.
export async function updateEntryPhotos(
  entryId: string,
  keep: { id: string; sortOrder: number }[],
  add: { storagePath: string; width: number; height: number; byteSize: number; sortOrder: number }[],
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // 대상 기록 소유권 확인
  const { data: entry } = await supabase
    .from('entries').select('id').eq('id', entryId).eq('user_id', user.id).maybeSingle()
  if (!entry) return { error: 'Not found' }

  // 현재 첨부 조회(소유자 한정)
  const { data: current } = await supabase
    .from('attachments').select('id, storage_path').eq('entry_id', entryId).eq('user_id', user.id)
  const keepIds = new Set(keep.map(k => k.id))
  const toDelete = (current ?? []).filter(a => !keepIds.has(a.id as string))

  // 1) 신규 먼저 insert — 실패하면 기존 첨부는 그대로 유지
  if (add.length > 0) {
    const { error: insErr } = await supabase.from('attachments').insert(
      add.map(it => ({
        entry_id: entryId, user_id: user.id, storage_path: it.storagePath,
        width: it.width, height: it.height, byte_size: it.byteSize, sort_order: it.sortOrder,
      })),
    )
    if (insErr) return { error: insErr.message }
  }

  // 2) 유지 항목 정렬 갱신
  for (const k of keep) {
    await supabase.from('attachments').update({ sort_order: k.sortOrder }).eq('id', k.id).eq('user_id', user.id)
  }

  // 3) 제거(스토리지 파일 + row) — 소유권 검증된 항목만
  if (toDelete.length > 0) {
    const paths = toDelete.map(a => a.storage_path as string)
    await supabase.storage.from('entry-photos').remove(paths)
    await supabase.from('attachments')
      .delete().in('id', toDelete.map(a => a.id as string)).eq('user_id', user.id)
  }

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
