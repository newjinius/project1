import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  DndContext, PointerSensor, TouchSensor, KeyboardSensor,
  useSensor, useSensors, closestCenter, type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useStorages, reorderStorages } from '../hooks/useStorages'
import type { Storage } from '../db/types'
import UiIcon from '../components/UiIcon'
import styles from './StorageManage.module.css'

/** 저장고 관리 — 순서 변경(DnD) + 편집 진입 + 추가. 순서만 바꾸고 재료/ID/칸/바구니 불변. */
export default function StorageManagePage() {
  const navigate = useNavigate()
  const storages = useStorages()
  const [order, setOrder] = useState<string[]>([])
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  // 저장고 로드/변경 시 현재 순서로 초기화(사용자가 아직 안 건드렸을 때만)
  useEffect(() => {
    if (!dirty) setOrder(storages.map(s => s.id))
  }, [storages, dirty])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )

  const byId = new Map(storages.map(s => [s.id, s]))
  const ordered = order.map(id => byId.get(id)).filter((s): s is Storage => !!s)

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const oldIdx = order.indexOf(String(active.id))
    const newIdx = order.indexOf(String(over.id))
    if (oldIdx === -1 || newIdx === -1) return
    setOrder(arrayMove(order, oldIdx, newIdx))
    setDirty(true)
  }

  async function handleDone() {
    if (dirty) {
      setSaving(true)
      try { await reorderStorages(order) } finally { setSaving(false) }
    }
    navigate('/')
  }

  return (
    <div className={`page ${styles.page}`}>
      <header className="page-header">
        <button onClick={() => navigate('/')} className={styles.backBtn} aria-label="취소"><UiIcon name="back" size={20} /></button>
        <h1 className={styles.title}>저장고 관리</h1>
        <button className={styles.doneBtn} onClick={handleDone} disabled={saving}>
          {saving ? '저장 중…' : '완료'}
        </button>
      </header>

      <div className="page-content">
        <p className={styles.hint}>끌어서 순서를 바꾸고, 저장고를 눌러 편집해요.</p>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            {ordered.map(s => <ManageRow key={s.id} storage={s} />)}
          </SortableContext>
        </DndContext>

        <Link to="/storage/new" className={styles.addRow}>
          <span className={styles.addIcon}>＋</span>
          <span>저장고 추가</span>
        </Link>
      </div>
    </div>
  )
}

const TYPE_LABEL: Record<string, string> = {
  fridge: '냉장고', kimchi_fridge: '김치냉장고', freezer: '냉동고', pantry: '팬트리',
}

function ManageRow({ storage }: { storage: Storage }) {
  const navigate = useNavigate()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: storage.id })
  const style = { transform: CSS.Translate.toString(transform), transition }

  return (
    <div ref={setNodeRef} style={style} className={`${styles.row} ${isDragging ? styles.rowDragging : ''}`}>
      <span className={styles.handle} {...attributes} {...listeners} aria-label="순서 변경">⠿</span>
      <button
        className={styles.rowMain}
        onClick={() => navigate(`/storage/${storage.id}/edit`)}
        aria-label={`${storage.name} 편집`}
      >
        <span className={styles.swatch} style={{ background: storage.color }} aria-hidden="true" />
        <span className={styles.rowName}>{storage.name}</span>
        <span className={styles.rowType}>{TYPE_LABEL[storage.type] ?? storage.type}</span>
        <span className={styles.rowEdit}><UiIcon name="edit" size={15} /></span>
      </button>
    </div>
  )
}
