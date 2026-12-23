import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getUserId } from '@/lib/supabase/getUserId'
import BottomNavigation from '@/components/layout/BottomNavigation'

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const userId = await getUserId(supabase)

  if (!userId) redirect('/login')

  return (
    <div className="flex flex-col min-h-screen bg-paper-cream">
      <main className="flex-1 pb-nav">
        {children}
      </main>
      <BottomNavigation />
    </div>
  )
}
