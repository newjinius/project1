'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

type SettingsPatch = {
  timezone?: string
  timeline_sort_order?: 'asc' | 'desc'
}

export async function updateSettings(patch: SettingsPatch) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // upsert — row is auto-created on signup, but guard in case it's missing
  const { error } = await supabase
    .from('user_settings')
    .upsert({ user_id: user.id, ...patch }, { onConflict: 'user_id' })

  if (error) return { error: error.message }

  revalidatePath('/today')
  revalidatePath('/past')
  revalidatePath('/settings')
  return { success: true }
}
