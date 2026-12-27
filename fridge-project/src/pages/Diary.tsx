import { useMemo, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useAuth } from '../contexts/AuthContext'
import { cloudGetStockEvents, cloudGetAllLots } from '../lib/cloudDb'
import type { StockLot, StockEvent } from '../db/types'
import IngredientIcon from '../components/IngredientIcon'
import { navImage } from '../lib/feltAssets'
import styles from './Diary.module.css'

function getWeekStart(ts: number): string {
  const d = new Date(ts)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day // Monday-based
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d.toISOString().slice(0, 10)
}

function getMonthStart(): number {
  const d = new Date()
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function formatRelative(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}분 전`
  const hours = Math.floor(diff / 3600000)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(diff / 86400000)
  if (days < 7) return `${days}일 전`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks}주 전`
  return new Date(ts).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })
}

function formatWeekLabel(weekStart: string): string {
  const d = new Date(weekStart)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

export default function DiaryPage() {
  const { user } = useAuth()
  // 로그인(cloud) 시 cloud에서, 비로그인 시 로컬 Dexie에서 읽는다.
  const localEvents = useLiveQuery(() => (user ? Promise.resolve<StockEvent[]>([]) : db.stockEvents.orderBy('timestamp').reverse().toArray()), [user], [])
  const localLots = useLiveQuery(() => (user ? Promise.resolve<StockLot[]>([]) : db.stockLots.toArray()), [user], [])
  const [cloudEvents, setCloudEvents] = useState<StockEvent[]>([])
  const [cloudLots, setCloudLots] = useState<StockLot[]>([])
  useEffect(() => {
    if (!user) return
    cloudGetStockEvents().then(setCloudEvents).catch(() => {})
    cloudGetAllLots().then(setCloudLots).catch(() => {})
  }, [user?.id])
  const allEvents = user ? cloudEvents : (localEvents ?? [])
  const allLots = user ? cloudLots : (localLots ?? [])

  const lotMap = useMemo(() => {
    const m = new Map<string, StockLot>()
    for (const l of allLots) m.set(l.id, l)
    return m
  }, [allLots])

  const monthStart = getMonthStart()

  const stats = useMemo(() => {
    let consumed = 0, discarded = 0, created = 0
    const cookSessions = new Set<string>()
    for (const e of allEvents) {
      if (e.timestamp < monthStart) continue
      if (e.eventType === 'consumed') {
        consumed++
        if (e.recipeId) cookSessions.add(e.transactionId)
      }
      if (e.eventType === 'discarded') discarded++
      if (e.eventType === 'created') created++
    }
    return { consumed, discarded, cooked: cookSessions.size, created }
  }, [allEvents, monthStart])

  const totalStats = useMemo(() => {
    let consumed = 0, discarded = 0
    const cookSessions = new Set<string>()
    for (const e of allEvents) {
      if (e.eventType === 'consumed') {
        consumed++
        if (e.recipeId) cookSessions.add(e.transactionId)
      }
      if (e.eventType === 'discarded') discarded++
    }
    const total = consumed + discarded
    const saveRate = total > 0 ? Math.round((consumed / total) * 100) : null
    return { consumed, discarded, cooked: cookSessions.size, saveRate }
  }, [allEvents])

  // Last 8 weeks bucketed
  const weeklyData = useMemo(() => {
    const now = new Date()
    const weeks: { start: string; consumed: number; discarded: number }[] = []
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i * 7)
      weeks.push({ start: getWeekStart(d.getTime()), consumed: 0, discarded: 0 })
    }
    const weekSet = new Map(weeks.map(w => [w.start, w]))
    for (const e of allEvents) {
      if (e.eventType !== 'consumed' && e.eventType !== 'discarded') continue
      const ws = getWeekStart(e.timestamp)
      const bucket = weekSet.get(ws)
      if (!bucket) continue
      if (e.eventType === 'consumed') bucket.consumed++
      else bucket.discarded++
    }
    return weeks
  }, [allEvents])

  const maxWeekVal = useMemo(
    () => Math.max(1, ...weeklyData.map(w => w.consumed + w.discarded)),
    [weeklyData]
  )

  // Recent activity (consumed + discarded, last 30)
  const recentActivity = useMemo(() => {
    return allEvents
      .filter(e => e.eventType === 'consumed' || e.eventType === 'discarded')
      .slice(0, 30)
  }, [allEvents])

  const hasData = allEvents.length > 0

  return (
    <div className="page">
      <header className="page-header">
        <h1 className={styles.pageTitle}>경영일지</h1>
      </header>

      {!hasData ? (
        <div className={styles.empty}>
          <img src={navImage('diary')} alt="" aria-hidden="true" width={56} height={56} className={styles.emptyIcon} style={{ objectFit: 'contain' }} />
          <p>아직 기록이 없어요</p>
          <p className={styles.emptyHint}>재료를 소비하거나 폐기하면 여기에 통계가 쌓여요</p>
        </div>
      ) : (
        <div className="page-content">

          {/* 이번 달 요약 */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>이번 달</h2>
            <div className={styles.statsGrid}>
              <div className={`${styles.statCard} ${styles.statConsumed}`}>
                <span className={styles.statNum}>{stats.consumed}</span>
                <span className={styles.statLabel}>소비</span>
              </div>
              <div className={`${styles.statCard} ${styles.statDiscarded}`}>
                <span className={styles.statNum}>{stats.discarded}</span>
                <span className={styles.statLabel}>폐기</span>
              </div>
              <div className={`${styles.statCard} ${styles.statCooked}`}>
                <span className={styles.statNum}>{stats.cooked}</span>
                <span className={styles.statLabel}>요리 완료</span>
              </div>
              <div className={`${styles.statCard} ${styles.statCreated}`}>
                <span className={styles.statNum}>{stats.created}</span>
                <span className={styles.statLabel}>신규 등록</span>
              </div>
            </div>
          </section>

          {/* 전체 요약 */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>전체 누적</h2>
            <div className={styles.totalRow}>
              <div className={styles.totalItem}>
                <span className={styles.totalNum}>{totalStats.consumed}</span>
                <span className={styles.totalLabel}>총 소비</span>
              </div>
              <div className={styles.totalDivider} />
              <div className={styles.totalItem}>
                <span className={styles.totalNum}>{totalStats.discarded}</span>
                <span className={styles.totalLabel}>총 폐기</span>
              </div>
              <div className={styles.totalDivider} />
              <div className={styles.totalItem}>
                <span className={styles.totalNum}>{totalStats.cooked}</span>
                <span className={styles.totalLabel}>총 요리</span>
              </div>
              {totalStats.saveRate !== null && (
                <>
                  <div className={styles.totalDivider} />
                  <div className={styles.totalItem}>
                    <span className={`${styles.totalNum} ${styles.totalSaveRate}`}>{totalStats.saveRate}%</span>
                    <span className={styles.totalLabel}>소진율</span>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 주별 차트 */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>주별 현황 (최근 8주)</h2>
            <div className={styles.chart}>
              {weeklyData.map((w, i) => {
                const totalH = ((w.consumed + w.discarded) / maxWeekVal) * 100
                const consumedH = w.consumed + w.discarded > 0
                  ? (w.consumed / (w.consumed + w.discarded)) * totalH
                  : 0
                const discardedH = totalH - consumedH
                const isCurrentWeek = i === weeklyData.length - 1
                return (
                  <div key={w.start} className={styles.chartCol}>
                    <div className={styles.barWrap}>
                      {w.consumed + w.discarded > 0 && (
                        <div className={styles.barStack} style={{ height: `${totalH}%` }}>
                          <div className={styles.barDiscarded} style={{ height: `${discardedH}%` }} />
                          <div className={styles.barConsumed} style={{ height: `${consumedH}%` }} />
                        </div>
                      )}
                    </div>
                    <span className={`${styles.chartLabel} ${isCurrentWeek ? styles.chartLabelCurrent : ''}`}>
                      {formatWeekLabel(w.start)}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className={styles.chartLegend}>
              <span className={styles.legendConsumed}>■ 소비</span>
              <span className={styles.legendDiscarded}>■ 폐기</span>
            </div>
          </section>

          {/* 최근 활동 */}
          {recentActivity.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>최근 활동</h2>
              <div className={styles.activityList}>
                {recentActivity.map(e => {
                  const lot = lotMap.get(e.lotId)
                  const name = lot?.displayName ?? '알 수 없음'
                  const isConsumed = e.eventType === 'consumed'
                  const hasRecipe = isConsumed && !!e.recipeId
                  return (
                    <div key={e.id} className={styles.activityItem}>
                      <IngredientIcon ingredientId={lot?.ingredientId} categoryId={lot?.categoryId} emoji={lot?.icon ?? '📦'} size={22} className={styles.activityIcon} />
                      <div className={styles.activityBody}>
                        <span className={styles.activityName}>{name}</span>
                        <span className={`${styles.activityType} ${isConsumed ? styles.activityTypeConsumed : styles.activityTypeDiscarded}`}>
                          {hasRecipe ? '요리 소비' : isConsumed ? '소비' : '폐기'}
                        </span>
                      </div>
                      <span className={styles.activityTime}>{formatRelative(e.timestamp)}</span>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

        </div>
      )}
    </div>
  )
}
