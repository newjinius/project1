import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import {
  addStorage, updateStorage, deleteStorage,
  addCompartment, updateCompartment, deleteCompartment
} from '../hooks/useStorages'
import type { StorageType, CompartmentMode } from '../db/types'
import StorageIllustration from '../components/storage/StorageIllustration'
import UiIcon from '../components/UiIcon'
import styles from './StorageSettings.module.css'

interface LayoutPreset {
  preset: string
  type: StorageType
  label: string
  defaultCompartments: Array<{ name: string; mode: CompartmentMode }>
  maxCompartments: number
}

const LAYOUT_PRESETS: LayoutPreset[] = [
  {
    preset: 'fridge_1door', type: 'fridge', label: '1도어',
    defaultCompartments: [{ name: '냉장', mode: 'fridge' }],
    maxCompartments: 1,
  },
  {
    preset: 'fridge_2door', type: 'fridge', label: '2도어',
    defaultCompartments: [{ name: '냉장', mode: 'fridge' }, { name: '냉동', mode: 'freezer' }],
    maxCompartments: 2,
  },
  {
    preset: 'fridge_3door', type: 'fridge', label: '3도어 (상2하1)',
    defaultCompartments: [{ name: '냉장1', mode: 'fridge' }, { name: '냉장2', mode: 'fridge' }, { name: '냉동', mode: 'freezer' }],
    maxCompartments: 3,
  },
  {
    preset: 'fridge_3door_b', type: 'fridge', label: '3도어 (상1하2)',
    defaultCompartments: [{ name: '냉장', mode: 'fridge' }, { name: '냉동1', mode: 'freezer' }, { name: '냉동2', mode: 'freezer' }],
    maxCompartments: 3,
  },
  {
    preset: 'fridge_4door', type: 'fridge', label: '4도어',
    defaultCompartments: [
      { name: '냉장1', mode: 'fridge' }, { name: '냉장2', mode: 'fridge' },
      { name: '냉동1', mode: 'freezer' }, { name: '냉동2', mode: 'freezer' },
    ],
    maxCompartments: 4,
  },
  {
    preset: 'kimchi_stand', type: 'kimchi_fridge', label: '스탠드형 김냉',
    defaultCompartments: [{ name: '1칸', mode: 'kimchi' }, { name: '2칸', mode: 'kimchi' }, { name: '3칸', mode: 'kimchi' }],
    maxCompartments: 3,
  },
  {
    preset: 'kimchi_lid', type: 'kimchi_fridge', label: '뚜껑형 김냉',
    defaultCompartments: [{ name: '김치', mode: 'kimchi' }],
    maxCompartments: 1,
  },
  {
    preset: 'freezer', type: 'freezer', label: '냉동고',
    defaultCompartments: [{ name: '냉동', mode: 'freezer' }],
    maxCompartments: 2,
  },
  {
    preset: 'pantry', type: 'pantry', label: '팬트리',
    defaultCompartments: [{ name: '선반1', mode: 'room_temp' }, { name: '선반2', mode: 'room_temp' }],
    maxCompartments: 5,
  },
]

const COLORS = [
  '#A7BDA0', '#B0CAD8', '#DEB4A3', '#D5B17A',
  '#C5B9D4', '#B8D4C4', '#D4C4B8', '#BCBCBC',
]

const MODE_LABELS: Record<CompartmentMode, string> = {
  fridge: '냉장', freezer: '냉동', kimchi: '김치', room_temp: '실온',
}

export default function StorageSettingsPage() {
  const navigate = useNavigate()
  const { storageId } = useParams()
  const isEdit = Boolean(storageId)

  const existing = useLiveQuery(
    async () => storageId ? db.storages.get(storageId) : undefined,
    [storageId]
  )
  const existingCompartments = useLiveQuery(
    async () => storageId
      ? db.compartments.where('storageId').equals(storageId).sortBy('order')
      : ([] as import('../db/types').Compartment[]),
    [storageId], [] as import('../db/types').Compartment[]
  )

  const [name, setName] = useState('')
  const [layoutPreset, setLayoutPreset] = useState('fridge_2door')
  const [color, setColor] = useState(COLORS[0])
  const [compartments, setCompartments] = useState<Array<{ id?: string; name: string; mode: CompartmentMode }>>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const selectedLayout = LAYOUT_PRESETS.find(p => p.preset === layoutPreset) ?? LAYOUT_PRESETS[1]

  useEffect(() => {
    if (existing) {
      setName(existing.name)
      setLayoutPreset(existing.layoutPreset || 'fridge_2door')
      setColor(existing.color)
    }
  }, [existing])

  useEffect(() => {
    if (existingCompartments.length > 0) {
      setCompartments(existingCompartments.map(c => ({ id: c.id, name: c.name, mode: c.mode })))
    } else if (!isEdit) {
      setCompartments(selectedLayout.defaultCompartments)
    }
  }, [existingCompartments, isEdit])  // eslint-disable-line react-hooks/exhaustive-deps

  function handleSelectPreset(p: LayoutPreset) {
    setLayoutPreset(p.preset)
    if (!isEdit) setCompartments(p.defaultCompartments)
  }

  async function handleSave() {
    if (!name.trim()) { setError('이름을 입력해 주세요.'); return }
    if (compartments.length === 0) { setError('칸을 1개 이상 추가해 주세요.'); return }
    setSaving(true); setError('')
    try {
      if (isEdit && storageId) {
        await updateStorage(storageId, { name: name.trim(), type: selectedLayout.type, color, layoutPreset })
        for (const c of compartments) {
          if (c.id) await updateCompartment(c.id, { name: c.name, mode: c.mode })
          else await addCompartment({ storageId, name: c.name, mode: c.mode })
        }
      } else {
        const storage = await addStorage({ name: name.trim(), type: selectedLayout.type, color, layoutPreset })
        for (const c of compartments) {
          await addCompartment({ storageId: storage.id, name: c.name, mode: c.mode })
        }
      }
      navigate('/')
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장 오류')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!storageId) return
    if (!confirm('저장고를 삭제할까요? 재고가 있는 칸은 삭제할 수 없습니다.')) return
    try {
      await deleteStorage(storageId)
      navigate('/')
    } catch (e) {
      setError(e instanceof Error ? e.message : '삭제 오류')
    }
  }

  function addCompartmentLocal() {
    const mode = selectedLayout.defaultCompartments[0]?.mode ?? 'fridge'
    setCompartments(prev => [...prev, { name: '', mode }])
  }

  async function removeCompartment(idx: number) {
    const c = compartments[idx]
    if (c.id) {
      try { await deleteCompartment(c.id) }
      catch (e) { setError(e instanceof Error ? e.message : '삭제 오류'); return }
    }
    setCompartments(prev => prev.filter((_, i) => i !== idx))
  }

  /* Compartment info for preview illustration */
  const previewComps = compartments.map(c => ({
    id: c.id ?? '_',
    name: c.name || '칸',
    mode: c.mode,
    stockCount: 0,
    urgentCount: 0,
  }))

  return (
    <div className={`page ${styles.page}`}>
      <header className="page-header">
        <button onClick={() => navigate(-1)} className={styles.backBtn} aria-label="뒤로"><UiIcon name="back" size={20} /></button>
        <h1 className={styles.pageTitle}>{isEdit ? '저장고 편집' : '저장고 추가'}</h1>
      </header>

      <div className="page-content">
        {/* Layout type selector */}
        <section className={styles.section}>
          <div className={styles.label}>종류</div>
          <div className={styles.presetGrid}>
            {LAYOUT_PRESETS.map(p => (
              <button
                key={p.preset}
                className={`${styles.presetCard} ${layoutPreset === p.preset ? styles.presetCardActive : ''}`}
                onClick={() => handleSelectPreset(p)}
              >
                <div className={styles.presetIllustWrap}>
                  <StorageIllustration
                    layoutPreset={p.preset}
                    bodyColor={layoutPreset === p.preset ? color : '#C8C8C8'}
                    compartments={p.defaultCompartments.map((c, i) => ({
                      id: `preview-${i}`, name: c.name, mode: c.mode, stockCount: 0, urgentCount: 0,
                    }))}
                    size="sm"
                  />
                </div>
                <span className={styles.presetLabel}>{p.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Name + Color row */}
        <section className={styles.section}>
          <label className={styles.label} htmlFor="storageName">이름</label>
          <input
            id="storageName"
            className={styles.input}
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="우리 집 냉장고"
            maxLength={20}
          />
        </section>

        <section className={styles.section}>
          <div className={styles.label}>색상</div>
          <div className={styles.colorPicker}>
            {COLORS.map(c => (
              <button
                key={c}
                className={`${styles.colorDot} ${color === c ? styles.colorDotActive : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
                aria-label={`색상 ${c}`}
              />
            ))}
          </div>
        </section>

        {/* Preview */}
        <section className={styles.section}>
          <div className={styles.label}>미리보기</div>
          <div className={styles.previewWrap}>
            <StorageIllustration
              layoutPreset={layoutPreset}
              bodyColor={color}
              compartments={previewComps}
              size="md"
            />
            <p className={styles.previewName}>{name || '이름 없음'}</p>
          </div>
        </section>

        {/* Compartment editor */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.label}>보관 칸</div>
            <button
              className={styles.addBtn}
              onClick={addCompartmentLocal}
              disabled={compartments.length >= selectedLayout.maxCompartments}
            >
              {compartments.length >= selectedLayout.maxCompartments
                ? `최대 ${selectedLayout.maxCompartments}칸`
                : '+ 추가'}
            </button>
          </div>
          <div className={styles.compartmentList}>
            {compartments.map((c, i) => (
              <div key={i} className={styles.compartmentRow}>
                <input
                  className={styles.inputSm}
                  value={c.name}
                  onChange={e => {
                    const next = [...compartments]
                    next[i] = { ...next[i], name: e.target.value }
                    setCompartments(next)
                  }}
                  placeholder="칸 이름"
                  maxLength={15}
                />
                <select
                  className={styles.select}
                  value={c.mode}
                  onChange={e => {
                    const next = [...compartments]
                    next[i] = { ...next[i], mode: e.target.value as CompartmentMode }
                    setCompartments(next)
                  }}
                >
                  {(Object.keys(MODE_LABELS) as CompartmentMode[]).map(m => (
                    <option key={m} value={m}>{MODE_LABELS[m]}</option>
                  ))}
                </select>
                <button
                  className={styles.removeBtn}
                  onClick={() => removeCompartment(i)}
                  aria-label="칸 제거"
                  disabled={compartments.length === 1}
                ><UiIcon name="close" size={16} /></button>
              </div>
            ))}
          </div>
        </section>

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.actions}>
          <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
            {saving ? '저장 중…' : '저장'}
          </button>
          {isEdit && (
            <button className={styles.deleteBtn} onClick={handleDelete}>삭제</button>
          )}
        </div>
      </div>
    </div>
  )
}
