import {
  DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor,
  useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, verticalListSortingStrategy,
  useSortable, arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBasketEntries, useBasketLots, removeFromBasket, reorderBasket } from '../hooks/useBasket'
import { consumeStockLot, discardStockLot } from '../hooks/useStockLots'
import { useCompartments, useHydrated } from '../hooks/useStorages'
import { BasketIllustration, type BasketItem } from '../components/basket/BasketIllustration'
import UiIcon from '../components/UiIcon'
import IngredientIcon from '../components/IngredientIcon'
import { navImage } from '../lib/feltAssets'
import type { StockLot, Compartment, PriorityLevel } from '../db/types'
import styles from './Basket.module.css'

const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  1: '여유 있어요', 2: '천천히 먹어요', 3: '곧 먹어요', 4: '먼저 먹어요',
}
const PRIORITY_COLOR: Record<PriorityLevel, string> = {
  1: 'var(--color-priority-1)', 2: 'var(--color-priority-2)',
  3: 'var(--color-priority-3)', 4: 'var(--color-priority-4)',
}

export default function BasketPage() {
  const navigate = useNavigate()
  const entries = useBasketEntries()
  const [toast, setToast] = useState<{ msg: string; onUndo?: () => void } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingOps = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())

  const lots = useBasketLots(entries)
  const allCompartments = useCompartments()
  const hydrated = useHydrated()
  const basketItems: BasketItem[] = lots.map(l => ({ id: l.id, icon: l.icon, ingredientId: l.ingredientId, categoryId: l.categoryId }))

  /* Ordered lot IDs — 재고 변경 대기(pending) 항목은 목록에서 즉시 숨김 */
  const orderedIds = entries
    .map(e => e.lotId)
    .filter(id => lots.some(l => l.id === id) && !pendingIds.has(id))

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 25 } }),
    useSensor(KeyboardSensor),
  )

  function showToast(msg: string, onUndo?: () => void) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ msg, onUndo })
    toastTimer.current = setTimeout(() => setToast(null), onUndo ? 5500 : 2200)
  }

  // 바구니에서 빼기 — 재고는 유지 (안전 액션)
  async function handleRemove(lot: StockLot) {
    await removeFromBasket(lot.id)
    showToast(`${lot.displayName}을(를) 바구니에서 뺐어요`)
  }

  // 소비/폐기 = 재고 변경 → 낙관적 숨김 + 4초 실행취소 후 커밋 (확인 절차)
  function stockChange(lot: StockLot, kind: 'consume' | 'discard') {
    setPendingIds(prev => new Set([...prev, lot.id]))
    const timer = setTimeout(() => {
      if (kind === 'consume') consumeStockLot(lot.id); else discardStockLot(lot.id)
      pendingOps.current.delete(lot.id)
    }, 4000)
    pendingOps.current.set(lot.id, timer)
    const msg = kind === 'consume' ? `${lot.displayName} 소비 완료` : `${lot.displayName} 폐기`
    showToast(msg, () => {
      clearTimeout(pendingOps.current.get(lot.id))
      pendingOps.current.delete(lot.id)
      setPendingIds(prev => { const n = new Set(prev); n.delete(lot.id); return n })
    })
  }
  const handleConsume = (lot: StockLot) => stockChange(lot, 'consume')
  const handleDiscard = (lot: StockLot) => stockChange(lot, 'discard')

  function handleCookRecommend() {
    // HashRouter는 navigate state가 유실될 수 있어 sessionStorage로 전달
    try { sessionStorage.setItem('fridge:recipeRec', 'basket') } catch { /* ignore */ }
    navigate('/recipe')
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = orderedIds.indexOf(String(active.id))
    const newIdx = orderedIds.indexOf(String(over.id))
    const next = arrayMove(orderedIds, oldIdx, newIdx)
    await reorderBasket(next)
  }

  if (entries.length === 0) {
    return (
      <div className="page">
        <header className="page-header">
          <h1 className={styles.pageTitle}>냉털 바구니</h1>
        </header>
        {!hydrated ? (
          <div className={styles.empty} aria-busy="true" aria-live="polite">
            <img src={navImage('basket')} alt="" aria-hidden="true" width={56} height={56} className={styles.emptyIcon} style={{ objectFit: 'contain' }} />
            <p>바구니를 불러오는 중…</p>
          </div>
        ) : (
          <div className={styles.empty}>
            <img src={navImage('basket')} alt="" aria-hidden="true" width={56} height={56} className={styles.emptyIcon} style={{ objectFit: 'contain' }} />
            <p>먹고 싶은 재료를<br />바구니에 담아보세요</p>
            <p className={styles.emptyHint}>
              재고 목록에서 재료를 탭해 담으세요
            </p>
          </div>
        )}
      </div>
    )
  }

  const visibleCount = orderedIds.length

  return (
    <div className="page">
      <header className="page-header">
        <h1 className={styles.pageTitle}>냉털 바구니</h1>
        <span className={styles.count}>{visibleCount}개</span>
      </header>

      <div className="page-content">
        {/* 상단: 바구니 일러스트(축소) + 요리 추천 */}
        <section className={styles.hero}>
          <div className={styles.heroBasket}>
            <BasketIllustration items={basketItems} width={120} maxIcons={5} />
          </div>
          <button className={styles.cookCta} onClick={handleCookRecommend}>
            담은 재료로 요리 추천
          </button>
        </section>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={orderedIds} strategy={verticalListSortingStrategy}>
            {orderedIds.map(id => {
              const lot = lots.find(l => l.id === id)
              if (!lot) return null
              return (
                <SortableBasketItem
                  key={id}
                  lot={lot}
                  compartment={allCompartments.find(c => c.id === lot.compartmentId)}
                  onRemove={() => handleRemove(lot)}
                  onConsume={() => handleConsume(lot)}
                  onDiscard={() => handleDiscard(lot)}
                />
              )
            })}
          </SortableContext>
        </DndContext>

        <p className={styles.hint}>길게 눌러서 순서 변경 · 빼기는 재고를 그대로 둬요</p>
      </div>

      {toast && (
        <div className={styles.toast} role="status" aria-live="polite" data-toast>
          <span>{toast.msg}</span>
          {toast.onUndo && (
            <button className={styles.toastUndo} onClick={() => { toast.onUndo?.(); setToast(null) }}>
              실행 취소
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function SortableBasketItem({ lot, compartment, onRemove, onConsume, onDiscard }: { lot: StockLot; compartment: Compartment | undefined; onRemove: () => void; onConsume: () => void; onDiscard: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lot.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const qtyLabel = lot.quantityMode === 'rough'
    ? (lot.roughQuantity === 'little' ? '조금' : lot.roughQuantity === 'some' ? '보통' : '많음')
    : lot.amount !== null ? `${lot.amount}${lot.unit ?? ''}` : ''

  const priorityLevel = lot.priorityLevel as PriorityLevel | null

  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div ref={setNodeRef} style={style} className={styles.item}>
      {/* 드래그 핸들 */}
      <span className={styles.handle} {...attributes} {...listeners} aria-label="순서 변경">⠿</span>

      <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={22} className={styles.icon} />

      <div className={styles.info}>
        <span className={styles.name}>{lot.displayName}</span>
        <div className={styles.meta}>
          {compartment && <span>{compartment.name}</span>}
          {qtyLabel && <span>{qtyLabel}</span>}
          {priorityLevel && (
            <span className={styles.priorityDot} style={{ background: PRIORITY_COLOR[priorityLevel] }} aria-label={PRIORITY_LABEL[priorityLevel]} />
          )}
        </div>
      </div>

      {/* 주요 액션: 소비 완료(세이지 라인 버튼) */}
      <button className={styles.consumeLine} onClick={onConsume} aria-label={`${lot.displayName} 다 먹었어요`}>
        <UiIcon name="consume" size={15} /> 다 먹었어요
      </button>

      {/* 더보기: 빼기 / 폐기 */}
      <div className={styles.moreWrap}>
        <button className={styles.moreBtn} onClick={() => setMenuOpen(v => !v)} aria-label="더보기" aria-expanded={menuOpen}><UiIcon name="more-vertical" size={18} /></button>
        {menuOpen && (
          <>
            <div className={styles.menuBackdrop} onClick={() => setMenuOpen(false)} />
            <div className={styles.menu} role="menu">
              <button className={styles.menuItem} role="menuitem" onClick={() => { setMenuOpen(false); onRemove() }}>
                <UiIcon name="remove" size={16} /> 바구니에서 빼기
              </button>
              <button className={`${styles.menuItem} ${styles.menuDanger}`} role="menuitem" onClick={() => { setMenuOpen(false); onDiscard() }}>
                <UiIcon name="discard" size={16} /> 폐기
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
