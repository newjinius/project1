import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../db'
import { supabase } from '../lib/supabase'
import {
  cloudGetStockLots, cloudGetStockLot, cloudAddStockLot,
  cloudUpdateStockLot, cloudConsumeStockLot, cloudDiscardStockLot,
  cloudReorderLots, cloudChangePriority, cloudRunAutoPriorityUpgrade,
  cloudDeleteStockLot, cloudRestoreLot,
} from '../lib/cloudDb'
import { useAuth } from '../contexts/AuthContext'
import type { StockLot, PriorityLevel, StockStatus } from '../db/types'
import { nanoid } from '../utils/nanoid'
import { getDaysRemaining } from '../utils/date'
import { findIngredientByName } from './useIngredients'

// cloud 재고 목록 캐시(compartmentId별) + 변경 구독자.
// 재마운트 시 이전 데이터 즉시 표시(빈 화면 깜빡임 방지) + mutation 후 전 구독자 즉시 갱신.
const lotsListCache = new Map<string, StockLot[]>()
const lotsListeners = new Set<() => void>()
function notifyLotsChanged() { for (const fn of lotsListeners) fn() }
// addStockLot 등에서 낙관적 반영에 사용
function cacheUpsertLot(lot: StockLot) {
  for (const key of [lot.compartmentId, 'all']) {
    const cur = lotsListCache.get(key)
    if (cur && !cur.some(l => l.id === lot.id)) lotsListCache.set(key, [...cur, lot])
  }
}

export function useStockLots(compartmentId?: string): StockLot[] {
  const { user } = useAuth()
  const key = compartmentId ?? 'all'
  const local = useLiveQuery(
    () => compartmentId
      ? db.stockLots.where('compartmentId').equals(compartmentId).and(l => l.status === 'active').sortBy('sortOrder')
      : db.stockLots.where('status').equals('active').sortBy('sortOrder'),
    [compartmentId], []
  )
  const [cloud, setCloud] = useState<StockLot[]>(() => lotsListCache.get(key) ?? [])

  useEffect(() => {
    if (!user) return
    // 재마운트 즉시 캐시값으로(깜빡임 방지) 교체 후 최신 조회
    setCloud(lotsListCache.get(key) ?? [])
    const refetch = () => cloudGetStockLots(compartmentId)
      .then(d => { lotsListCache.set(key, d); setCloud(d) })
      .catch(() => setTimeout(refetch, 1000))
    refetch()
    lotsListeners.add(refetch)
    const ch = supabase.channel(`stocklots:${user.id}:${key}:${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_stock_lots', filter: `user_id=eq.${user.id}` },
        refetch)
      .subscribe()
    return () => { lotsListeners.delete(refetch); supabase.removeChannel(ch) }
  }, [user?.id, compartmentId])

  return user ? cloud : (local ?? [])
}

export function useStockLot(id: string): { lot: StockLot | undefined; loading: boolean } {
  const { user } = useAuth()
  const local = useLiveQuery(() => db.stockLots.get(id), [id])
  const [cloud, setCloud] = useState<StockLot | undefined>(undefined)
  const [fetched, setFetched] = useState(false)

  // Track local Dexie query completion (useLiveQuery can't distinguish pending vs not-found)
  useEffect(() => {
    setFetched(false)
    if (user) return
    db.stockLots.get(id).then(() => setFetched(true))
  }, [!!user, id])

  useEffect(() => {
    if (!user) return
    setCloud(undefined)
    setFetched(false)
    const fetch = () => cloudGetStockLot(id)
      .then(lot => { setCloud(lot); setFetched(true) })
      .catch(() => setTimeout(fetch, 1000))
    fetch()
    const ch = supabase.channel(`stocklot:${id}:${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_stock_lots', filter: `id=eq.${id}` },
        () => cloudGetStockLot(id).then(setCloud).catch(() => {}))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [user?.id, id])

  const lot = user ? (cloud ?? local) : local
  return { lot, loading: !fetched && lot === undefined }
}

type AddLotParams = Pick<StockLot,
  'ingredientId' | 'displayName' | 'compartmentId' | 'categoryId' | 'icon'
  | 'quantityMode' | 'amount' | 'unit' | 'roughQuantity'
  | 'storedAt' | 'dateKind' | 'dateValue' | 'openedAt'
  | 'state' | 'note'
> & { priorityLevel?: PriorityLevel | null }

export async function addStockLot(params: AddLotParams): Promise<StockLot> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const lot = await cloudAddStockLot(params)
    cacheUpsertLot(lot)      // 낙관적: 복귀 즉시 보이게
    notifyLotsChanged()      // 열려있는 목록도 갱신
    return lot
  }

  const existing = await db.stockLots.where('status').equals('active').count()
  // 명시적 null(소스·조미료 미지정)은 유지, undefined일 때만 자동 산정
  const priorityLevel = params.priorityLevel !== undefined ? params.priorityLevel : deriveDefaultPriority(params)
  const lot: StockLot = {
    id: nanoid(), ingredientId: params.ingredientId, displayName: params.displayName,
    compartmentId: params.compartmentId, categoryId: params.categoryId, icon: params.icon,
    quantityMode: params.quantityMode, amount: params.amount, unit: params.unit,
    roughQuantity: params.roughQuantity, createdAt: Date.now(), storedAt: params.storedAt,
    dateKind: params.dateKind, dateValue: params.dateValue, openedAt: params.openedAt,
    state: params.state, note: params.note, priorityLevel, prioritySource: 'default',
    safetyCheck: 'none', sortOrder: existing, status: 'active',
  }
  await db.stockLots.add(lot)
  await db.stockEvents.add({
    id: nanoid(), lotId: lot.id, eventType: 'created', timestamp: Date.now(),
    before: null, after: { priorityLevel: lot.priorityLevel },
    recipeId: null, transactionId: nanoid(), actor: 'user',
  })
  return lot
}

export async function updateStockLot(id: string, changes: Partial<Omit<StockLot, 'id' | 'createdAt'>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) { await cloudUpdateStockLot(id, changes); notifyLotsChanged(); return }
  await db.stockLots.update(id, changes)
}

export async function consumeStockLot(id: string, partial?: { amount: number | null; unit: string | null }) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) { await cloudConsumeStockLot(id, partial); notifyLotsChanged(); return }

  const lot = await db.stockLots.get(id)
  if (!lot) return
  const before = { status: lot.status, amount: lot.amount }
  if (partial) {
    await db.stockLots.update(id, { amount: partial.amount, unit: partial.unit })
    await db.stockEvents.add({
      id: nanoid(), lotId: id, eventType: 'consumed', timestamp: Date.now(),
      before, after: { partial: true, ...partial }, recipeId: null, transactionId: nanoid(), actor: 'user',
    })
  } else {
    await db.stockLots.update(id, { status: 'consumed' as StockStatus })
    await db.basketEntries.delete(id)
    await db.stockEvents.add({
      id: nanoid(), lotId: id, eventType: 'consumed', timestamp: Date.now(),
      before, after: { status: 'consumed' }, recipeId: null, transactionId: nanoid(), actor: 'user',
    })
  }
}

export async function discardStockLot(id: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) { await cloudDiscardStockLot(id); notifyLotsChanged(); return }

  const lot = await db.stockLots.get(id)
  if (!lot) return
  await db.stockLots.update(id, { status: 'discarded' as StockStatus })
  await db.basketEntries.delete(id)
  await db.stockEvents.add({
    id: nanoid(), lotId: id, eventType: 'discarded', timestamp: Date.now(),
    before: { status: lot.status }, after: { status: 'discarded' },
    recipeId: null, transactionId: nanoid(), actor: 'user',
  })
}

export async function deleteStockLot(id: string): Promise<{ lot: StockLot; hadBasket: boolean } | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const lot = await cloudGetStockLot(id)
    if (!lot) return null
    const { hadBasket } = await cloudDeleteStockLot(id)
    // 캐시에서도 제거
    for (const key of [lot.compartmentId, 'all']) {
      const cur = lotsListCache.get(key)
      if (cur) lotsListCache.set(key, cur.filter(l => l.id !== id))
    }
    notifyLotsChanged()
    return { lot, hadBasket }
  }
  const lot = await db.stockLots.get(id)
  if (!lot) return null
  const basket = await db.basketEntries.get(id)
  await db.transaction('rw', db.stockLots, db.basketEntries, db.stockEvents, async () => {
    await db.stockLots.delete(id)
    await db.basketEntries.delete(id)
    await db.stockEvents.where('lotId').equals(id).delete()
  })
  return { lot, hadBasket: !!basket }
}

export async function restoreDeletedLot(lot: StockLot, hadBasket: boolean) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    await cloudRestoreLot(lot, hadBasket)
    cacheUpsertLot(lot)
    notifyLotsChanged()
    return
  }
  await db.transaction('rw', db.stockLots, db.basketEntries, async () => {
    await db.stockLots.add(lot)
    if (hadBasket) await db.basketEntries.add({ lotId: lot.id, addedAt: Date.now(), sortOrder: 0 })
  })
}

export async function reorderLots(orderedIds: string[]) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) { await cloudReorderLots(orderedIds); notifyLotsChanged(); return }
  await db.transaction('rw', db.stockLots, async () => {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.stockLots.update(orderedIds[i], { sortOrder: i * 10 })
    }
  })
}

export async function changePriority(id: string, level: PriorityLevel | null) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) { await cloudChangePriority(id, level); notifyLotsChanged(); return }

  const lot = await db.stockLots.get(id)
  if (!lot) return
  await db.stockLots.update(id, { priorityLevel: level, prioritySource: 'manual' })
  await db.stockEvents.add({
    id: nanoid(), lotId: id, eventType: 'priority_changed', timestamp: Date.now(),
    before: { priorityLevel: lot.priorityLevel, prioritySource: lot.prioritySource },
    after: { priorityLevel: level, prioritySource: 'manual' },
    recipeId: null, transactionId: nanoid(), actor: 'user',
  })
}

export async function runAutoPriorityUpgrade() {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudRunAutoPriorityUpgrade()

  const settings = await db.settings.get(1)
  if (!settings?.autoPriorityEnabled) return
  const lots = await db.stockLots
    .where('status').equals('active')
    .and(l => l.dateValue !== null && l.prioritySource !== 'manual')
    .toArray()
  const updates: Array<{ id: string; priorityLevel: PriorityLevel }> = []
  for (const lot of lots) {
    if (!lot.dateValue || !lot.priorityLevel) continue
    const r = getDaysRemaining(lot.dateValue)
    let rulePriority: PriorityLevel | null = null
    if (r >= 0 && r <= 2) rulePriority = 4
    else if (r >= 3 && r <= 7) rulePriority = 3
    else if (r >= 8 && r <= 14) rulePriority = 2
    if (rulePriority !== null && rulePriority > lot.priorityLevel) updates.push({ id: lot.id, priorityLevel: rulePriority })
    if (r < 0 && lot.dateKind === 'useBy' && lot.safetyCheck === 'none') {
      await db.stockLots.update(lot.id, { safetyCheck: 'needed' })
    }
  }
  for (const u of updates) {
    const lot = await db.stockLots.get(u.id)
    if (!lot) continue
    await db.stockLots.update(u.id, { priorityLevel: u.priorityLevel, prioritySource: 'auto' })
    await db.stockEvents.add({
      id: nanoid(), lotId: u.id, eventType: 'priority_changed', timestamp: Date.now(),
      before: { priorityLevel: lot.priorityLevel, prioritySource: lot.prioritySource },
      after: { priorityLevel: u.priorityLevel, prioritySource: 'auto' },
      recipeId: null, transactionId: nanoid(), actor: 'auto',
    })
  }
}

// Back-fill ingredientId for lots that were saved before seed had the entry.
// Runs once per session; skips lots that already have an id.
export async function runIngredientIdBackfill() {
  const { data: { user } } = await supabase.auth.getUser()
  const lots = user
    ? (await supabase.from('fridge_stock_lots').select('id, display_name').eq('user_id', user.id).is('ingredient_id', null)).data ?? []
    : await db.stockLots.filter(l => !l.ingredientId).toArray()

  for (const lot of lots) {
    const name = (lot as { display_name?: string; displayName?: string }).display_name ?? (lot as { displayName?: string }).displayName
    if (!name) continue
    const match = findIngredientByName(name)
    if (!match) continue
    if (user) {
      await supabase.from('fridge_stock_lots').update({ ingredient_id: match.id }).eq('id', lot.id)
    } else {
      await db.stockLots.update(lot.id, { ingredientId: match.id })
    }
  }
}

function deriveDefaultPriority(params: AddLotParams): PriorityLevel | null {
  if (params.dateValue) {
    const r = getDaysRemaining(params.dateValue)
    if (r >= 0 && r <= 2) return 4
    if (r >= 3 && r <= 7) return 3
    if (r >= 8 && r <= 14) return 2
  }
  return 1
}
