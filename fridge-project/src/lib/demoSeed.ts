import { supabase } from './supabase'
import {
  seedDefaultCategories, cloudAddStorage, cloudAddCompartment, cloudAddStockLot, cloudAddToBasket,
} from './cloudDb'
import { findIngredientByName } from '../hooks/useIngredients'
import { nanoid } from '../utils/nanoid'
import type { StockLot } from '../db/types'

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

  // ── 저장고 3개 ──
  const fridgeStorage = await cloudAddStorage({ name: '우리집 냉장고', type: 'fridge', color: '#B0CAD8', layoutPreset: 'fridge_2door' })
  const fridge = await cloudAddCompartment({ storageId: fridgeStorage.id, name: '냉장', mode: 'fridge' })
  const freezer = await cloudAddCompartment({ storageId: fridgeStorage.id, name: '냉동', mode: 'freezer' })

  const kimchiStorage = await cloudAddStorage({ name: '김치냉장고', type: 'kimchi_fridge', color: '#C9B6D4', layoutPreset: 'kimchi_lid' })
  const kimchi = await cloudAddCompartment({ storageId: kimchiStorage.id, name: '김치칸', mode: 'kimchi' })

  const pantryStorage = await cloudAddStorage({ name: '팬트리', type: 'pantry', color: '#D8C7A8', layoutPreset: 'pantry' })
  const pantry = await cloudAddCompartment({ storageId: pantryStorage.id, name: '선반', mode: 'room_temp' })

  const ds = (off: number) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10) }
  const base = {
    quantityMode: 'rough' as const, amount: null, unit: null,
    storedAt: Date.now(), openedAt: null, state: 'unopened' as const, note: '',
  }
  const resolveId = (name: string) => findIngredientByName(name)?.id ?? null

  type Item = { name: string; comp: string; cat: string; icon: string; date: DKind; off: number | null; q: RoughQ }
  const items: Item[] = [
    // 냉장 — 기한 입력(소비기한) + 미입력 혼합
    { name: '우유', comp: fridge.id, cat: 'dairy', icon: '🥛', date: 'useBy', off: 2, q: 'some' },
    { name: '달걀', comp: fridge.id, cat: 'dairy', icon: '🥚', date: 'useBy', off: 12, q: 'lots' },
    { name: '두부', comp: fridge.id, cat: 'processed', icon: '🧈', date: 'useBy', off: 4, q: 'some' },
    { name: '애호박', comp: fridge.id, cat: 'vegfruit', icon: '🥒', date: 'useBy', off: 5, q: 'some' },
    { name: '당근', comp: fridge.id, cat: 'vegfruit', icon: '🥕', date: null, off: null, q: 'lots' },
    { name: '대파', comp: fridge.id, cat: 'vegfruit', icon: '🌿', date: null, off: null, q: 'some' },
    { name: '베이컨', comp: fridge.id, cat: 'meat', icon: '🥓', date: 'useBy', off: 7, q: 'some' },
    { name: '모짜렐라치즈', comp: fridge.id, cat: 'dairy', icon: '🧀', date: 'useBy', off: 15, q: 'some' },
    { name: '플레인요거트', comp: fridge.id, cat: 'dairy', icon: '🥛', date: 'useBy', off: 3, q: 'some' },
    { name: '방울토마토', comp: fridge.id, cat: 'vegfruit', icon: '🍅', date: 'useBy', off: 6, q: 'some' },
    { name: '시금치', comp: fridge.id, cat: 'vegfruit', icon: '🥬', date: 'useBy', off: 2, q: 'little' },
    { name: '사과', comp: fridge.id, cat: 'vegfruit', icon: '🍎', date: null, off: null, q: 'some' },
    { name: '느타리버섯', comp: fridge.id, cat: 'vegfruit', icon: '🍄', date: 'useBy', off: 8, q: 'some' },
    // 냉동 — 유통기한
    { name: '냉동만두', comp: freezer.id, cat: 'processed', icon: '🥟', date: 'bestBefore', off: 60, q: 'lots' },
    { name: '닭가슴살', comp: freezer.id, cat: 'meat', icon: '🍗', date: 'bestBefore', off: 40, q: 'some' },
    { name: '다진 소고기', comp: freezer.id, cat: 'meat', icon: '🥩', date: 'bestBefore', off: 30, q: 'some' },
    { name: '새우', comp: freezer.id, cat: 'seafood', icon: '🦐', date: 'bestBefore', off: 50, q: 'some' },
    { name: '식빵', comp: freezer.id, cat: 'grain', icon: '🍞', date: 'bestBefore', off: 20, q: 'some' },
    // 김치냉장고
    { name: '포기김치', comp: kimchi.id, cat: 'banchan', icon: '🥬', date: null, off: null, q: 'lots' },
    { name: '깍두기', comp: kimchi.id, cat: 'banchan', icon: '🥘', date: null, off: null, q: 'some' },
    // 팬트리(실온) — 채소/곡류 + 소스·조미료(재고 전용)
    { name: '양파', comp: pantry.id, cat: 'vegfruit', icon: '🧅', date: null, off: null, q: 'lots' },
    { name: '감자', comp: pantry.id, cat: 'vegfruit', icon: '🥔', date: null, off: null, q: 'lots' },
    { name: '고구마', comp: pantry.id, cat: 'vegfruit', icon: '🍠', date: null, off: null, q: 'some' },
    { name: '밀가루', comp: pantry.id, cat: 'grain', icon: '🌾', date: null, off: null, q: 'some' },
    { name: '설탕', comp: pantry.id, cat: 'sauce', icon: '🧂', date: null, off: null, q: 'lots' },
    { name: '소금', comp: pantry.id, cat: 'sauce', icon: '🧂', date: null, off: null, q: 'lots' },
    { name: '간장', comp: pantry.id, cat: 'sauce', icon: '🫗', date: null, off: null, q: 'some' },
    { name: '고추장', comp: pantry.id, cat: 'sauce', icon: '🌶️', date: null, off: null, q: 'some' },
    { name: '식용유', comp: pantry.id, cat: 'sauce', icon: '🛢️', date: null, off: null, q: 'some' },
    { name: '참기름', comp: pantry.id, cat: 'sauce', icon: '🧴', date: null, off: null, q: 'some' },
    { name: '올리브유', comp: pantry.id, cat: 'sauce', icon: '🫒', date: null, off: null, q: 'some' },
  ]

  const byName = new Map<string, StockLot>()
  for (const it of items) {
    const lot = await cloudAddStockLot({
      ...base,
      ingredientId: resolveId(it.name),
      displayName: it.name,
      compartmentId: it.comp,
      categoryId: it.cat,
      icon: it.icon,
      roughQuantity: it.q,
      dateKind: it.date,
      dateValue: it.off === null ? null : ds(it.off),
      // 소스·조미료는 기본 등급 미지정(null) — 선택적 등급 관리 대상
      priorityLevel: it.cat === 'sauce' ? null : undefined,
    })
    byName.set(it.name, lot)
  }

  // ── 냉털 바구니: 사용자가 먹고 싶어 직접 담은 재료 5개 (수동) ──
  for (const n of ['두부', '애호박', '방울토마토', '닭가슴살', '시금치']) {
    const lot = byName.get(n)
    if (lot) await cloudAddToBasket(lot.id)
  }

  // ── 경영일지용 소비·폐기 기록 (과거 타임스탬프 직접 삽입) ──
  await seedHistory(user.id, resolveId, fridge.id)
}

// 소비/폐기 이력: 활성 재고와 분리된 과거 lot을 만들어 소비/폐기 처리 (주별 차트/소진율 체험용)
async function seedHistory(userId: string, resolveId: (n: string) => string | null, compartmentId: string) {
  type Hist = { name: string; icon: string; cat: string; type: 'consumed' | 'discarded'; daysAgo: number; recipeId?: string }
  const hist: Hist[] = [
    { name: '양배추', icon: '🥬', cat: 'vegfruit', type: 'consumed', daysAgo: 2, recipeId: 'mfds:3459' },
    { name: '달걀', icon: '🥚', cat: 'dairy', type: 'consumed', daysAgo: 4, recipeId: 'mfds:3459' },
    { name: '상추', icon: '🥬', cat: 'vegfruit', type: 'discarded', daysAgo: 5 },
    { name: '우유', icon: '🥛', cat: 'dairy', type: 'consumed', daysAgo: 9 },
    { name: '햄', icon: '🍖', cat: 'meat', type: 'discarded', daysAgo: 12 },
    { name: '고구마', icon: '🍠', cat: 'vegfruit', type: 'consumed', daysAgo: 18 },
    { name: '두부', icon: '🧈', cat: 'processed', type: 'discarded', daysAgo: 26 },
  ]
  const now = Date.now()
  for (const h of hist) {
    const ts = now - h.daysAgo * 86400000
    const lotId = nanoid()
    const status = h.type === 'consumed' ? 'consumed' : 'discarded'
    // lot 직접 삽입 (status=소비/폐기 → 재고 화면에는 안 보이고 경영일지 lotMap에서만 참조)
    await supabase.from('fridge_stock_lots').insert({
      id: lotId, user_id: userId, ingredient_id: resolveId(h.name), display_name: h.name,
      compartment_id: compartmentId, category_id: h.cat, icon: h.icon,
      quantity_mode: 'rough', amount: null, unit: null, rough_quantity: 'some',
      created_at: ts, stored_at: ts, date_kind: null, date_value: null, opened_at: null,
      state: 'unopened', note: '', priority_level: 1, priority_source: 'default',
      safety_check: 'none', sort_order: 0, status,
    })
    await supabase.from('fridge_stock_events').insert({
      id: nanoid(), user_id: userId, lot_id: lotId, event_type: h.type,
      timestamp: ts, before_data: null, after_data: { status },
      recipe_id: h.recipeId ?? null, transaction_id: nanoid(), actor: 'user',
    })
  }
}
