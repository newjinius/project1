import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../db'
import { supabase } from '../lib/supabase'
import {
  cloudGetStorages, cloudGetCompartments, cloudGetCategories,
  cloudAddStorage, cloudUpdateStorage, cloudDeleteStorage,
  cloudAddCompartment, cloudUpdateCompartment, cloudDeleteCompartment,
} from '../lib/cloudDb'
import { useAuth } from '../contexts/AuthContext'
import type { Storage, Compartment, Category, StorageType, CompartmentMode } from '../db/types'
import { nanoid } from '../utils/nanoid'

/**
 * 모듈 레벨 캐시(cloud 전용) — 탭 재진입(재마운트) 시 빈 상태/로딩 깜빡임 방지.
 * 재마운트 시 캐시로 즉시 렌더 → 백그라운드 fetch 로 갱신. user 바뀌면 전부 무효화.
 */
let cacheUserId: string | undefined
let storagesCache: Storage[] | null = null
let categoriesCache: Category[] | null = null
const compartmentsCache: Record<string, Compartment[]> = {}

function ensureCacheUser(uid: string | undefined) {
  if (cacheUserId !== uid) {
    cacheUserId = uid
    storagesCache = null
    categoriesCache = null
    for (const k of Object.keys(compartmentsCache)) delete compartmentsCache[k]
  }
}

/**
 * 최초 데이터 하이드레이션 완료 여부.
 * - 비로그인(Dexie): 즉시 true (로컬은 동기적으로 빠름)
 * - 로그인/데모(cloud): 캐시 있으면 즉시 true(기존 데이터 표시), 없으면 첫 fetch 완료까지 대기
 */
export function useHydrated(): boolean {
  const { user } = useAuth()
  const [ready, setReady] = useState(() => !user || (cacheUserId === user.id && storagesCache !== null))
  useEffect(() => {
    if (!user) { setReady(true); return }
    ensureCacheUser(user.id)
    if (storagesCache !== null) setReady(true) // 캐시 보유 → 로딩 없이 바로 표시
    let cancelled = false
    const done = () => { if (!cancelled) setReady(true) }
    cloudGetStorages().then(s => { ensureCacheUser(user.id); storagesCache = s; done() }).catch(done)
    return () => { cancelled = true }
  }, [user?.id])
  return ready
}

export function useStorages(): Storage[] {
  const { user } = useAuth()
  const local = useLiveQuery(() => db.storages.orderBy('order').toArray(), [], [])
  const [cloud, setCloud] = useState<Storage[]>(
    () => (user && cacheUserId === user.id && storagesCache) ? storagesCache : []
  )

  useEffect(() => {
    if (!user) return
    ensureCacheUser(user.id)
    if (storagesCache) setCloud(storagesCache)
    const apply = (s: Storage[]) => { ensureCacheUser(user.id); storagesCache = s; setCloud(s) }
    const fetch = () => cloudGetStorages().then(apply).catch(() => setTimeout(fetch, 1000))
    fetch()
    const ch = supabase.channel(`storages:${user.id}:${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_storages', filter: `user_id=eq.${user.id}` },
        () => cloudGetStorages().then(apply).catch(() => {}))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [user?.id])

  return user ? cloud : (local ?? [])
}

export function useCompartments(storageId?: string): Compartment[] {
  const { user } = useAuth()
  const key = storageId ?? '__all__'
  const local = useLiveQuery(
    () => storageId
      ? db.compartments.where('storageId').equals(storageId).sortBy('order')
      : db.compartments.orderBy('order').toArray(),
    [storageId], []
  )
  const [cloud, setCloud] = useState<Compartment[]>(
    () => (user && cacheUserId === user.id && compartmentsCache[key]) ? compartmentsCache[key] : []
  )

  useEffect(() => {
    if (!user) return
    ensureCacheUser(user.id)
    if (compartmentsCache[key]) setCloud(compartmentsCache[key])
    const apply = (c: Compartment[]) => { ensureCacheUser(user.id); compartmentsCache[key] = c; setCloud(c) }
    const fetch = () => cloudGetCompartments(storageId).then(apply).catch(() => setTimeout(fetch, 1000))
    fetch()
    const ch = supabase.channel(`compartments:${user.id}:${storageId ?? 'all'}:${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_compartments', filter: `user_id=eq.${user.id}` },
        () => cloudGetCompartments(storageId).then(apply).catch(() => {}))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [user?.id, storageId])

  return user ? cloud : (local ?? [])
}

export function useCategories(): Category[] {
  const { user } = useAuth()
  const local = useLiveQuery(() => db.categories.orderBy('order').toArray(), [], [])
  const [cloud, setCloud] = useState<Category[]>(
    () => (user && cacheUserId === user.id && categoriesCache) ? categoriesCache : []
  )

  useEffect(() => {
    if (!user) return
    ensureCacheUser(user.id)
    if (categoriesCache) setCloud(categoriesCache)
    const apply = (c: Category[]) => { ensureCacheUser(user.id); categoriesCache = c; setCloud(c) }
    const fetch = () => cloudGetCategories().then(apply).catch(() => setTimeout(fetch, 1000))
    fetch()
    const ch = supabase.channel(`categories:${user.id}:${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_categories', filter: `user_id=eq.${user.id}` },
        () => cloudGetCategories().then(apply).catch(() => {}))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [user?.id])

  return user ? cloud : (local ?? [])
}

export async function addStorage(params: {
  name: string; type: StorageType; color: string; layoutPreset: string
}): Promise<Storage> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudAddStorage(params)

  const all = await db.storages.orderBy('order').toArray()
  const maxOrder = all.length > 0 ? Math.max(...all.map(s => s.order)) : -1
  const storage: Storage = {
    id: nanoid(), name: params.name, type: params.type, color: params.color,
    order: maxOrder + 1, layoutPreset: params.layoutPreset, createdAt: Date.now(),
  }
  await db.storages.add(storage)
  return storage
}

// 저장고 순서 변경 — 내부 재료/ID/칸/바구니는 불변, order(cloud=position)만 갱신
export async function reorderStorages(orderedIds: string[]) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    await Promise.all(orderedIds.map((id, i) => cloudUpdateStorage(id, { order: i })))
    return
  }
  await db.transaction('rw', db.storages, async () => {
    for (let i = 0; i < orderedIds.length; i++) await db.storages.update(orderedIds[i], { order: i })
  })
}

export async function updateStorage(id: string, changes: Partial<Omit<Storage, 'id' | 'createdAt'>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudUpdateStorage(id, changes)
  await db.storages.update(id, changes)
}

export async function deleteStorage(id: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudDeleteStorage(id)

  const compartments = await db.compartments.where('storageId').equals(id).toArray()
  const compartmentIds = compartments.map(c => c.id)
  if (compartmentIds.length > 0) {
    const lots = await db.stockLots
      .where('compartmentId').anyOf(compartmentIds)
      .and(l => l.status === 'active').count()
    if (lots > 0) throw new Error(`재고가 있는 칸이 있어 삭제할 수 없습니다. (${lots}개 재고)`)
    await db.compartments.bulkDelete(compartmentIds)
  }
  await db.storages.delete(id)
}

export async function addCompartment(params: {
  storageId: string; name: string; mode: CompartmentMode
}): Promise<Compartment> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudAddCompartment(params)

  const existing = await db.compartments.where('storageId').equals(params.storageId).toArray()
  const maxOrder = existing.length > 0 ? Math.max(...existing.map(c => c.order)) : -1
  const compartment: Compartment = {
    id: nanoid(), storageId: params.storageId, name: params.name,
    mode: params.mode, order: maxOrder + 1,
  }
  await db.compartments.add(compartment)
  return compartment
}

export async function updateCompartment(id: string, changes: Partial<Omit<Compartment, 'id'>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudUpdateCompartment(id, changes)
  await db.compartments.update(id, changes)
}

export async function deleteCompartment(id: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudDeleteCompartment(id)

  const lots = await db.stockLots
    .where('compartmentId').equals(id)
    .and(l => l.status === 'active').count()
  if (lots > 0) throw new Error(`재고가 있는 칸입니다. (${lots}개 재고)`)
  await db.compartments.delete(id)
}
