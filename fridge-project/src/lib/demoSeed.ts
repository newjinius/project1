import { supabase } from './supabase'
import {
  seedDefaultCategories, cloudAddStorage, cloudAddCompartment, cloudAddStockLot, cloudAddToBasket,
} from './cloudDb'

type RoughQ = 'little' | 'some' | 'lots'
type DKind = 'useBy' | 'bestBefore' | null

// 둘러보기(익명) 계정에 샘플 냉장고 데이터를 심는다. 멱등: 저장고가 이미 있으면 건너뜀.
// 히든 경로 /demo 에서만 호출(공개 진입점 없음). 로컬 Dexie는 건드리지 않음.
export async function seedFridgeDemo(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  const { count } = await supabase
    .from('fridge_storages').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
  if ((count ?? 0) > 0) return

  await seedDefaultCategories(user.id)

  const storage = await cloudAddStorage({ name: '우리집 냉장고', type: 'fridge', color: '#B0CAD8', layoutPreset: 'fridge_2door' })
  const fridge = await cloudAddCompartment({ storageId: storage.id, name: '냉장', mode: 'fridge' })
  const freezer = await cloudAddCompartment({ storageId: storage.id, name: '냉동', mode: 'freezer' })

  const ds = (off: number) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10) }
  const base = {
    ingredientId: null, quantityMode: 'rough' as const, amount: null, unit: null,
    storedAt: Date.now(), openedAt: null, state: 'unopened' as const, note: '',
  }

  const items: Array<{
    displayName: string; compartmentId: string; categoryId: string; icon: string
    dateKind: DKind; dateValue: string | null; roughQuantity: RoughQ
  }> = [
    { displayName: '우유', compartmentId: fridge.id, categoryId: 'dairy', icon: '🥛', dateKind: 'useBy', dateValue: ds(2), roughQuantity: 'some' },
    { displayName: '달걀', compartmentId: fridge.id, categoryId: 'dairy', icon: '🥚', dateKind: 'useBy', dateValue: ds(12), roughQuantity: 'lots' },
    { displayName: '양파', compartmentId: fridge.id, categoryId: 'vegfruit', icon: '🧅', dateKind: null, dateValue: null, roughQuantity: 'lots' },
    { displayName: '두부', compartmentId: fridge.id, categoryId: 'processed', icon: '🧈', dateKind: 'useBy', dateValue: ds(4), roughQuantity: 'some' },
    { displayName: '포기김치', compartmentId: fridge.id, categoryId: 'banchan', icon: '🥬', dateKind: null, dateValue: null, roughQuantity: 'lots' },
    { displayName: '냉동만두', compartmentId: freezer.id, categoryId: 'processed', icon: '🥟', dateKind: 'bestBefore', dateValue: ds(60), roughQuantity: 'lots' },
    { displayName: '닭가슴살', compartmentId: freezer.id, categoryId: 'meat', icon: '🍗', dateKind: 'bestBefore', dateValue: ds(40), roughQuantity: 'some' },
  ]

  const created = []
  for (const it of items) created.push(await cloudAddStockLot({ ...base, ...it }))

  // 냉털 바구니: 곧 먹을 재료 몇 개 담아둠
  if (created[0]) await cloudAddToBasket(created[0].id) // 우유
  if (created[3]) await cloudAddToBasket(created[3].id) // 두부
}
