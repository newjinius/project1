import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BottomNavigation from '@/components/layout/BottomNavigation'
import DemoBanner from '@/components/layout/DemoBanner'

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims

  if (!claims?.sub) redirect('/login')

  const isAnonymous = (claims as { is_anonymous?: boolean }).is_anonymous === true

  return (
    <div className="flex flex-col min-h-screen bg-paper-cream">
      {isAnonymous && <DemoBanner />}
      <main className="flex-1 pb-nav">
        {children}
      </main>
      <BottomNavigation />
    </div>
  )
}
