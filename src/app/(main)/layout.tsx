import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BottomNavigation from '@/components/layout/BottomNavigation'

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  return (
    <div className="flex flex-col min-h-screen bg-paper-cream">
      <main className="flex-1 pb-nav">
        {children}
      </main>
      <BottomNavigation />
    </div>
  )
}
