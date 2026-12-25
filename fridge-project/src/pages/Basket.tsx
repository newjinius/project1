import {
  DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor,
  useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, verticalListSortingStrategy,
  useSortable, arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState } from 'react'
import { useBasketEntries, useBasketLots, removeFromBasket, reorderBasket } from '../hooks/useBasket'
import { consumeStockLot, discardStockLot } from '../hooks/useStockLots'
import { useCompartments, useHydrated } from '../hooks/useStorages'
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
  const entries = useBasketEntries()
  const [toast, setToast] = useState('')
  const [_lastRemoved, setLastRemoved] = useState<{ lotId: string; name: string } | null>(null)

  const lots = useBasketLots(entries)
  const allCompartments = useCompartments()
  const hydrated = useHydrated()

  /* Ordered lot IDs from entries */
  const orderedIds = entries.map(e => e.lotId).filter(id => lots.some(l => l.id === id))

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 25 } }),
    useSensor(KeyboardSensor),
  )

  function showToast(msg: string) {
    setToast(msg); setTimeout(() => setToast(''), 2500)
  }

  async function handleRemove(lot: StockLot) {
    setLastRemoved({ lotId: lot.id, name: lot.displayName })
    await removeFromBasket(lot.id)
    showToast(`${lot.displayName} 제거됨`)
  }

  // 소비 완료 / 폐기 → 재고에서 내려가며 바구니에서도 자동 제거(consume/discard가 basketEntry 삭제)
  async function handleConsume(lot: StockLot) {
    await consumeStockLot(lot.id)
    showToast(`✅ ${lot.displayName} 소비 완료`)
  }

  async function handleDiscard(lot: StockLot) {
    await discardStockLot(lot.id)
    showToast(`🗑️ ${lot.displayName} 폐기됨`)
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
          <h1 className={styles.pageTitle}>🧺 냉털 바구니</h1>
        </header>
        {!hydrated ? (
          <div className={styles.empty} aria-busy="true" aria-live="polite">
            <span className={styles.emptyIcon}>🧺</span>
            <p>바구니를 불러오는 중…</p>
          </div>
        ) : (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>🧺</span>
            <p>먹고 싶은 재료를<br />바구니에 담아보세요</p>
            <p className={styles.emptyHint}>
              재고 목록에서 재료를 탭해 담으세요
            </p>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1 className={styles.pageTitle}>🧺 냉털 바구니</h1>
        <span className={styles.count}>{entries.length}개</span>
      </header>

      <div className="page-content">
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

        <p className={styles.hint}>길게 눌러서 순서 변경</p>
      </div>

      {toast && (
        <div className={styles.toast} role="status" aria-live="polite">{toast}</div>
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

  return (
    <div ref={setNodeRef} style={style} className={styles.item}>
      {/* Drag handle */}
      <span className={styles.handle} {...attributes} {...listeners} aria-label="순서 변경">
        ⠿
      </span>

      <span className={styles.icon}>{lot.icon}</span>

      <div className={styles.info}>
        <span className={styles.name}>{lot.displayName}</span>
        <div className={styles.meta}>
          {compartment && <span>{compartment.name}</span>}
          {qtyLabel && <span>{qtyLabel}</span>}
          {priorityLevel && (
            <span
              className={styles.priority}
              style={{ background: PRIORITY_COLOR[priorityLevel] }}
            >
              {PRIORITY_LABEL[priorityLevel]}
            </span>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        <button className={`${styles.actionBtn} ${styles.consumeBtn}`} onClick={onConsume} aria-label={`${lot.displayName} 소비 완료`} title="소비 완료">
          ✅
        </button>
        <button className={`${styles.actionBtn} ${styles.discardBtn}`} onClick={onDiscard} aria-label={`${lot.displayName} 폐기`} title="폐기">
          🗑️
        </button>
        <button className={styles.removeBtn} onClick={onRemove} aria-label={`${lot.displayName} 바구니에서 빼기`} title="바구니에서 빼기">
          ✕
        </button>
      </div>
    </div>
  )
}
