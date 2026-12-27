import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect, useState, Component, type ReactNode } from 'react'
import TabBar from './components/layout/TabBar'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { supabase } from './lib/supabase'
import { db } from './db'
import { migrateLocalToCloud, seedDefaultCategories } from './lib/cloudDb'

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null }
  static getDerivedStateFromError(e: Error) { return { error: e } }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: 'monospace', whiteSpace: 'pre-wrap', background: '#fff0f0', color: '#c00', minHeight: '100dvh' }}>
          <strong>오류 발생:</strong>{'\n'}
          {(this.state.error as Error).message}{'\n\n'}
          {(this.state.error as Error).stack}
        </div>
      )
    }
    return this.props.children
  }
}

import HomePage from './pages/Home'
import BasketPage from './pages/Basket'
import RecipePage from './pages/Recipe'
import DiaryPage from './pages/Diary'
import StorageSettingsPage from './pages/StorageSettings'
import StorageManagePage from './pages/StorageManage'
import CompartmentPage from './pages/Compartment'
import AddStockPage from './pages/AddStock'
import EditStockPage from './pages/EditStock'
import SettingsPage from './pages/Settings'
import LoginPage from './pages/Login'
import DemoPage from './pages/Demo'
import DemoBanner from './components/DemoBanner'
import UserRecipeFormPage from './pages/UserRecipeForm'
import { runAutoPriorityUpgrade, runIngredientIdBackfill } from './hooks/useStockLots'
import styles from './App.module.css'

function MigrationModal({ userId, onDone }: { userId: string; onDone: () => void }) {
  const [migrating, setMigrating] = useState(false)

  async function handleMigrate() {
    setMigrating(true)
    try {
      const [storages, compartments, categories, stockLots, basketEntries, userRecipes, stockEvents, settings] = await Promise.all([
        db.storages.toArray(),
        db.compartments.toArray(),
        db.categories.toArray(),
        db.stockLots.toArray(),
        db.basketEntries.toArray(),
        db.userRecipes.toArray(),
        db.stockEvents.toArray(),
        db.settings.get(1),
      ])
      await migrateLocalToCloud(userId, {
        storages, compartments, categories, stockLots, basketEntries,
        userRecipes, stockEvents, favoriteRecipeIds: settings?.favoriteRecipeIds ?? [],
      })
      onDone()
    } catch {
      setMigrating(false)
    }
  }

  async function handleSkip() {
    await seedDefaultCategories(userId)
    onDone()
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        <p className={styles.modalTitle}>기존 데이터 가져오기</p>
        <p className={styles.modalBody}>이 기기에 저장된 데이터를 계정으로 옮길까요?</p>
        <div className={styles.modalActions}>
          <button className={styles.modalPrimary} onClick={handleMigrate} disabled={migrating}>
            {migrating ? '이전 중…' : '가져오기'}
          </button>
          <button className={styles.modalSecondary} onClick={handleSkip} disabled={migrating}>
            건너뛰기
          </button>
        </div>
      </div>
    </div>
  )
}

function AppInner() {
  const { user, loading } = useAuth()
  const [showMigration, setShowMigration] = useState(false)
  const [migrationChecked, setMigrationChecked] = useState(false)

  useEffect(() => {
    runAutoPriorityUpgrade()
    runIngredientIdBackfill()
  }, [])

  // 데모(익명) 모드: 하단 배너가 콘텐츠를 가리지 않도록 전역 여백 플래그
  useEffect(() => {
    document.body.classList.toggle('demo-mode', Boolean(user?.is_anonymous))
    return () => document.body.classList.remove('demo-mode')
  }, [user?.is_anonymous])

  /* Check if migration should be offered on first login */
  useEffect(() => {
    if (!user || user.is_anonymous || migrationChecked) return
    setMigrationChecked(true)
    ;(async () => {
      const { count: cloudCount } = await supabase
        .from('fridge_storages').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
      const localCount = await db.storages.count()
      if ((cloudCount ?? 0) === 0 && localCount > 0) setShowMigration(true)
      else if ((cloudCount ?? 0) === 0) {
        // New user with no local data — just seed categories
        await seedDefaultCategories(user.id)
      }
    })()
  }, [user, migrationChecked])

  if (loading) return null

  return (
    <ErrorBoundary>
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/" element={<HomePage />} />
          <Route path="/basket" element={<BasketPage />} />
          <Route path="/recipe" element={<RecipePage />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/storage/manage" element={<StorageManagePage />} />
          <Route path="/storage/new" element={<StorageSettingsPage />} />
          <Route path="/storage/:storageId/edit" element={<StorageSettingsPage />} />
          <Route path="/storage/:storageId/compartment/:compartmentId" element={<CompartmentPage />} />
          <Route path="/stock/add" element={<AddStockPage />} />
          <Route path="/stock/:lotId/edit" element={<EditStockPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/recipe/new" element={<UserRecipeFormPage />} />
          <Route path="/recipe/user/:id" element={<UserRecipeFormPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <TabBar />
        {user?.is_anonymous && <DemoBanner />}
        {showMigration && user && !user.is_anonymous && (
          <MigrationModal userId={user.id} onDone={() => setShowMigration(false)} />
        )}
      </div>
    </ErrorBoundary>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  )
}
