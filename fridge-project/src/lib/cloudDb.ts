/**
 * Cloud data operations — Supabase backend.
 * Each function checks supabase.auth.getUser() internally;
 * callers don't need to pass userId explicitly.
 */
import { supabase } from './supabase'
import { nanoid } from '../utils/nanoid'
import { getDaysRemaining } from '../utils/date'
import type {
  Storage, Compartment, Category, StockLot, BasketEntry, StockEvent, EventType, UserRecipe,
  StorageType, CompartmentMode, PriorityLevel, StockStatus,
} from '../db/types'

// ── Mappers ────────────────────────────────────────────────────────────────

function mapStorage(r: Record<string, unknown>): Storage {
  return {
    id: r.id as string,
    name: r.name as string,
    type: r.type as StorageType,
    color: r.color as string,
    order: r.position as number,
    layoutPreset: r.layout_preset as string,
    createdAt: r.created_at as number,
  }
}

function toStorage(s: Storage, userId: string) {
  return {
    id: s.id,
    user_id: userId,
    name: s.name,
    type: s.type,
    color: s.color,
    position: s.order,
    layout_preset: s.layoutPreset,
    created_at: s.createdAt,
  }
}

function mapCompartment(r: Record<string, unknown>): Compartment {
  return {
    id: r.id as string,
    storageId: r.storage_id as string,
    name: r.name as string,
    mode: r.mode as CompartmentMode,
    order: r.position as number,
  }
}

function toCompartment(c: Compartment, userId: string) {
  return {
    id: c.id,
    user_id: userId,
    storage_id: c.storageId,
    name: c.name,
    mode: c.mode,
    position: c.order,
  }
}

function mapCategory(r: Record<string, unknown>): Category {
  return {
    id: r.id as string,
    name: r.name as string,
    icon: r.icon as string,
    managementMode: r.management_mode as 'priority' | 'inventoryOnly',
    order: r.position as number,
    isDefault: r.is_default as boolean,
  }
}

function mapLot(r: Record<string, unknown>): StockLot {
  return {
    id: r.id as string,
    ingredientId: r.ingredient_id as string | null,
    displayName: r.display_name as string,
    compartmentId: r.compartment_id as string,
    categoryId: r.category_id as string,
    icon: r.icon as string,
    quantityMode: r.quantity_mode as 'rough' | 'exact',
    amount: r.amount as number | null,
    unit: r.unit as string | null,
    roughQuantity: r.rough_quantity as 'little' | 'some' | 'lots' | null,
    createdAt: r.created_at as number,
    storedAt: r.stored_at as number | null,
    dateKind: r.date_kind as 'useBy' | 'bestBefore' | null,
    dateValue: r.date_value as string | null,
    openedAt: r.opened_at as number | null,
    state: r.state as StockLot['state'],
    note: r.note as string,
    priorityLevel: r.priority_level as PriorityLevel | null,
    prioritySource: r.priority_source as StockLot['prioritySource'],
    safetyCheck: r.safety_check as StockLot['safetyCheck'],
    sortOrder: r.sort_order as number,
    status: r.status as StockStatus,
  }
}

function toLot(l: StockLot, userId: string) {
  return {
    id: l.id,
    user_id: userId,
    ingredient_id: l.ingredientId,
    display_name: l.displayName,
    compartment_id: l.compartmentId,
    category_id: l.categoryId,
    icon: l.icon,
    quantity_mode: l.quantityMode,
    amount: l.amount,
    unit: l.unit,
    rough_quantity: l.roughQuantity,
    created_at: l.createdAt,
    stored_at: l.storedAt,
    date_kind: l.dateKind,
    date_value: l.dateValue,
    opened_at: l.openedAt,
    state: l.state,
    note: l.note,
    priority_level: l.priorityLevel,
    priority_source: l.prioritySource,
    safety_check: l.safetyCheck,
    sort_order: l.sortOrder,
    status: l.status,
  }
}

async function getUser() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) throw new Error('Not authenticated')
  return session.user
}

// ── Categories ─────────────────────────────────────────────────────────────

export async function seedDefaultCategories(userId: string) {
  const defaults: Omit<Category, never>[] = [
    { id: 'vegfruit',  name: '채소·과일',   icon: '🥬', managementMode: 'priority',      order: 0,  isDefault: true },
    { id: 'meat',      name: '육류',        icon: '🥩', managementMode: 'priority',      order: 1,  isDefault: true },
    { id: 'seafood',   name: '수산물',      icon: '🐟', managementMode: 'priority',      order: 2,  isDefault: true },
    { id: 'processed', name: '가공·냉동',   icon: '🧊', managementMode: 'priority',      order: 3,  isDefault: true },
    { id: 'dairy',     name: '유제품·달걀', icon: '🥚', managementMode: 'priority',      order: 4,  isDefault: true },
    { id: 'banchan',   name: '반찬·김치',   icon: '🥘', managementMode: 'priority',      order: 5,  isDefault: true },
    { id: 'sauce',     name: '소스·조미료', icon: '🧂', managementMode: 'inventoryOnly', order: 6,  isDefault: true },
    { id: 'grain',     name: '곡류·면류',   icon: '🌾', managementMode: 'priority',      order: 7,  isDefault: true },
    { id: 'trimmed',   name: '손질·소분',   icon: '🔪', managementMode: 'priority',      order: 8,  isDefault: true },
    { id: 'other',     name: '기타',        icon: '📦', managementMode: 'priority',      order: 9,  isDefault: true },
    { id: 'pickled',   name: '절임·발효',   icon: '🫙', managementMode: 'priority',      order: 10, isDefault: true },
    { id: 'beverage',  name: '음료·주류',   icon: '🧃', managementMode: 'priority',      order: 11, isDefault: true },
  ]
  await supabase.from('fridge_categories').upsert(
    defaults.map(c => ({
      id: `${userId}:${c.id}`,
      user_id: userId,
      name: c.name,
      icon: c.icon,
      management_mode: c.managementMode,
      position: c.order,
      is_default: true,
      original_id: c.id,
    })),
    { onConflict: 'id' }
  )
}

export async function cloudGetCategories(): Promise<Category[]> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_categories')
    .select('*')
    .eq('user_id', user.id)
    .order('position')
  return (data ?? []).map(r => ({
    ...mapCategory(r as Record<string, unknown>),
    id: (r.original_id as string) ?? r.id as string,
  }))
}

// ── Storages ───────────────────────────────────────────────────────────────

export async function cloudGetStorages(): Promise<Storage[]> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_storages')
    .select('*')
    .eq('user_id', user.id)
    .order('position')
  return (data ?? []).map(r => mapStorage(r as Record<string, unknown>))
}

export async function cloudAddStorage(params: {
  name: string; type: StorageType; color: string; layoutPreset: string
}): Promise<Storage> {
  const user = await getUser()
  const { data: existing } = await supabase
    .from('fridge_storages').select('position').eq('user_id', user.id).order('position', { ascending: false }).limit(1)
  const maxPos = existing?.[0]?.position ?? -1
  const storage: Storage = {
    id: nanoid(), name: params.name, type: params.type, color: params.color,
    order: maxPos + 1, layoutPreset: params.layoutPreset, createdAt: Date.now(),
  }
  await supabase.from('fridge_storages').insert(toStorage(storage, user.id))
  return storage
}

export async function cloudUpdateStorage(id: string, changes: Partial<Omit<Storage, 'id' | 'createdAt'>>) {
  const dbChanges: Record<string, unknown> = {}
  if (changes.name !== undefined) dbChanges.name = changes.name
  if (changes.type !== undefined) dbChanges.type = changes.type
  if (changes.color !== undefined) dbChanges.color = changes.color
  if (changes.order !== undefined) dbChanges.position = changes.order
  if (changes.layoutPreset !== undefined) dbChanges.layout_preset = changes.layoutPreset
  await supabase.from('fridge_storages').update(dbChanges).eq('id', id)
}

export async function cloudDeleteStorage(id: string) {
  const user = await getUser()
  const { data: comps } = await supabase
    .from('fridge_compartments').select('id').eq('storage_id', id).eq('user_id', user.id)
  if (comps && comps.length > 0) {
    const ids = comps.map(c => c.id as string)
    const { count } = await supabase
      .from('fridge_stock_lots').select('id', { count: 'exact', head: true })
      .in('compartment_id', ids).eq('status', 'active')
    if (count && count > 0) throw new Error(`재고가 있는 칸이 있어 삭제할 수 없습니다. (${count}개 재고)`)
    await supabase.from('fridge_compartments').delete().in('id', ids)
  }
  await supabase.from('fridge_storages').delete().eq('id', id)
}

// ── Compartments ───────────────────────────────────────────────────────────

export async function cloudGetCompartments(storageId?: string): Promise<Compartment[]> {
  const user = await getUser()
  let q = supabase.from('fridge_compartments').select('*').eq('user_id', user.id).order('position')
  if (storageId) q = q.eq('storage_id', storageId)
  const { data } = await q
  return (data ?? []).map(r => mapCompartment(r as Record<string, unknown>))
}

export async function cloudAddCompartment(params: {
  storageId: string; name: string; mode: CompartmentMode
}): Promise<Compartment> {
  const user = await getUser()
  const { data: existing } = await supabase
    .from('fridge_compartments').select('position')
    .eq('storage_id', params.storageId).eq('user_id', user.id)
    .order('position', { ascending: false }).limit(1)
  const maxPos = existing?.[0]?.position ?? -1
  const comp: Compartment = {
    id: nanoid(), storageId: params.storageId, name: params.name,
    mode: params.mode, order: maxPos + 1,
  }
  await supabase.from('fridge_compartments').insert(toCompartment(comp, user.id))
  return comp
}

export async function cloudUpdateCompartment(id: string, changes: Partial<Omit<Compartment, 'id'>>) {
  const dbChanges: Record<string, unknown> = {}
  if (changes.name !== undefined) dbChanges.name = changes.name
  if (changes.mode !== undefined) dbChanges.mode = changes.mode
  if (changes.order !== undefined) dbChanges.position = changes.order
  if (changes.storageId !== undefined) dbChanges.storage_id = changes.storageId
  await supabase.from('fridge_compartments').update(dbChanges).eq('id', id)
}

export async function cloudDeleteCompartment(id: string) {
  const { count } = await supabase
    .from('fridge_stock_lots').select('id', { count: 'exact', head: true })
    .eq('compartment_id', id).eq('status', 'active')
  if (count && count > 0) throw new Error(`재고가 있는 칸입니다. (${count}개 재고)`)
  await supabase.from('fridge_compartments').delete().eq('id', id)
}

// ── StockLots ──────────────────────────────────────────────────────────────

export async function cloudGetStockLots(compartmentId?: string): Promise<StockLot[]> {
  const user = await getUser()
  let q = supabase.from('fridge_stock_lots').select('*')
    .eq('user_id', user.id).eq('status', 'active').order('sort_order')
  if (compartmentId) q = q.eq('compartment_id', compartmentId)
  const { data } = await q
  return (data ?? []).map(r => mapLot(r as Record<string, unknown>))
}

export async function cloudGetStockLot(id: string): Promise<StockLot | undefined> {
  const { data } = await supabase.from('fridge_stock_lots').select('*').eq('id', id).maybeSingle()
  return data ? mapLot(data as Record<string, unknown>) : undefined
}

// 경영일지(Diary)용 — 모든 상태(소비/폐기 포함) 재고 + 이벤트. 이름 매핑·통계에 사용.
export async function cloudGetAllLots(): Promise<StockLot[]> {
  const user = await getUser()
  const { data } = await supabase.from('fridge_stock_lots').select('*').eq('user_id', user.id)
  return (data ?? []).map(r => mapLot(r as Record<string, unknown>))
}

export async function cloudGetStockEvents(): Promise<StockEvent[]> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_stock_events')
    .select('*')
    .eq('user_id', user.id)
    .order('timestamp', { ascending: false })
  return (data ?? []).map(r => {
    const row = r as Record<string, unknown>
    return {
      id: row.id as string,
      lotId: row.lot_id as string,
      eventType: row.event_type as EventType,
      timestamp: Number(row.timestamp),
      before: row.before_data,
      after: row.after_data,
      recipeId: (row.recipe_id as string | null) ?? null,
      transactionId: row.transaction_id as string,
      actor: row.actor as 'user' | 'auto',
    }
  })
}

type AddLotParams = Pick<StockLot,
  'ingredientId' | 'displayName' | 'compartmentId' | 'categoryId' | 'icon'
  | 'quantityMode' | 'amount' | 'unit' | 'roughQuantity'
  | 'storedAt' | 'dateKind' | 'dateValue' | 'openedAt'
  | 'state' | 'note'
> & { priorityLevel?: PriorityLevel | null }

function deriveDefaultPriority(params: AddLotParams): PriorityLevel | null {
  if (params.dateValue) {
    const r = getDaysRemaining(params.dateValue)
    if (r >= 0 && r <= 2) return 4
    if (r >= 3 && r <= 7) return 3
    if (r >= 8 && r <= 14) return 2
  }
  return 1
}

export async function cloudAddStockLot(params: AddLotParams): Promise<StockLot> {
  const user = await getUser()
  const { count } = await supabase
    .from('fridge_stock_lots').select('id', { count: 'exact', head: true })
    .eq('user_id', user.id).eq('status', 'active')
  // 명시적 null(소스·조미료 미지정)은 유지, undefined일 때만 자동 산정
  const priorityLevel = params.priorityLevel !== undefined ? params.priorityLevel : deriveDefaultPriority(params)
  const lot: StockLot = {
    id: nanoid(), ingredientId: params.ingredientId, displayName: params.displayName,
    compartmentId: params.compartmentId, categoryId: params.categoryId, icon: params.icon,
    quantityMode: params.quantityMode, amount: params.amount, unit: params.unit,
    roughQuantity: params.roughQuantity, createdAt: Date.now(), storedAt: params.storedAt,
    dateKind: params.dateKind, dateValue: params.dateValue, openedAt: params.openedAt,
    state: params.state, note: params.note, priorityLevel, prioritySource: 'default',
    safetyCheck: 'none', sortOrder: count ?? 0, status: 'active',
  }
  await supabase.from('fridge_stock_lots').insert(toLot(lot, user.id))
  await supabase.from('fridge_stock_events').insert({
    id: nanoid(), user_id: user.id, lot_id: lot.id, event_type: 'created',
    timestamp: Date.now(), before_data: null, after_data: { priorityLevel: lot.priorityLevel },
    recipe_id: null, transaction_id: nanoid(), actor: 'user',
  })
  return lot
}

export async function cloudUpdateStockLot(id: string, changes: Partial<Omit<StockLot, 'id' | 'createdAt'>>) {
  const dbChanges: Record<string, unknown> = {}
  const fieldMap: Record<string, string> = {
    ingredientId: 'ingredient_id', displayName: 'display_name', compartmentId: 'compartment_id',
    categoryId: 'category_id', quantityMode: 'quantity_mode', roughQuantity: 'rough_quantity',
    storedAt: 'stored_at', dateKind: 'date_kind', dateValue: 'date_value', openedAt: 'opened_at',
    priorityLevel: 'priority_level', prioritySource: 'priority_source', safetyCheck: 'safety_check',
    sortOrder: 'sort_order',
  }
  for (const [key, val] of Object.entries(changes)) {
    dbChanges[fieldMap[key] ?? key] = val
  }
  await supabase.from('fridge_stock_lots').update(dbChanges).eq('id', id)
}

export async function cloudConsumeStockLot(id: string, partial?: { amount: number | null; unit: string | null }) {
  const user = await getUser()
  if (partial) {
    await supabase.from('fridge_stock_lots').update({ amount: partial.amount, unit: partial.unit }).eq('id', id)
  } else {
    await supabase.from('fridge_stock_lots').update({ status: 'consumed' }).eq('id', id)
    await supabase.from('fridge_basket_entries').delete().eq('lot_id', id).eq('user_id', user.id)
  }
  await supabase.from('fridge_stock_events').insert({
    id: nanoid(), user_id: user.id, lot_id: id, event_type: 'consumed',
    timestamp: Date.now(), before_data: null, after_data: partial ?? { status: 'consumed' },
    recipe_id: null, transaction_id: nanoid(), actor: 'user',
  })
}

export async function cloudDiscardStockLot(id: string) {
  const user = await getUser()
  await supabase.from('fridge_stock_lots').update({ status: 'discarded' }).eq('id', id)
  await supabase.from('fridge_basket_entries').delete().eq('lot_id', id).eq('user_id', user.id)
  await supabase.from('fridge_stock_events').insert({
    id: nanoid(), user_id: user.id, lot_id: id, event_type: 'discarded',
    timestamp: Date.now(), before_data: null, after_data: { status: 'discarded' },
    recipe_id: null, transaction_id: nanoid(), actor: 'user',
  })
}

// 잘못 등록한 항목 완전 삭제: lot + 관련 이벤트 + 바구니 엔트리 모두 제거
// (경영일지에 '알 수 없음'으로 남지 않도록 이벤트까지 삭제)
export async function cloudDeleteStockLot(id: string): Promise<{ hadBasket: boolean }> {
  const user = await getUser()
  const { count } = await supabase
    .from('fridge_basket_entries').select('lot_id', { count: 'exact', head: true })
    .eq('lot_id', id).eq('user_id', user.id)
  await supabase.from('fridge_basket_entries').delete().eq('lot_id', id).eq('user_id', user.id)
  await supabase.from('fridge_stock_events').delete().eq('lot_id', id).eq('user_id', user.id)
  await supabase.from('fridge_stock_lots').delete().eq('id', id).eq('user_id', user.id)
  return { hadBasket: (count ?? 0) > 0 }
}

export async function cloudRestoreLot(lot: StockLot, hadBasket: boolean) {
  const user = await getUser()
  await supabase.from('fridge_stock_lots').insert(toLot(lot, user.id))
  await supabase.from('fridge_stock_events').insert({
    id: nanoid(), user_id: user.id, lot_id: lot.id, event_type: 'created',
    timestamp: Date.now(), before_data: null, after_data: { priorityLevel: lot.priorityLevel },
    recipe_id: null, transaction_id: nanoid(), actor: 'user',
  })
  if (hadBasket) {
    await supabase.from('fridge_basket_entries')
      .insert({ lot_id: lot.id, user_id: user.id, added_at: Date.now(), sort_order: 0 })
  }
}

export async function cloudReorderLots(orderedIds: string[]) {
  await Promise.all(orderedIds.map((id, i) =>
    supabase.from('fridge_stock_lots').update({ sort_order: i * 10 }).eq('id', id)
  ))
}

export async function cloudChangePriority(id: string, level: PriorityLevel | null) {
  const user = await getUser()
  await supabase.from('fridge_stock_lots').update({ priority_level: level, priority_source: 'manual' }).eq('id', id)
  await supabase.from('fridge_stock_events').insert({
    id: nanoid(), user_id: user.id, lot_id: id, event_type: 'priority_changed',
    timestamp: Date.now(), before_data: null, after_data: { priorityLevel: level, prioritySource: 'manual' },
    recipe_id: null, transaction_id: nanoid(), actor: 'user',
  })
}

export async function cloudRunAutoPriorityUpgrade() {
  const user = await getUser()
  const { data: settings } = await supabase
    .from('fridge_settings').select('auto_priority_enabled').eq('user_id', user.id).maybeSingle()
  if (!settings?.auto_priority_enabled) return

  const { data: lots } = await supabase
    .from('fridge_stock_lots').select('*')
    .eq('user_id', user.id).eq('status', 'active').not('date_value', 'is', null).neq('priority_source', 'manual')

  if (!lots) return
  for (const row of lots) {
    const lot = mapLot(row as Record<string, unknown>)
    if (!lot.dateValue) continue
    const r = getDaysRemaining(lot.dateValue)
    let rulePriority: PriorityLevel | null = null
    if (r >= 0 && r <= 2) rulePriority = 4
    else if (r >= 3 && r <= 7) rulePriority = 3
    else if (r >= 8 && r <= 14) rulePriority = 2
    if (rulePriority !== null && lot.priorityLevel !== null && rulePriority > lot.priorityLevel) {
      await supabase.from('fridge_stock_lots').update({ priority_level: rulePriority, priority_source: 'auto' }).eq('id', lot.id)
    }
    if (r < 0 && lot.dateKind === 'useBy' && lot.safetyCheck === 'none') {
      await supabase.from('fridge_stock_lots').update({ safety_check: 'needed' }).eq('id', lot.id)
    }
  }
}

// ── Basket ─────────────────────────────────────────────────────────────────

export async function cloudGetBasketEntries(): Promise<BasketEntry[]> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_basket_entries').select('*').eq('user_id', user.id).order('sort_order')
  return (data ?? []).map(r => ({
    lotId: r.lot_id as string,
    addedAt: r.added_at as number,
    sortOrder: r.sort_order as number,
  }))
}

export async function cloudAddToBasket(lotId: string): Promise<'added' | 'duplicate'> {
  const user = await getUser()
  const { data: existing } = await supabase
    .from('fridge_basket_entries').select('lot_id').eq('lot_id', lotId).eq('user_id', user.id).maybeSingle()
  if (existing) return 'duplicate'
  const { count } = await supabase
    .from('fridge_basket_entries').select('lot_id', { count: 'exact', head: true }).eq('user_id', user.id)
  await supabase.from('fridge_basket_entries').insert({
    lot_id: lotId, user_id: user.id, added_at: Date.now(), sort_order: count ?? 0,
  })
  return 'added'
}

export async function cloudRemoveFromBasket(lotId: string) {
  const user = await getUser()
  await supabase.from('fridge_basket_entries').delete().eq('lot_id', lotId).eq('user_id', user.id)
}

export async function cloudReorderBasket(orderedLotIds: string[]) {
  await Promise.all(orderedLotIds.map((id, i) =>
    supabase.from('fridge_basket_entries').update({ sort_order: i }).eq('lot_id', id)
  ))
}

export async function cloudClearBasket() {
  const user = await getUser()
  await supabase.from('fridge_basket_entries').delete().eq('user_id', user.id)
}

// ── Favorites (fridge_settings.favorite_recipe_ids) ─────────────────────────

export async function cloudGetFavorites(): Promise<string[]> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_settings').select('favorite_recipe_ids').eq('user_id', user.id).maybeSingle()
  return ((data?.favorite_recipe_ids as string[] | undefined) ?? [])
}

export async function cloudSetFavorites(ids: string[]): Promise<void> {
  const user = await getUser()
  await supabase.from('fridge_settings')
    .upsert({ user_id: user.id, favorite_recipe_ids: ids }, { onConflict: 'user_id' })
}

// ── 자동 승급 설정 (fridge_settings.auto_priority_enabled) ───────────────────

export async function cloudGetAutoPriority(): Promise<boolean> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_settings').select('auto_priority_enabled').eq('user_id', user.id).maybeSingle()
  return Boolean(data?.auto_priority_enabled) // 신규(행 없음)=false
}

export async function cloudSetAutoPriority(enabled: boolean): Promise<void> {
  const user = await getUser()
  await supabase.from('fridge_settings')
    .upsert({ user_id: user.id, auto_priority_enabled: enabled }, { onConflict: 'user_id' })
}

// ── User recipes (fridge_user_recipes) ──────────────────────────────────────

export async function cloudGetUserRecipes(): Promise<UserRecipe[]> {
  const user = await getUser()
  const { data } = await supabase
    .from('fridge_user_recipes').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
  return (data ?? []).map(r => ({
    ...(r.data as UserRecipe),
    id: r.id as string,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }))
}

export async function cloudSaveUserRecipe(recipe: UserRecipe): Promise<void> {
  const user = await getUser()
  await supabase.from('fridge_user_recipes').upsert({
    id: recipe.id, user_id: user.id, data: recipe,
    created_at: recipe.createdAt, updated_at: recipe.updatedAt,
  }, { onConflict: 'id' })
}

export async function cloudDeleteUserRecipe(id: string): Promise<void> {
  const user = await getUser()
  await supabase.from('fridge_user_recipes').delete().eq('id', id).eq('user_id', user.id)
}

// ── Bulk migration (local → cloud) ─────────────────────────────────────────

export async function migrateLocalToCloud(userId: string, localData: {
  storages: Storage[]
  compartments: Compartment[]
  categories: Category[]
  stockLots: StockLot[]
  basketEntries: BasketEntry[]
  userRecipes?: UserRecipe[]
  stockEvents?: StockEvent[]
  favoriteRecipeIds?: string[]
}) {
  if (localData.storages.length > 0) {
    await supabase.from('fridge_storages').insert(localData.storages.map(s => toStorage(s, userId)))
  }
  if (localData.compartments.length > 0) {
    await supabase.from('fridge_compartments').insert(localData.compartments.map(c => toCompartment(c, userId)))
  }
  // Seed default categories first, then migrate custom ones
  await seedDefaultCategories(userId)
  if (localData.stockLots.length > 0) {
    await supabase.from('fridge_stock_lots').insert(localData.stockLots.map(l => toLot(l, userId)))
  }
  if (localData.basketEntries.length > 0) {
    await supabase.from('fridge_basket_entries').insert(localData.basketEntries.map(e => ({
      lot_id: e.lotId, user_id: userId, added_at: e.addedAt, sort_order: e.sortOrder,
    })))
  }
  // 경영일지 기록(소비/폐기/요리 이벤트)도 함께 이전 — 통계 연속성 유지
  if (localData.stockEvents && localData.stockEvents.length > 0) {
    await supabase.from('fridge_stock_events').insert(localData.stockEvents.map(ev => ({
      id: ev.id, user_id: userId, lot_id: ev.lotId, event_type: ev.eventType,
      timestamp: ev.timestamp, before_data: ev.before ?? null, after_data: ev.after ?? null,
      recipe_id: ev.recipeId ?? null, transaction_id: ev.transactionId, actor: ev.actor,
    })))
  }
  if (localData.userRecipes && localData.userRecipes.length > 0) {
    await supabase.from('fridge_user_recipes').upsert(localData.userRecipes.map(r => ({
      id: r.id, user_id: userId, data: r, created_at: r.createdAt, updated_at: r.updatedAt,
    })), { onConflict: 'id' })
  }
  if (localData.favoriteRecipeIds && localData.favoriteRecipeIds.length > 0) {
    await supabase.from('fridge_settings')
      .upsert({ user_id: userId, favorite_recipe_ids: localData.favoriteRecipeIds }, { onConflict: 'user_id' })
  }
}
