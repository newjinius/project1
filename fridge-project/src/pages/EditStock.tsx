import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useStockLot, updateStockLot } from '../hooks/useStockLots'
import type { StockLot } from '../db/types'
import { useStorages, useCompartments, useCategories } from '../hooks/useStorages'
import IngredientAutocomplete from '../components/IngredientAutocomplete'
import IconPicker from '../components/IconPicker'
import IngredientIcon from '../components/IngredientIcon'
import UiIcon from '../components/UiIcon'
import { findIngredientByName } from '../hooks/useIngredients'
import type { IngredientDef, DateKind, StockState, QuantityMode, CompartmentMode } from '../db/types'
import styles from './AddStock.module.css'

const MODE_ICON: Record<CompartmentMode, string> = {
  fridge: '🧊', freezer: '❄️', kimchi: '🫙', room_temp: '🏺',
}

const STATE_LABEL: Record<StockState, string> = {
  unopened: '미개봉', opened: '개봉', fresh: '신선', trimmed: '손질', cooked: '조리',
}

export default function EditStockPage() {
  const navigate = useNavigate()
  const { lotId } = useParams<{ lotId: string }>()
  const location = useLocation()
  const stateLot = (location.state as { lot?: StockLot } | null)?.lot

  const { lot: cloudLot, loading: cloudLoading } = useStockLot(lotId ?? '')
  const lot = cloudLot ?? stateLot
  const storages = useStorages()
  const compartments = useCompartments()
  const categories = useCategories()

  const [name, setName] = useState('')
  const [selectedIng, setSelectedIng] = useState<IngredientDef | null>(null)
  const [compartmentId, setCompartmentId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [icon, setIcon] = useState('📦')
  const [quantityMode, setQuantityMode] = useState<QuantityMode>('rough')
  const [roughQty, setRoughQty] = useState<'little' | 'some' | 'lots'>('some')
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('개')
  const [dateKind, setDateKind] = useState<DateKind | ''>('')
  const [dateValue, setDateValue] = useState('')
  const [state, setState] = useState<StockState>('unopened')
  const [note, setNote] = useState('')
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [_iconManuallySet, setIconManuallySet] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!lot) return
    setName(lot.displayName ?? '')
    setCompartmentId(lot.compartmentId)
    setCategoryId(lot.categoryId)
    setIcon(lot.icon)
    setQuantityMode(lot.quantityMode)
    setRoughQty(lot.roughQuantity ?? 'some')
    setAmount(lot.amount?.toString() ?? '')
    setUnit(lot.unit ?? '개')
    setDateKind(lot.dateKind ?? '')
    setDateValue(lot.dateValue ?? '')
    setState(lot.state)
    setNote(lot.note)
  }, [lot])

  async function handleSave() {
    if (!name.trim()) { setError('재료명을 입력해 주세요.'); return }
    if (!compartmentId) { setError('보관 위치를 선택해 주세요.'); return }
    setSaving(true); setError('')
    try {
      await updateStockLot(lotId!, {
        ingredientId: selectedIng?.id ?? lot?.ingredientId ?? findIngredientByName(name.trim())?.id ?? null,
        displayName: name.trim(),
        compartmentId,
        categoryId,
        icon,
        quantityMode,
        amount: quantityMode === 'exact' && amount ? Number(amount) : null,
        unit: quantityMode === 'exact' ? unit : null,
        roughQuantity: quantityMode === 'rough' ? roughQty : null,
        dateKind: dateKind || null,
        // 기한 종류가 '없음'이면 날짜도 반드시 null (옛 날짜가 남아 기한별 탭에 계속 뜨던 버그 수정)
        dateValue: dateKind ? (dateValue || null) : null,
        state,
        note,
      })
      const compartment = compartments.find(c => c.id === lot?.compartmentId)
      const storage = compartment ? storages.find(s => s.id === compartment.storageId) : undefined
      if (compartment && storage) {
        navigate(`/storage/${storage.id}/compartment/${compartment.id}`, { replace: true })
      } else {
        navigate('/', { replace: true })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장 오류')
    } finally {
      setSaving(false)
    }
  }

  const grouped = storages.map(s => ({
    storage: s,
    compartments: compartments.filter(c => c.storageId === s.id),
  }))

  if (!lot) {
    if (cloudLoading) return <div className="page"><p style={{ padding: 16 }}>로딩 중…</p></div>
    return (
      <div className="page">
        <header className="page-header">
          <button onClick={() => navigate(-1)} className={styles.backBtn} aria-label="뒤로"><UiIcon name="back" size={20} /></button>
          <h1 className={styles.pageTitle}>재료 편집</h1>
        </header>
        <p style={{ padding: 16, color: 'var(--color-text-secondary)' }}>재료를 찾을 수 없습니다.</p>
      </div>
    )
  }

  return (
    <div className={`page ${styles.page}`}>
      <header className="page-header">
        <button onClick={() => navigate(-1)} className={styles.backBtn} aria-label="뒤로"><UiIcon name="back" size={20} /></button>
        <h1 className={styles.pageTitle}>재료 편집</h1>
      </header>

      <div className="page-content">
        <section className={styles.section}>
          <label className={styles.label}>재료명</label>
          <div className={styles.nameRow}>
            <div className={styles.iconPickerWrap}>
              <button
                type="button"
                className={styles.iconPickerBtn}
                onClick={() => setIconPickerOpen(true)}
                title="아이콘 선택"
                aria-label="아이콘 선택"
              >
                <IngredientIcon ingredientId={selectedIng?.id ?? lot?.ingredientId} categoryId={categoryId} emoji={icon} size={28} />
              </button>
            </div>
            <IngredientAutocomplete
              value={name}
              onChange={v => { setName(v); if (!v) setSelectedIng(null) }}
              onSelect={ing => { setSelectedIng(ing); setName(ing.name); setIcon(ing.icon) }}
              placeholder="재료명"
            />
          </div>
        </section>

        <section className={styles.section}>
          <label className={styles.label}>보관 위치</label>
          <select className={styles.select} value={compartmentId} onChange={e => setCompartmentId(e.target.value)}>
            {grouped.map(g => (
              <optgroup key={g.storage.id} label={g.storage.name}>
                {g.compartments.map(c => (
                  <option key={c.id} value={c.id}>{MODE_ICON[c.mode]} {c.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </section>

        <section className={styles.section}>
          <label className={styles.label}>카테고리</label>
          <div className={styles.categoryGrid}>
            {categories.map(cat => (
              <button
                key={cat.id}
                className={`${styles.catBtn} ${categoryId === cat.id ? styles.catBtnActive : ''}`}
                onClick={() => setCategoryId(cat.id)}
              >
                <IngredientIcon categoryId={cat.id} emoji={cat.icon} size={24} />
                <span className={styles.catLabel}>{cat.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <label className={styles.label}>수량</label>
          <div className={styles.segControl}>
            {(['rough', 'exact'] as QuantityMode[]).map(m => (
              <button key={m} className={`${styles.seg} ${quantityMode === m ? styles.segActive : ''}`} onClick={() => setQuantityMode(m)}>
                {m === 'rough' ? '대략' : '정확'}
              </button>
            ))}
          </div>
          {quantityMode === 'rough' ? (
            <div className={styles.roughGrid}>
              {(['little', 'some', 'lots'] as const).map(q => (
                <button key={q} className={`${styles.roughBtn} ${roughQty === q ? styles.roughBtnActive : ''}`} onClick={() => setRoughQty(q)}>
                  {q === 'little' ? '조금' : q === 'some' ? '보통' : '많음'}
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.exactRow}>
              <input className={styles.amountInput} type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" min="0" />
              <input className={styles.unitInput} value={unit} onChange={e => setUnit(e.target.value)} placeholder="개" maxLength={8} />
            </div>
          )}
        </section>

        <section className={styles.section}>
          <label className={styles.label}>기한</label>
          <div className={styles.dateRow}>
            <select className={styles.selectSm} value={dateKind} onChange={e => {
              const k = e.target.value as DateKind | ''
              setDateKind(k)
              if (!k) setDateValue('') // '없음' 선택 시 날짜 초기화
            }}>
              <option value="">없음</option>
              <option value="useBy">소비기한</option>
              <option value="bestBefore">유통기한</option>
            </select>
            {dateKind && (
              <input type="date" className={styles.dateInput} value={dateValue} onChange={e => setDateValue(e.target.value)} />
            )}
          </div>
        </section>

        <section className={styles.section}>
          <label className={styles.label}>상태</label>
          <div className={styles.stateGrid}>
            {(Object.keys(STATE_LABEL) as StockState[]).map(s => (
              <button key={s} className={`${styles.stateBtn} ${state === s ? styles.stateBtnActive : ''}`} onClick={() => setState(s)}>
                {STATE_LABEL[s]}
              </button>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <label className={styles.label}>메모</label>
          <textarea className={styles.textarea} value={note} onChange={e => setNote(e.target.value)} placeholder="메모" rows={3} />
        </section>

        {error && <p className={styles.error}>{error}</p>}

        <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>

      {iconPickerOpen && (
        <IconPicker
          current={icon}
          suggested={categories.find(c => c.id === categoryId)?.icon}
          onSelect={ic => { setIcon(ic); setIconManuallySet(true) }}
          onClose={() => setIconPickerOpen(false)}
        />
      )}
    </div>
  )
}
