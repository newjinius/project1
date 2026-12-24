import { createClient } from '@/lib/supabase/server'
import { getUserId } from '@/lib/supabase/getUserId'
import AppHeader from '@/components/layout/AppHeader'
import SignOutButton from '@/components/settings/SignOutButton'
import DeleteAccountButton from '@/components/settings/DeleteAccountButton'
import PreferencesManager from '@/components/settings/PreferencesManager'
import FontSizeSetting from '@/components/settings/FontSizeSetting'
import { DEFAULT_TIMEZONE } from '@/lib/utils/timezone'

export default async function SettingsPage() {
  const supabase = await createClient()
  const userId = await getUserId(supabase)

  const { data: settings } = await supabase
    .from('user_settings').select('timezone, timeline_sort_order').eq('user_id', userId!).maybeSingle()

  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE
  const sortOrder = (settings?.timeline_sort_order === 'desc' ? 'desc' : 'asc') as 'asc' | 'desc'

  return (
    <>
      <AppHeader />
      <div className="max-w-lg mx-auto w-full px-4 pt-6 pb-8 flex flex-col gap-6">
        {/* 환경 설정 */}
        <section>
          <h2 className="text-xs font-semibold text-muted-brown uppercase tracking-wider mb-2 px-1">
            환경 설정
          </h2>
          <PreferencesManager timezone={timezone} sortOrder={sortOrder} />
          <div className="mt-3">
            <FontSizeSetting />
          </div>
        </section>

        {/* 계정 */}
        <section>
          <h2 className="text-xs font-semibold text-muted-brown uppercase tracking-wider mb-2 px-1">
            계정
          </h2>
          <div className="bg-soft-white rounded-2xl border border-paper-edge divide-y divide-paper-edge/60">
            <SignOutButton />
            <DeleteAccountButton />
          </div>
        </section>
      </div>
    </>
  )
}
