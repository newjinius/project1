'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function createSticker(name: string, iconKey: string, color: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: existing } = await supabase
    .from('stickers')
    .select('sort_order')
    .eq('user_id', user.id)
    .order('sort_order', { ascending: false })
    .limit(1)

  const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1

  const { data, error } = await supabase.from('stickers').insert({
    user_id: user.id,
    name: name.trim(),
    icon_key: iconKey,
    color,
    sort_order: nextOrder,
  }).select().single()

  if (error) return { error: error.message }
  revalidatePath('/today')
  revalidatePath('/settings')
  return { success: true, sticker: data }
}

export async function updateSticker(id: string, patch: { name?: string; icon_key?: string; color?: string }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const clean: Record<string, string> = {}
  if (patch.name !== undefined) clean.name = patch.name.trim()
  if (patch.icon_key !== undefined) clean.icon_key = patch.icon_key
  if (patch.color !== undefined) clean.color = patch.color

  const { error } = await supabase.from('stickers').update(clean).eq('id', id).eq('user_id', user.id)
  if (error) return { error: error.message }
  revalidatePath('/today'); revalidatePath('/jar'); revalidatePath('/past'); revalidatePath('/search')
  return { success: true }
}

export async function reorderStickers(orderedIds: string[]) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  await Promise.all(orderedIds.map((id, i) =>
    supabase.from('stickers').update({ sort_order: i * 10 }).eq('id', id).eq('user_id', user.id),
  ))
  revalidatePath('/today'); revalidatePath('/jar')
  return { success: true }
}

export async function deleteSticker(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase
    .from('stickers')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/today')
  revalidatePath('/settings')
  return { success: true }
}

export async function addEntrySticker(entryId: string, stickerId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase.from('entry_stickers').insert({
    entry_id: entryId,
    sticker_id: stickerId,
    user_id: user.id,
  })

  if (error) return { error: error.message }
  revalidatePath('/today')
  revalidatePath('/past')
  revalidatePath('/jar')
  return { success: true }
}

export async function removeEntrySticker(entryId: string, stickerId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase
    .from('entry_stickers')
    .delete()
    .eq('entry_id', entryId)
    .eq('sticker_id', stickerId)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/today')
  revalidatePath('/past')
  revalidatePath('/jar')
  return { success: true }
}
