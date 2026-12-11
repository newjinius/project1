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

// §4·§19 회원 탈퇴 — 기록/스티커/연결/첨부 + 계정 전체 삭제
export async function deleteAccount() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // 1) Storage 사진 파일 제거 (DB cascade는 storage.objects를 지우지 않음)
  const { data: atts } = await supabase
    .from('attachments')
    .select('storage_path')
    .eq('user_id', user.id)
  const paths = (atts ?? []).map(a => a.storage_path as string)
  if (paths.length > 0) {
    await supabase.storage.from('entry-photos').remove(paths)
  }

  // 2) 계정 삭제 → 모든 앱 데이터 ON DELETE CASCADE (supabase/delete-account.sql)
  const { error } = await supabase.rpc('delete_own_account')
  if (error) return { error: error.message }

  return { success: true }
}
