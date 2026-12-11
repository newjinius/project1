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

  const { error } = await supabase.from('entries').insert({
    user_id: user.id,
    content: contentJson ?? toTiptapDoc(text),
    plain_text: text,
    recorded_at: recordedAt,
    recorded_timezone: timezone,
  })

  if (error) return { error: error.message }
  revalidateEntryViews()
  return { success: true }
}

export async function deleteEntry(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase
    .from('entries')
    .delete()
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
