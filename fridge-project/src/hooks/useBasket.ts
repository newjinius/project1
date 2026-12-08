import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../db'
import { supabase } from '../lib/supabase'
import {
  cloudGetBasketEntries, cloudAddToBasket, cloudRemoveFromBasket,
  cloudReorderBasket, cloudClearBasket,
} from '../lib/cloudDb'
import { cloudGetStockLots } from '../lib/cloudDb'
import { useAuth } from '../contexts/AuthContext'
import type { BasketEntry, StockLot } from '../db/types'
import { nanoid } from '../utils/nanoid'

export function useBasketEntries(): BasketEntry[] {
  const { user } = useAuth()
  const local = useLiveQuery(() => db.basketEntries.orderBy('sortOrder').toArray(), [], [])
  const [cloud, setCloud] = useState<BasketEntry[]>([])

  useEffect(() => {
    if (!user) return
    const fetch = () => cloudGetBasketEntries().then(setCloud).catch(() => setTimeout(fetch, 1000))
    fetch()
    const ch = supabase.channel(`basket:${user.id}:${Date.now()}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_basket_entries', filter: `user_id=eq.${user.id}` },
        () => cloudGetBasketEntries().then(setCloud).catch(() => {}))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [user?.id])

  return user ? cloud : (local ?? [])
}

export function useBasketLots(entries: BasketEntry[]): StockLot[] {
  const { user } = useAuth()

  /* Local version */
  const local = useLiveQuery(async () => {
    if (!entries.length || user) return []
    const ids = entries.map(e => e.lotId)
    const all = await db.stockLots.bulkGet(ids)
    return all.filter((l): l is StockLot => l !== undefined && l.status === 'active')
  }, [entries, user], []) ?? []

  /* Cloud version */
  const [cloud, setCloud] = useState<StockLot[]>([])
  useEffect(() => {
    if (!user || !entries.length) { setCloud([]); return }
    const ids = new Set(entries.map(e => e.lotId))
    cloudGetStockLots().then(lots => setCloud(lots.filter(l => ids.has(l.id))))
  }, [user?.id, entries])

  return user ? cloud : local
}

export function useBasketLotIds(): Set<string> {
  const entries = useBasketEntries()
  const { user } = useAuth()
  const local = useLiveQuery(
    () => db.basketEntries.toArray().then(es => new Set(es.map(e => e.lotId))),
    [], new Set<string>()
  )
  if (user) return new Set(entries.map(e => e.lotId))
  return local ?? new Set()
}

export async function addToBasket(lotId: string): Promise<'added' | 'duplicate'> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudAddToBasket(lotId)

  const existing = await db.basketEntries.get(lotId)
  if (existing) return 'duplicate'
  const count = await db.basketEntries.count()
  const entry: BasketEntry = { lotId, addedAt: Date.now(), sortOrder: count }
  await db.basketEntries.add(entry)
  await db.stockEvents.add({
    id: nanoid(), lotId, eventType: 'basket_added', timestamp: Date.now(),
    before: null, after: { inBasket: true }, recipeId: null, transactionId: nanoid(), actor: 'user',
  })
  return 'added'
}

export async function removeFromBasket(lotId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudRemoveFromBasket(lotId)

  await db.basketEntries.delete(lotId)
  await db.stockEvents.add({
    id: nanoid(), lotId, eventType: 'basket_removed', timestamp: Date.now(),
    before: { inBasket: true }, after: { inBasket: false },
    recipeId: null, transactionId: nanoid(), actor: 'user',
  })
}

export async function reorderBasket(orderedLotIds: string[]): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudReorderBasket(orderedLotIds)

  await db.transaction('rw', db.basketEntries, async () => {
    for (let i = 0; i < orderedLotIds.length; i++) {
      await db.basketEntries.update(orderedLotIds[i], { sortOrder: i })
    }
  })
}

export async function clearAllBasket(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudClearBasket()
  await db.basketEntries.clear()
}
