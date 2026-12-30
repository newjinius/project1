import { useState, useRef, useEffect, useMemo } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  DndContext, MouseSensor, TouchSensor, KeyboardSensor,
  useSensor, useSensors, type DragEndEvent, type DragStartEvent,
  DragOverlay, useDroppable, pointerWithin, closestCenter, rectIntersection,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, arrayMove,
  rectSortingStrategy, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  useStockLots, consumeStockLot, discardStockLot,
  deleteStockLot, restoreDeletedLot,
  changePriority, reorderLots,
} from '../hooks/useStockLots'
import { addToBasket, removeFromBasket, reorderBasket, clearAllBasket, useBasketLotIds, useBasketEntries, useBasketLots } from '../hooks/useBasket'
import { useCategories, useStorages, useCompartments } from '../hooks/useStorages'
import type { StockLot, PriorityLevel } from '../db/types'
import { formatDate, formatDaysRemaining, formatRegisteredAt, getDaysRemaining, formatDday } from '../utils/date'
import { BasketIllustration, type BasketItem } from '../components/basket/BasketIllustration'
import IngredientIcon from '../components/IngredientIcon'
import UiIcon from '../components/UiIcon'
import { useDragToClose } from '../hooks/useDragToClose'
import { useDragScroll } from '../hooks/useDragScroll'
import styles from './Compartment.module.css'

const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  1: '여유 있어요', 2: '천천히 먹어요', 3: '곧 먹어요', 4: '먼저 먹어요',
}
const PRIORITY_VAR: Record<PriorityLevel, string> = {
  1: '--color-priority-1', 2: '--color-priority-2',
  3: '--color-priority-3', 4: '--color-priority-4',
}
const PRIORITY_COLOR: Record<PriorityLevel, string> = {
  1: 'var(--color-priority-1)', 2: 'var(--color-priority-2)',
  3: 'var(--color-priority-3)', 4: 'var(--color-priority-4)',
}

export default function CompartmentPage() {
  const navigate = useNavigate()
  const { storageId, compartmentId } = useParams<{ storageId: string; compartmentId: string }>()
  const catChipsRef = useDragScroll<HTMLDivElement>()

  const storages = useStorages()
  const compartments = useCompartments(storageId)
  const storage = storages.find(s => s.id === storageId)
  const compartment = compartments.find(c => c.id === compartmentId)
  const rawLots = useStockLots(compartmentId)
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set())
  const [overrides, setOverrides] = useState<Map<string, Partial<StockLot>>>(new Map())
  const lots = rawLots
    .filter(l => !removedIds.has(l.id))
    .map(l => overrides.has(l.id) ? { ...l, ...overrides.get(l.id) } : l)

  useEffect(() => {
    if (overrides.size === 0) return
    setOverrides(prev => {
      const n = new Map(prev)
      let changed = false
      for (const [id, changes] of n) {
        const raw = rawLots.find(l => l.id === id)
        if (!raw) continue
        const synced = Object.entries(changes).every(([k, v]) => (raw as unknown as Record<string, unknown>)[k] === v)
        if (synced) { n.delete(id); changed = true }
      }
      return changed ? n : prev
    })
  }, [rawLots])

  const categories = useCategories()
  // 소스·조미료(재고 전용) 카테고리는 소비우선등급·기한·바구니에서 제외
  const inventoryOnlyCatIds = useMemo(
    () => new Set(categories.filter(c => c.managementMode === 'inventoryOnly').map(c => c.id)),
    [categories],
  )
  const basketIds = useBasketLotIds()
  // 바구니 낙관적 반영 — 로그인 시 realtime이 늦거나 안 와도 즉시 UI 갱신(true=담김/false=제거)
  const [basketOverride, setBasketOverride] = useState<Map<string, boolean>>(new Map())
  const effectiveBasketIds = useMemo(() => {
    if (basketOverride.size === 0) return basketIds
    const s = new Set(basketIds)
    for (const [id, inB] of basketOverride) { if (inB) s.add(id); else s.delete(id) }
    return s
  }, [basketIds, basketOverride])
  // 실제 basketIds가 낙관적 값과 일치하면 override 정리
  useEffect(() => {
    if (basketOverride.size === 0) return
    setBasketOverride(prev => {
      const n = new Map(prev); let changed = false
      for (const [id, inB] of n) { if (basketIds.has(id) === inB) { n.delete(id); changed = true } }
      return changed ? n : prev
    })
  }, [basketIds])
  // 최초=등급별, 이후 마지막 사용 탭 기억
  const [viewMode, setViewModeRaw] = useState<'category' | 'priority' | 'deadline'>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('fridge:compartmentView') : null
    return saved === 'category' || saved === 'deadline' ? saved : 'priority'
  })
  const setViewMode = (m: 'category' | 'priority' | 'deadline') => {
    setViewModeRaw(m)
    try { localStorage.setItem('fridge:compartmentView', m) } catch { /* ignore */ }
  }
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const [actionLot, setActionLot] = useState<StockLot | null>(null)
  const { panelRef: sheetRef, handleRef: sheetHandleRef, handleClick: sheetHandleClick } = useDragToClose(() => setActionLot(null))
  const [isDragging, setIsDragging] = useState(false)
  const [basketPopupOpen, setBasketPopupOpen] = useState(false)
  const [newBasketItem, setNewBasketItem] = useState<string | null>(null)
  const [toast, setToast] = useState<{ msg: string; onUndo?: () => void } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const newBasketTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingOps = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  function triggerBasketAnim(lotId: string) {
    if (newBasketTimer.current) clearTimeout(newBasketTimer.current)
    setNewBasketItem(lotId)
    newBasketTimer.current = setTimeout(() => setNewBasketItem(null), 700)
  }

  function dismissToast() {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(null)
  }

  function showToast(msg: string, onUndo?: () => void) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ msg, onUndo })
    toastTimer.current = setTimeout(() => setToast(null), onUndo ? 5500 : 2200)
  }

  // dismiss on click/pointerdown outside the toast
  useEffect(() => {
    if (!toast) return
    function onPointerDown(e: PointerEvent) {
      if ((e.target as HTMLElement).closest('[data-toast]')) return
      dismissToast()
    }
    document.addEventListener('pointerdown', onPointerDown, { capture: true })
    return () => document.removeEventListener('pointerdown', onPointerDown, { capture: true })
  }, [toast])

  // 재료 추가 후 복귀: 방금 추가한 재료가 현재 탭에서 안 보이면 보이는 탭으로 전환 + 토스트.
  // (무기한 재료는 기한별에서, 조미료는 등급별·기한별에서 제외되므로 "반영 안 됨"처럼 보이는 것 방지)
  useEffect(() => {
    let info: { name: string; isSeasoning: boolean; hasDate: boolean } | null = null
    try {
      const raw = sessionStorage.getItem('fridge:justAdded')
      if (raw) { info = JSON.parse(raw); sessionStorage.removeItem('fridge:justAdded') }
    } catch { /* ignore */ }
    if (!info) return
    const hiddenInPriority = info.isSeasoning
    const hiddenInDeadline = info.isSeasoning || !info.hasDate
    if ((viewMode === 'priority' && hiddenInPriority) || (viewMode === 'deadline' && hiddenInDeadline)) {
      setViewMode('category')
      showToast(`${info.name} 추가됨 · 카테고리별에서 보여요`)
    } else {
      showToast(`${info.name} 추가됨`)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 검색은 모든 탭에 적용, 카테고리 필터는 카테고리별 탭에서만
  const searchedLots = search
    ? lots.filter(l => l.displayName.toLowerCase().includes(search.toLowerCase()))
    : lots
  const filtered = filterCat ? searchedLots.filter(l => l.categoryId === filterCat) : searchedLots
  // 등급별 뷰: 일반 재료 + 등급이 지정된 소스류는 등급 보드에, 미지정 소스류는 접이식 소스 섹션에.
  const isSauce = (l: StockLot) => inventoryOnlyCatIds.has(l.categoryId)
  const managedLots = searchedLots.filter(l => !isSauce(l) || l.priorityLevel !== null)
  const unassignedSauceLots = searchedLots.filter(l => isSauce(l) && l.priorityLevel === null)
  // 기한별 뷰는 기존대로 조미료 제외
  const deadlineLots = searchedLots.filter(l => !isSauce(l))

  const grouped: Record<string, StockLot[]> = {}
  for (const l of filtered) {
    if (!grouped[l.categoryId]) grouped[l.categoryId] = []
    grouped[l.categoryId].push(l)
  }

  function handleConsume(lot: StockLot) {
    setRemovedIds(prev => new Set([...prev, lot.id]))
    setActionLot(null)
    const timer = setTimeout(() => {
      consumeStockLot(lot.id)
      pendingOps.current.delete(lot.id)
    }, 4000)
    pendingOps.current.set(lot.id, timer)
    showToast(`✅ ${lot.displayName} 소비 완료`, () => {
      clearTimeout(pendingOps.current.get(lot.id))
      pendingOps.current.delete(lot.id)
      setRemovedIds(prev => { const n = new Set(prev); n.delete(lot.id); return n })
    })
  }

  function handleDiscard(lot: StockLot) {
    setRemovedIds(prev => new Set([...prev, lot.id]))
    setActionLot(null)
    const timer = setTimeout(() => {
      discardStockLot(lot.id)
      pendingOps.current.delete(lot.id)
    }, 4000)
    pendingOps.current.set(lot.id, timer)
    showToast(`🗑️ ${lot.displayName} 폐기됨`, () => {
      clearTimeout(pendingOps.current.get(lot.id))
      pendingOps.current.delete(lot.id)
      setRemovedIds(prev => { const n = new Set(prev); n.delete(lot.id); return n })
    })
  }

  function handleDelete(lot: StockLot) {
    setRemovedIds(prev => new Set([...prev, lot.id]))
    setActionLot(null)
    let snapshot: { lot: StockLot; hadBasket: boolean } | null = null
    const timer = setTimeout(async () => {
      snapshot = await deleteStockLot(lot.id)
      pendingOps.current.delete(lot.id)
    }, 4000)
    pendingOps.current.set(lot.id, timer)
    showToast(`${lot.displayName} 삭제됨`, () => {
      clearTimeout(pendingOps.current.get(lot.id))
      pendingOps.current.delete(lot.id)
      setRemovedIds(prev => { const n = new Set(prev); n.delete(lot.id); return n })
      if (snapshot) restoreDeletedLot(snapshot.lot, snapshot.hadBasket)
    })
  }

  function handlePriority(lot: StockLot, level: PriorityLevel | null) {
    const oldLevel = lot.priorityLevel as PriorityLevel | null
    setOverrides(prev => new Map(prev).set(lot.id, { priorityLevel: level }))
    setActionLot(null)
    changePriority(lot.id, level).catch(() => {
      setOverrides(prev => { const n = new Map(prev); n.delete(lot.id); return n })
    })
    showToast(
      level === null ? `${lot.displayName} 등급 해제` : `${lot.displayName} → ${PRIORITY_LABEL[level]}`,
      () => {
        setOverrides(prev => new Map(prev).set(lot.id, { priorityLevel: oldLevel }))
        changePriority(lot.id, oldLevel).catch(() => {
          setOverrides(prev => { const n = new Map(prev); n.delete(lot.id); return n })
        })
      },
    )
  }

  function setBasketOpt(id: string, inBasket: boolean) {
    setBasketOverride(prev => new Map(prev).set(id, inBasket))
  }

  async function handleBasketToggle(lot: StockLot) {
    if (effectiveBasketIds.has(lot.id)) {
      setBasketOpt(lot.id, false) // 낙관적 제거
      setActionLot(null)
      await removeFromBasket(lot.id)
      showToast(`${lot.displayName} 바구니에서 제거됨`, () => { setBasketOpt(lot.id, true); addToBasket(lot.id) })
    } else {
      setBasketOpt(lot.id, true) // 낙관적 담기
      setActionLot(null)
      const result = await addToBasket(lot.id)
      if (result === 'duplicate') {
        showToast('이미 바구니에 있어요')
      } else {
        triggerBasketAnim(lot.id)
        showToast(`🧺 ${lot.displayName} 담김`, () => { setBasketOpt(lot.id, false); removeFromBasket(lot.id) })
      }
    }
  }

  return (
    <div className={`page ${styles.page}`}>
      <header className="page-header">
        <button onClick={() => navigate('/')} className={styles.backBtn} aria-label="홈으로"><UiIcon name="back" size={20} /></button>
        <div>
          <div className={styles.storageName}>{storage?.name}</div>
          <h1 className={styles.compName}>
            {compartment?.name}
            <span className={styles.compCount}>재료 {lots.length}개</span>
          </h1>
        </div>
      </header>

      <div className={styles.filterBar}>
        <div className={styles.viewToggle} role="tablist">
          <button
            role="tab" aria-selected={viewMode === 'priority'}
            className={`${styles.viewBtn} ${viewMode === 'priority' ? styles.viewBtnActive : ''}`}
            onClick={() => setViewMode('priority')}
          >등급별</button>
          <button
            role="tab" aria-selected={viewMode === 'category'}
            className={`${styles.viewBtn} ${viewMode === 'category' ? styles.viewBtnActive : ''}`}
            onClick={() => setViewMode('category')}
          >카테고리별</button>
          <button
            role="tab" aria-selected={viewMode === 'deadline'}
            className={`${styles.viewBtn} ${viewMode === 'deadline' ? styles.viewBtnActive : ''}`}
            onClick={() => setViewMode('deadline')}
          >기한별</button>
        </div>
        <input
          className={styles.search}
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="🔍 재료 검색"
          aria-label="재료 검색"
        />
        {viewMode === 'category' && (
          <div className={styles.catChips} ref={catChipsRef}>
            <button
              className={`${styles.chip} ${!filterCat ? styles.chipActive : ''}`}
              onClick={() => setFilterCat('')}
            >전체</button>
            {categories
              .filter(c => grouped[c.id]?.length > 0 || filterCat === c.id)
              .map(c => (
                <button
                  key={c.id}
                  className={`${styles.chip} ${filterCat === c.id ? styles.chipActive : ''}`}
                  onClick={() => setFilterCat(c.id)}
                >
                  {c.icon} {c.name}
                </button>
              ))}
          </div>
        )}
      </div>

      <div className="page-content">
        {lots.length === 0 ? (
          <div className={styles.empty}>
            <p>재료가 없습니다.</p>
            <button className={styles.emptyAdd} onClick={() => navigate(`/stock/add?compartmentId=${compartmentId}&storageId=${storageId}`, { replace: true })}>
              + 재료 추가
            </button>
          </div>
        ) : search && searchedLots.length === 0 ? (
          <div className={styles.empty}><p>검색 결과 없음</p></div>
        ) : viewMode === 'priority' ? (
          <PriorityBoard
            lots={managedLots}
            sauceLots={unassignedSauceLots}
            isSauce={isSauce}
            basketIds={effectiveBasketIds}
            onAction={setActionLot}
            showToast={showToast}
            onDragChange={setIsDragging}
            onBasketAdd={triggerBasketAnim}
            onBasketOverride={setBasketOpt}
            onOverride={(id, changes) => {
              setOverrides(prev => {
                const n = new Map(prev)
                if (changes) n.set(id, changes); else n.delete(id)
                return n
              })
            }}
          />
        ) : viewMode === 'deadline' ? (
          <DeadlineView lots={deadlineLots} basketIds={effectiveBasketIds} onAction={setActionLot} />
        ) : filtered.length === 0 ? (
          <div className={styles.empty}><p>검색 결과 없음</p></div>
        ) : (
          <>
            {categories
              .filter(c => grouped[c.id]?.length > 0)
              .map(c => (
                <section key={c.id} className={styles.catSection}>
                  <h2 className={styles.catHeader}>
                    <span>{c.icon} {c.name}</span>
                    <button
                      className={styles.zoneQuickAdd}
                      onClick={() => navigate(`/stock/add?compartmentId=${compartmentId}&storageId=${storageId}&categoryId=${c.id}`, { replace: true })}
                      aria-label={`${c.name} 재료 추가`}
                    >+</button>
                  </h2>
                  {grouped[c.id].map(lot => (
                    <LotRow
                      key={lot.id}
                      lot={lot}
                      inBasket={effectiveBasketIds.has(lot.id)}
                      onAction={() => setActionLot(lot)}
                      isInventoryOnly={inventoryOnlyCatIds.has(lot.categoryId)}
                    />
                  ))}
                </section>
              ))}
          </>
        )}
        <div className={styles.boardSpacer} aria-hidden="true" />
      </div>

      {/* FAB */}
      <Link
        to={`/stock/add?compartmentId=${compartmentId}&storageId=${storageId}`}
        replace
        className={`${styles.fab} ${isDragging ? styles.fabHidden : ''}`}
        aria-label="재료 추가"
        aria-hidden={isDragging}
      >
        <span className={styles.fabIcon}>+</span>
        <span className={styles.fabLabel}>재료 추가</span>
      </Link>

      {/* Floating basket button — 등급별 탭에서만 (카테고리별·기한별에서는 숨김) */}
      <button
        className={`${styles.basketBtn} ${(isDragging || viewMode !== 'priority') ? styles.basketBtnHidden : ''}`}
        onClick={() => setBasketPopupOpen(true)}
        aria-label={`냉털 바구니 열기 (${effectiveBasketIds.size}개)`}
        aria-hidden={isDragging || viewMode !== 'priority'}
      >
        <BasketIllustration
          items={[]}
          width={62}
          newItemId={newBasketItem}
          maxIcons={0}
        />
        {effectiveBasketIds.size > 0 && (
          <span className={styles.basketBadge}>{effectiveBasketIds.size}</span>
        )}
      </button>

      {basketPopupOpen && (
        <BasketPopup onClose={() => setBasketPopupOpen(false)} />
      )}

      {/* Unified action sheet */}
      {actionLot && (
        <div className={styles.overlay} onClick={() => setActionLot(null)}>
          <div className={styles.sheet} ref={sheetRef} onClick={e => e.stopPropagation()}>
            <div className={styles.sheetHandle} ref={sheetHandleRef} onClick={sheetHandleClick} />
            <div className={styles.sheetTitleRow}>
              <p className={styles.sheetTitle}>{actionLot.icon} {actionLot.displayName}</p>
              <Link
                to={`/stock/${actionLot.id}/edit`}
                state={{ lot: actionLot }}
                replace
                className={styles.sheetEditBtn}
                onClick={() => setActionLot(null)}
                aria-label="편집"
              ><UiIcon name="edit" size={15} /> 수정</Link>
            </div>

            {inventoryOnlyCatIds.has(actionLot.categoryId) ? (
              <>
                <p className={styles.sheetSectionLabel}>소비 우선등급 (선택)</p>
                <div className={styles.sheetPriorityGrid}>
                  {([4, 3, 2, 1] as PriorityLevel[]).map(lv => (
                    <button
                      key={lv}
                      className={`${styles.sheetPriorityItem} ${actionLot.priorityLevel === lv ? styles.sheetPriorityItemActive : ''}`}
                      style={{ '--p-color': `var(${PRIORITY_VAR[lv]})` } as React.CSSProperties}
                      onClick={() => handlePriority(actionLot, lv)}
                    >
                      {PRIORITY_LABEL[lv]}{actionLot.priorityLevel === lv ? ' ✓' : ''}
                    </button>
                  ))}
                </div>
                {actionLot.priorityLevel !== null && (
                  <button className={styles.sheetClearGrade} onClick={() => handlePriority(actionLot, null)}>
                    등급 해제
                  </button>
                )}
                <p className={styles.sheetInventoryNote}>소스·조미료는 기본적으로 등급 관리에서 제외돼요. 빨리 쓰고 싶을 때만 등급을 지정하세요.</p>

                {/* Basket toggle */}
                <div className={styles.basketToggleRow}>
                  <span className={styles.basketToggleLabel}>🧺 냉털 바구니</span>
                  <button
                    className={`${styles.toggle} ${effectiveBasketIds.has(actionLot.id) ? styles.toggleOn : ''}`}
                    onClick={() => handleBasketToggle(actionLot)}
                    aria-pressed={effectiveBasketIds.has(actionLot.id)}
                    aria-label="냉털 바구니 토글"
                  >
                    <span className={styles.toggleThumb} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className={styles.sheetSectionLabel}>소비 순서 변경</p>
                <div className={styles.sheetPriorityGrid}>
                  {([4, 3, 2, 1] as PriorityLevel[]).map(lv => (
                    <button
                      key={lv}
                      className={`${styles.sheetPriorityItem} ${actionLot.priorityLevel === lv ? styles.sheetPriorityItemActive : ''}`}
                      style={{ '--p-color': `var(${PRIORITY_VAR[lv]})` } as React.CSSProperties}
                      onClick={() => handlePriority(actionLot, lv)}
                    >
                      {PRIORITY_LABEL[lv]}{actionLot.priorityLevel === lv ? ' ✓' : ''}
                    </button>
                  ))}
                </div>

                {/* Basket toggle */}
                <div className={styles.basketToggleRow}>
                  <span className={styles.basketToggleLabel}>🧺 냉털 바구니</span>
                  <button
                    className={`${styles.toggle} ${effectiveBasketIds.has(actionLot.id) ? styles.toggleOn : ''}`}
                    onClick={() => handleBasketToggle(actionLot)}
                    aria-pressed={effectiveBasketIds.has(actionLot.id)}
                    aria-label="냉털 바구니 토글"
                  >
                    <span className={styles.toggleThumb} />
                  </button>
                </div>
              </>
            )}

            {/* Consume / discard row */}
            <div className={styles.sheetActionRow}>
              <button className={`${styles.sheetActionBtn} ${styles.sheetActionConsume}`} onClick={() => handleConsume(actionLot)}>
                <UiIcon name="consume" size={16} /> 소비
              </button>
              <button className={`${styles.sheetActionBtn} ${styles.sheetActionDiscard}`} onClick={() => handleDiscard(actionLot)}>
                <UiIcon name="discard" size={16} /> 폐기
              </button>
            </div>

            <button className={styles.sheetDeleteBtn} onClick={() => handleDelete(actionLot)}>
              잘못 등록한 항목 삭제
            </button>

            <button className={styles.sheetCancel} onClick={() => setActionLot(null)}>취소</button>
          </div>
        </div>
      )}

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

/* basket-drop/basket-mini use rectIntersection (forgiving: chip rect overlaps zone rect)
   priority zones use pointerWithin (precise: pointer must be inside zone) */
function basketAwareCollision(args: Parameters<typeof pointerWithin>[0]) {
  const basketContainers = args.droppableContainers.filter(
    c => c.id === 'basket-drop' || c.id === 'basket-mini'
  )
  if (basketContainers.length > 0) {
    const hit = rectIntersection({ ...args, droppableContainers: basketContainers })
    if (hit.length > 0) return hit
  }
  return pointerWithin(args)
}

/* ── Priority Board ── */

function PriorityBoard({ lots, sauceLots, isSauce, basketIds, onAction, showToast, onDragChange, onBasketAdd, onBasketOverride, onOverride }: {
  lots: StockLot[]
  sauceLots: StockLot[]
  isSauce: (lot: StockLot) => boolean
  basketIds: Set<string>
  onAction: (lot: StockLot) => void
  showToast: (msg: string, onUndo?: () => void) => void
  onDragChange: (v: boolean) => void
  onBasketAdd: (lotId: string) => void
  onBasketOverride: (id: string, inBasket: boolean) => void
  onOverride: (id: string, changes: Partial<StockLot> | null) => void
}) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [dragNewItem, setDragNewItem] = useState<string | null>(null)
  // 바구니 확장 상태머신: mini(좌하단) 위 250ms 호버 → 중앙 확장, 벗어나면 유예 후 복귀
  const [basketExpanded, setBasketExpanded] = useState(false)
  const expandTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 점선(바구니 담김) 의미 최초 1회 안내
  const [dashedHintOn, setDashedHintOn] = useState(() => {
    try { return localStorage.getItem('fridge:dashedHintSeen') !== '1' } catch { return false }
  })

  function clearBasketTimers() {
    if (expandTimer.current) { clearTimeout(expandTimer.current); expandTimer.current = null }
    if (collapseTimer.current) { clearTimeout(collapseTimer.current); collapseTimer.current = null }
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 500, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )

  const priorityLots = lots.filter(l => l.priorityLevel !== null)
  const unassigned = lots.filter(l => l.priorityLevel === null)

  const byLevel: Record<string, StockLot[]> = { '4': [], '3': [], '2': [], '1': [] }
  for (const l of priorityLots) byLevel[String(l.priorityLevel)].push(l)

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
    setBasketExpanded(false)
    clearBasketTimers()
    onDragChange(true)
  }

  // 드래그 중 바구니 인식영역 호버 추적 → 확장/축소(깜빡임 방지 유예)
  function handleDragMove(event: { over: { id: string | number } | null }) {
    const overId = event.over ? String(event.over.id) : null
    const onBasket = overId === 'basket-mini' || overId === 'basket-drop'
    if (onBasket) {
      if (collapseTimer.current) { clearTimeout(collapseTimer.current); collapseTimer.current = null }
      if (!basketExpanded && !expandTimer.current) {
        expandTimer.current = setTimeout(() => { setBasketExpanded(true); expandTimer.current = null }, 250)
      }
    } else {
      if (expandTimer.current) { clearTimeout(expandTimer.current); expandTimer.current = null }
      if (basketExpanded && !collapseTimer.current) {
        collapseTimer.current = setTimeout(() => { setBasketExpanded(false); collapseTimer.current = null }, 400)
      }
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveId(null)
    setBasketExpanded(false)
    clearBasketTimers()
    onDragChange(false)
    if (!over) return

    const overId = String(over.id)
    const activeIdStr = String(active.id)

    if (overId === 'basket-drop' || overId === 'basket-mini') {
      const srcLot = lots.find(l => l.id === activeIdStr)
      if (!srcLot) return
      onBasketOverride(srcLot.id, true) // 낙관적 담기
      const result = await addToBasket(srcLot.id)
      if (result === 'added') {
        setDragNewItem(srcLot.id)
        setTimeout(() => setDragNewItem(null), 700)
        onBasketAdd(srcLot.id)
      }
      showToast(
        result === 'duplicate' ? '이미 바구니에 있어요' : `🧺 ${srcLot.displayName} 담김`,
        result === 'duplicate' ? undefined : () => removeFromBasket(srcLot.id),
      )
      return
    }

    // 소스·조미료 영역에 드롭 → 등급 해제(소스류 + 등급 지정된 경우만). 유통기한/바구니는 유지.
    if (overId === 'zone-sauce') {
      const srcLot = lots.find(l => l.id === activeIdStr)
      if (!srcLot || !isSauce(srcLot) || srcLot.priorityLevel === null) return
      const oldLevel = srcLot.priorityLevel as PriorityLevel
      onOverride(activeIdStr, { priorityLevel: null })
      changePriority(activeIdStr, null).catch(() => onOverride(activeIdStr, null))
      showToast(
        `${srcLot.displayName} 등급 해제`,
        () => {
          onOverride(activeIdStr, { priorityLevel: oldLevel })
          changePriority(activeIdStr, oldLevel).catch(() => onOverride(activeIdStr, null))
        },
      )
      return
    }

    const srcLot = lots.find(l => l.id === activeIdStr)
    if (!srcLot) return
    const srcContainer = srcLot.priorityLevel ? String(srcLot.priorityLevel) : 'none'

    let targetContainer: string
    const zoneMatch = overId.match(/^zone-(\d)$/)
    if (zoneMatch) {
      targetContainer = zoneMatch[1]
    } else {
      const targetLot = lots.find(l => l.id === overId)
      if (!targetLot) return
      targetContainer = targetLot.priorityLevel ? String(targetLot.priorityLevel) : 'none'
    }

    if (srcContainer === targetContainer && srcContainer !== 'none') {
      const zoneItems = byLevel[srcContainer]
      const ids = zoneItems.map(l => l.id)
      const oldIdx = ids.indexOf(activeIdStr)
      const newIdx = overId.startsWith('zone-') ? ids.length - 1 : ids.indexOf(overId)
      if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
        await reorderLots(arrayMove(ids, oldIdx, newIdx))
      }
    } else if (targetContainer !== 'none' && srcContainer !== targetContainer) {
      const newLevel = Number(targetContainer) as PriorityLevel
      const oldLevel = srcLot.priorityLevel as PriorityLevel
      // 낙관적 등급 반영은 유지하고, rawLots가 실제로 동기화되면 상위의 useEffect가 override를 정리한다.
      // (성공 즉시 clear하면 realtime 지연 시 옛 등급으로 되돌아가 보임)
      onOverride(activeIdStr, { priorityLevel: newLevel })
      changePriority(activeIdStr, newLevel)
        .catch(() => onOverride(activeIdStr, null))
      showToast(
        `${srcLot.displayName} → ${PRIORITY_LABEL[newLevel]}`,
        () => {
          onOverride(activeIdStr, { priorityLevel: oldLevel })
          changePriority(activeIdStr, oldLevel)
            .catch(() => onOverride(activeIdStr, null))
        },
      )
    }
  }

  function handleDragCancel() {
    setActiveId(null)
    setBasketExpanded(false)
    clearBasketTimers()
    onDragChange(false)
  }

  // 언마운트/화면전환 시 타이머 정리
  useEffect(() => () => clearBasketTimers(), [])

  const activeLot = activeId ? lots.find(l => l.id === activeId) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={basketAwareCollision}
      // 확장 중에는 자동 스크롤 정지, 평소엔 상하 가장자리 자동 스크롤(가속)
      autoScroll={basketExpanded ? false : { threshold: { x: 0, y: 0.18 }, acceleration: 14, interval: 5 }}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className={styles.board}>
        {lots.some(l => basketIds.has(l.id)) && dashedHintOn && (
          <p className={styles.dashedHint} data-toast>
            점선 테두리는 냉털 바구니에 담긴 재료예요.
            <button className={styles.dashedHintClose} onClick={() => { setDashedHintOn(false); try { localStorage.setItem('fridge:dashedHintSeen', '1') } catch { /* ignore */ } }}>확인</button>
          </p>
        )}
        {([4, 3, 2, 1] as PriorityLevel[]).map(lv => (
          <PriorityZone
            key={lv}
            level={lv}
            lots={byLevel[String(lv)]}
            basketIds={basketIds}
            onAction={onAction}
          />
        ))}
        {unassigned.length > 0 && (
          <div className={styles.zone}>
            <div className={styles.zoneHeader} style={{ background: 'var(--color-border-light)' }}>
              <span>미지정</span>
              <span className={styles.zoneCount}>{unassigned.length}</span>
            </div>
            <div className={styles.zoneBody}>
              {unassigned.map(lot => (
                <div key={lot.id} className={styles.lotChip} onClick={() => onAction(lot)}>
                  <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={18} className={styles.lotChipIcon} />
                  <span className={styles.lotChipName}>{lot.displayName}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 소스·조미료 — 미지정 소스류(접이식). 등급 보드로 드래그하면 등급 지정, 여기로 드래그하면 해제. */}
        {(sauceLots.length > 0 || lots.some(isSauce)) && (
          <SauceSection lots={sauceLots} basketIds={basketIds} onAction={onAction} />
        )}

        {/* 드래그 중: 좌하단 작은 인식영역(mini) 항상, 호버 250ms 후 중앙 확장 */}
        {activeId && <FloatingBasketMini active={!basketExpanded} />}
        {activeId && basketExpanded && <FloatingBasketZone newItemId={dragNewItem} />}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeLot ? (
          <div className={styles.lotChipOverlay}>
            <IngredientIcon ingredientId={activeLot.ingredientId} categoryId={activeLot.categoryId} emoji={activeLot.icon} size={18} />
            <span>{activeLot.displayName}</span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

/* ── Priority Zone ── */

function PriorityZone({ level, lots, basketIds, onAction }: {
  level: PriorityLevel
  lots: StockLot[]
  basketIds: Set<string>
  onAction: (lot: StockLot) => void
}) {
  const { storageId, compartmentId } = useParams<{ storageId: string; compartmentId: string }>()
  const navigate = useNavigate()
  const { setNodeRef, isOver } = useDroppable({ id: `zone-${level}` })
  const sortedIds = lots.map(l => l.id)

  return (
    <div
      ref={setNodeRef}
      className={`${styles.zone} ${isOver ? styles.zoneOver : ''}`}
    >
      <div
        className={styles.zoneHeader}
        style={{
          background: `color-mix(in srgb, ${PRIORITY_COLOR[level]} 20%, #fff)`,
          borderLeft: `4px solid ${PRIORITY_COLOR[level]}`,
        }}
      >
        <span>{PRIORITY_LABEL[level]}</span>
        <div className={styles.zoneHeaderRight}>
          <span className={styles.zoneCount}>{lots.length}</span>
          <button
            className={styles.zoneQuickAdd}
            onClick={() => navigate(`/stock/add?compartmentId=${compartmentId}&storageId=${storageId}&defaultPriority=${level}`, { replace: true })}
            aria-label={`${PRIORITY_LABEL[level]} 재료 추가`}
          >+</button>
        </div>
      </div>
      <div className={styles.zoneBody}>
        {lots.length === 0 && (
          <p className={styles.zoneEmpty}>여기로 드래그하거나 + 버튼으로 추가</p>
        )}
        <SortableContext items={sortedIds} strategy={rectSortingStrategy}>
          {lots.map(lot => (
            <SortableLotChip
              key={lot.id}
              lot={lot}
              inBasket={basketIds.has(lot.id)}
              onAction={onAction}
            />
          ))}
        </SortableContext>
      </div>
    </div>
  )
}

/* ── 소스·조미료 접이식 섹션 (등급 미지정 소스류 + 해제 드롭 타깃) ── */

function SauceSection({ lots, basketIds, onAction }: {
  lots: StockLot[]
  basketIds: Set<string>
  onAction: (lot: StockLot) => void
}) {
  const [open, setOpen] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: 'zone-sauce' })
  const ids = lots.map(l => l.id)
  return (
    <div ref={setNodeRef} className={`${styles.sauceSection} ${isOver ? styles.zoneOver : ''}`}>
      <button className={styles.sauceHeader} onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className={styles.sauceTitle}>소스·조미료</span>
        <span className={styles.zoneHeaderRight}>
          <span className={styles.zoneCount}>{lots.length}</span>
          <UiIcon name={open ? 'chevron-down' : 'chevron-right'} size={15} />
        </span>
      </button>
      {open && (
        <div className={styles.zoneBody}>
          {lots.length === 0 ? (
            <p className={styles.zoneEmpty}>등급을 지정하지 않은 소스류가 없어요</p>
          ) : (
            <SortableContext items={ids} strategy={rectSortingStrategy}>
              {lots.map(lot => (
                <SortableLotChip key={lot.id} lot={lot} inBasket={basketIds.has(lot.id)} onAction={onAction} />
              ))}
            </SortableContext>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Sortable Chip ── */

function SortableLotChip({ lot, inBasket, onAction }: {
  lot: StockLot
  inBasket: boolean
  onAction: (lot: StockLot) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lot.id })
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  }

  // 기한이 실제 입력되어 있고 임박(≤3일)·경과한 경우에만 작은 D-day 표시
  const dday = lot.dateValue ? getDaysRemaining(lot.dateValue) : null
  const showDday = dday !== null && dday <= 3
  const ddayLabel = lot.dateValue ? formatDday(lot.dateValue) : ''

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.lotChip} ${isDragging ? styles.lotChipDragging : ''} ${inBasket ? styles.lotChipInBasket : ''}`}
      onClick={() => onAction(lot)}
      aria-label={inBasket ? `${lot.displayName} (냉털 바구니에 담김)` : lot.displayName}
      {...attributes}
      {...listeners}
    >
      <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={18} className={styles.lotChipIcon} />
      <span className={styles.lotChipName}>{lot.displayName}</span>
      {showDday && (
        <span className={`${styles.lotChipDday} ${dday < 0 ? styles.lotChipDdayOver : ''}`}>{ddayLabel}</span>
      )}
    </div>
  )
}

/* ── Floating Basket Mini (좌하단 작은 인식영역, 드래그 중 기본 상태) ── */

function FloatingBasketMini({ active }: { active: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'basket-mini' })
  const basketEntries = useBasketEntries()
  const basketLots = useBasketLots(basketEntries)
  const items: BasketItem[] = basketLots.map(l => ({ id: l.id, icon: l.icon, ingredientId: l.ingredientId, categoryId: l.categoryId }))
  return (
    <div
      ref={setNodeRef}
      className={`${styles.basketMini} ${isOver ? styles.basketMiniOver : ''}`}
      aria-hidden="true"
      style={active ? undefined : { opacity: 0.35 }}
    >
      <BasketIllustration items={items} width={64} isDragOver={isOver} maxIcons={0} />
      {basketLots.length > 0 && <span className={styles.basketMiniBadge}>{basketLots.length}</span>}
    </div>
  )
}

/* ── Floating Basket Zone (확장 상태, 하단 중앙 큰 드롭 영역) ── */

function FloatingBasketZone({ newItemId }: { newItemId: string | null }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'basket-drop' })
  const basketEntries = useBasketEntries()
  const basketLots = useBasketLots(basketEntries)
  const items: BasketItem[] = basketLots.map(l => ({ id: l.id, icon: l.icon, ingredientId: l.ingredientId, categoryId: l.categoryId }))
  return (
    // Outer: position:fixed left:0 right:0 flex-center — NO transform on droppable
    <div className={styles.basketFloatOuter}>
      <div className={styles.basketFloat}>
        <span className={styles.basketFloatLabel}>
          {isOver ? '✓ 놓아서 담기' : '냉털 바구니에 담기'}
        </span>
        {/* Droppable wraps SVG only — label excluded from BCR */}
        <div
          ref={setNodeRef}
          className={`${styles.basketFloatDrop} ${isOver ? styles.basketFloatOver : ''}`}
        >
          <BasketIllustration
            items={items}
            width={260}
            isDragOver={isOver}
            newItemId={newItemId}
            maxIcons={3}
          />
        </div>
      </div>
    </div>
  )
}

/* ── Basket Popup ── */

type BasketViewMode = 'grid' | 'list'

function BasketPopup({ onClose }: { onClose: () => void }) {
  const [viewMode, setViewMode] = useState<BasketViewMode>('grid')
  const entries = useBasketEntries()
  const categories = useCategories()
  const lots = useBasketLots(entries)

  // maintain entry sort order
  const orderedLots = entries
    .map(e => lots.find(l => l.id === e.lotId))
    .filter((l): l is StockLot => l !== undefined)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 500, tolerance: 5 } }),
  )

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const ids = orderedLots.map(l => l.id)
    const oldIdx = ids.indexOf(String(active.id))
    const newIdx = ids.indexOf(String(over.id))
    if (oldIdx !== -1 && newIdx !== -1) {
      await reorderBasket(arrayMove(ids, oldIdx, newIdx))
    }
  }

  // group by category for list mode
  const catMap = new Map(categories.map(c => [c.id, c]))
  const grouped: Map<string, StockLot[]> = new Map()
  for (const lot of orderedLots) {
    if (!grouped.has(lot.categoryId)) grouped.set(lot.categoryId, [])
    grouped.get(lot.categoryId)!.push(lot)
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.basketPopup} onClick={e => e.stopPropagation()}>
        <div className={styles.sheetHandle} />

        {/* Header */}
        <div className={styles.basketPopupHeader}>
          <div className={styles.basketPopupTitleRow}>
            <BasketIllustration items={[]} width={40} maxIcons={0} />
            <span className={styles.basketPopupTitle}>냉털 바구니</span>
            <span className={styles.basketPopupCount}>{entries.length}개</span>
          </div>
          <div className={styles.viewToggleGroup}>
            <button
              className={`${styles.viewToggleBtn} ${styles.viewToggleBtnGrid} ${viewMode === 'grid' ? styles.viewToggleBtnActive : ''}`}
              onClick={() => setViewMode('grid')}
              aria-label="그리드 보기"
              aria-pressed={viewMode === 'grid'}
            />
            <button
              className={`${styles.viewToggleBtn} ${styles.viewToggleBtnList} ${viewMode === 'list' ? styles.viewToggleBtnActive : ''}`}
              onClick={() => setViewMode('list')}
              aria-label="리스트 보기"
              aria-pressed={viewMode === 'list'}
            />
          </div>
        </div>

        {orderedLots.length === 0 ? (
          <p className={styles.basketPopupEmpty}>아직 담긴 재료가 없어요</p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div className={styles.basketPopupContent}>
              {viewMode === 'grid' ? (
                <SortableContext items={orderedLots.map(l => l.id)} strategy={rectSortingStrategy}>
                  <div className={styles.basketGrid}>
                    {orderedLots.map(lot => (
                      <SortableBasketGridItem
                        key={lot.id}
                        lot={lot}
                        onRemove={() => removeFromBasket(lot.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              ) : (
                <SortableContext items={orderedLots.map(l => l.id)} strategy={verticalListSortingStrategy}>
                  {Array.from(grouped.entries()).map(([catId, catLots]) => {
                    const cat = catMap.get(catId)
                    return (
                      <div key={catId} className={styles.basketCatGroup}>
                        <div className={styles.basketCatHeader}>
                          {cat?.icon} {cat?.name ?? '기타'}
                        </div>
                        {catLots.map(lot => (
                          <SortableBasketListItem
                            key={lot.id}
                            lot={lot}
                            onRemove={() => removeFromBasket(lot.id)}
                          />
                        ))}
                      </div>
                    )
                  })}
                </SortableContext>
              )}
            </div>
          </DndContext>
        )}

        <div className={styles.basketPopupActions}>
          <button
            className={styles.basketPopupClear}
            onClick={async () => { await clearAllBasket(); onClose() }}
            disabled={orderedLots.length === 0}
          >
            비우기
          </button>
          <Link to="/basket" className={styles.basketPopupLink} onClick={onClose}>
            전체 보기 →
          </Link>
          <button className={styles.basketPopupClose} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}

function SortableBasketGridItem({ lot, onRemove }: { lot: StockLot; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lot.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${styles.basketGridItem} ${isDragging ? styles.basketGridItemDragging : ''}`}
      {...attributes}
      {...listeners}
    >
      <button
        className={styles.basketGridRemove}
        onPointerDown={e => e.stopPropagation()}
        onClick={e => { e.stopPropagation(); onRemove() }}
        aria-label={`${lot.displayName} 제거`}
      >×</button>
      <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={30} className={styles.basketGridIcon} />
      <span className={styles.basketGridName}>{lot.displayName}</span>
    </div>
  )
}

function SortableBasketListItem({ lot, onRemove }: { lot: StockLot; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lot.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${styles.basketListItem} ${isDragging ? styles.basketListItemDragging : ''}`}
    >
      <span className={styles.basketListHandle} {...attributes} {...listeners} aria-label="순서 변경">⠿</span>
      <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={20} className={styles.basketListIcon} />
      <span className={styles.basketListName}>{lot.displayName}</span>
      <button
        className={styles.basketListRemove}
        onClick={onRemove}
        aria-label={`${lot.displayName} 제거`}
      >×</button>
    </div>
  )
}

/* ── Deadline View ── */

const DEADLINE_GROUPS = [
  { key: 'expired',  label: '🚨 기한 경과',  test: (d: number) => d < 0 },
  { key: 'urgent',   label: '⚠️ 7일 이내',   test: (d: number) => d >= 0 && d <= 7 },
  { key: 'soon',     label: '📅 15일 이내',  test: (d: number) => d >= 8 && d <= 14 },
  { key: 'ok',       label: '✅ 여유 있음',  test: (d: number) => d >= 15 },
]

function DeadlineView({ lots, basketIds, onAction }: {
  lots: StockLot[]
  basketIds: Set<string>
  onAction: (lot: StockLot) => void
}) {
  const withDate = lots
    .filter(l => l.dateKind && l.dateValue)
    .map(l => ({ lot: l, daysLeft: getDaysRemaining(l.dateValue!) }))
    .sort((a, b) => a.daysLeft - b.daysLeft)

  if (withDate.length === 0) {
    return (
      <div className={styles.empty}>
        <p>기한이 등록된 재료가 없습니다.</p>
        <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginTop: 4 }}>
          재료 편집에서 소비기한 / 유통기한을 추가하세요.
        </p>
      </div>
    )
  }

  return (
    <>
      {DEADLINE_GROUPS.map(g => {
        const items = withDate.filter(({ daysLeft }) => g.test(daysLeft))
        if (items.length === 0) return null
        return (
          <section key={g.key} className={styles.catSection}>
            <h2 className={styles.catHeader}><span>{g.label}</span></h2>
            {items.map(({ lot }) => (
              <LotRow key={lot.id} lot={lot} inBasket={basketIds.has(lot.id)} onAction={() => onAction(lot)} />
            ))}
          </section>
        )
      })}
    </>
  )
}

/* ── Category View: Lot Row ── */

function LotRow({ lot, inBasket, onAction, isInventoryOnly = false }: {
  lot: StockLot
  inBasket: boolean
  onAction: () => void
  isInventoryOnly?: boolean
}) {
  const hasDate = Boolean(lot.dateKind && lot.dateValue)
  const dateLabel = hasDate && lot.dateValue
    ? `${lot.dateKind === 'useBy' ? '소비' : '유통'} ${formatDate(lot.dateValue)} (${formatDaysRemaining(lot.dateValue)})`
    : ''
  const daysLeft = lot.dateValue ? getDaysRemaining(lot.dateValue) : null

  const isSafetyNeeded = lot.safetyCheck === 'needed'
  const isExpiredBest = hasDate && lot.dateKind === 'bestBefore' && daysLeft !== null && daysLeft < 0

  const qtyLabel = lot.quantityMode === 'rough'
    ? (lot.roughQuantity === 'little' ? '조금' : lot.roughQuantity === 'some' ? '보통' : '많음')
    : lot.amount !== null ? `${lot.amount}${lot.unit ?? ''}` : ''

  return (
    <div
      className={`${styles.lotRow} ${isSafetyNeeded ? styles.lotSafety : ''}`}
      onClick={onAction}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onAction() }}
    >
      {isSafetyNeeded && (
        <div className={styles.safetyBanner}><UiIcon name="warning" size={14} /> 소비기한 경과 — 상태 확인 필요</div>
      )}
      {isExpiredBest && !isSafetyNeeded && (
        <div className={styles.bestBeforeBadge}>유통기한 지남</div>
      )}
      <div className={styles.lotMain}>
        <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={24} className={styles.lotIcon} />
        <div className={styles.lotInfo}>
          <span className={styles.lotName}>{lot.displayName}</span>
          <div className={styles.lotMeta}>
            {qtyLabel && <span>{qtyLabel}</span>}
            {hasDate ? (
              <span className={daysLeft !== null && daysLeft <= 2 ? styles.urgent : ''}>{dateLabel}</span>
            ) : (
              <span className={styles.regDate}>{formatRegisteredAt(lot.createdAt)}</span>
            )}
          </div>
        </div>
        <div className={styles.lotActions}>
          {inBasket && <span className={styles.basketTag} aria-label="냉털 바구니에 담김">담음</span>}
          {!isInventoryOnly && lot.priorityLevel && (
            <span
              className={styles.priorityTag}
              style={{ background: `var(${PRIORITY_VAR[lot.priorityLevel as PriorityLevel]})` }}
            >
              {PRIORITY_LABEL[lot.priorityLevel as PriorityLevel]}
              {lot.prioritySource === 'auto' && <span className={styles.autoTag}> 자동</span>}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
