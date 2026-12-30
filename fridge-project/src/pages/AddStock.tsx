import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { addStockLot } from '../hooks/useStockLots'
import { useStorages, useCompartments, useCategories, useHydrated } from '../hooks/useStorages'
import IngredientAutocomplete from '../components/IngredientAutocomplete'
import IconPicker from '../components/IconPicker'
import IngredientIcon from '../components/IngredientIcon'
import { findIngredientByName } from '../hooks/useIngredients'
import type { IngredientDef } from '../db/types'
import type { DateKind, StockState, QuantityMode, CompartmentMode } from '../db/types'
import UiIcon from '../components/UiIcon'
import styles from './AddStock.module.css'

const MODE_ICON: Record<CompartmentMode, string> = {
  fridge: '🧊', freezer: '❄️', kimchi: '🫙', room_temp: '🏺',
}

export default function AddStockPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const defaultCompartmentId = params.get('compartmentId') ?? ''
  const defaultStorageId = params.get('storageId') ?? ''
  const defaultCategoryId = params.get('categoryId') ?? ''
  const defaultPriorityParam = params.get('defaultPriority')

  const [name, setName] = useState('')
  const [selectedIng, setSelectedIng] = useState<IngredientDef | null>(null)
  const [compartmentId, setCompartmentId] = useState(defaultCompartmentId)
  const [categoryId, setCategoryId] = useState(defaultCategoryId)
  const [icon, setIcon] = useState('📦')
  const [quantityMode, setQuantityMode] = useState<QuantityMode>('rough')
  const [roughQty, setRoughQty] = useState<'little' | 'some' | 'lots'>('some')
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('개')
  const [dateKind, setDateKind] = useState<DateKind | ''>('')
  const [dateValue, setDateValue] = useState('')
  const [state, setState] = useState<StockState>('unopened')
  const [note, setNote] = useState('')
  const [showExtra, setShowExtra] = useState(false)
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [iconManuallySet, setIconManuallySet] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const storages = useStorages()
  const compartments = useCompartments()
  const categories = useCategories()
  const hydrated = useHydrated()
  // 필수 데이터(저장고/칸) 로딩 완료 전엔 제출 비활성
  const dataReady = hydrated && compartments.length > 0

  /* 보관 위치/카테고리 기본값 보정: 데이터 로드 후 URL 기본값이 유효하지 않으면 보완 */
  useEffect(() => {
    if (compartmentId || compartments.length === 0) return
    // storageId 파라미터가 있으면 그 저장고의 첫 칸, 없으면 전체 첫 칸
    const pool = defaultStorageId
      ? compartments.filter(c => c.storageId === defaultStorageId)
      : compartments
    if (pool.length > 0) setCompartmentId(pool[0].id)
  }, [compartments, compartmentId, defaultStorageId])

  /* 카테고리 바뀔 때 아이콘 자동 동기화 (ingredient·수동 설정 없을 때만) */
  useEffect(() => {
    if (selectedIng || iconManuallySet) return
    const cat = categories.find(c => c.id === categoryId)
    if (cat) setIcon(cat.icon)
  }, [categoryId, categories, selectedIng, iconManuallySet])

  function handleIngredientSelect(ing: IngredientDef) {
    setSelectedIng(ing)
    setName(ing.name)
    setIcon(ing.icon)
    setIconManuallySet(false)
    const cat = categories.find(c => c.name === ing.category)
    if (cat) setCategoryId(cat.id)
  }

  async function handleSave() {
    if (!name.trim()) { setError('재료명을 입력해 주세요.'); return }
    if (!compartmentId) { setError('보관 위치를 선택해 주세요.'); return }
    if (!categoryId) { setError('카테고리를 선택해 주세요.'); return }
    setSaving(true)
    setError('')
    // 소스·조미료(재고 전용)는 기본 등급 미지정(null). 등급 추가 진입(defaultPriorityParam)이면 그 값 사용.
    const isSeasoningCat = categories.find(c => c.id === categoryId)?.managementMode === 'inventoryOnly'
    const initialPriority = defaultPriorityParam
      ? (Number(defaultPriorityParam) as import('../db/types').PriorityLevel)
      : (isSeasoningCat ? null : undefined)
    try {
      const lot = await addStockLot({
        ingredientId: selectedIng?.id ?? findIngredientByName(name.trim())?.id ?? null,
        displayName: name.trim(),
        compartmentId,
        categoryId,
        icon,
        quantityMode,
        amount: quantityMode === 'exact' && amount ? Number(amount) : null,
        unit: quantityMode === 'exact' ? unit : null,
        roughQuantity: quantityMode === 'rough' ? roughQty : null,
        storedAt: null,
        dateKind: dateKind || null,
        dateValue: dateValue || null,
        openedAt: null,
        state,
        note,
        priorityLevel: initialPriority,
      })
      /* 방금 추가한 재료 정보 전달 — 복귀한 저장고 상세에서 현재 탭에 안 보이면
         보이는 탭으로 전환 + 토스트(무기한→기한별 제외, 조미료→등급·기한별 제외) */
      try {
        const isSeasoning = categories.find(c => c.id === categoryId)?.managementMode === 'inventoryOnly'
        const hasDate = Boolean(dateKind && dateValue)
        sessionStorage.setItem('fridge:justAdded', JSON.stringify({ name: name.trim(), isSeasoning, hasDate }))
      } catch { /* ignore */ }

      /* Replace AddStock in history so back-button skips it */
      if (compartmentId && defaultStorageId) {
        navigate(`/storage/${defaultStorageId}/compartment/${compartmentId}`, { replace: true })
      } else {
        const target = compartments.find(c => c.id === compartmentId)
        if (target) {
          const storage = storages.find(s => s.id === target.storageId)
          if (storage) navigate(`/storage/${storage.id}/compartment/${compartmentId}`, { replace: true })
          else navigate('/', { replace: true })
        } else navigate('/', { replace: true })
      }
      void lot
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장 오류')
    } finally {
      setSaving(false)
    }
  }

  /* Group compartments by storage */
  const grouped = storages.map(s => ({
    storage: s,
    compartments: compartments.filter(c => c.storageId === s.id),
  }))

  return (
    <div className={`page ${styles.page}`}>
      <header className="page-header">
        <button onClick={() => navigate(-1)} className={styles.backBtn} aria-label="뒤로"><UiIcon name="back" size={20} /></button>
        <h1 className={styles.pageTitle}>재료 추가</h1>
      </header>

      <div className="page-content">
        {/* Required fields */}
        <section className={styles.section}>
          <label className={styles.label} htmlFor="stockName">재료명 <span className={styles.required}>*</span></label>
          <div className={styles.nameRow}>
            <div className={styles.iconPickerWrap}>
              <button
                type="button"
                className={styles.iconPickerBtn}
                onClick={() => setIconPickerOpen(true)}
                title="아이콘 선택"
                aria-label="아이콘 선택"
              >
                <IngredientIcon ingredientId={selectedIng?.id} categoryId={categoryId} emoji={icon} size={28} />
              </button>
            </div>
            <IngredientAutocomplete
              value={name}
              onChange={v => { setName(v); if (!v) setSelectedIng(null) }}
              onSelect={handleIngredientSelect}
              placeholder="재료명 입력 (자동완성)"
              autoFocus
            />
          </div>
          {selectedIng && (
            <div className={styles.ingBadge}>
              <span>{selectedIng.icon}</span>
              <span>{selectedIng.name}</span>
              <span className={styles.ingCategory}>{selectedIng.category}</span>
            </div>
          )}
        </section>

        <section className={styles.section}>
          <label className={styles.label}>보관 위치 <span className={styles.required}>*</span></label>
          <select
            className={styles.select}
            value={compartmentId}
            onChange={e => setCompartmentId(e.target.value)}
          >
            <option value="">선택</option>
            {grouped.map(g => (
              <optgroup key={g.storage.id} label={g.storage.name}>
                {g.compartments.map(c => (
                  <option key={c.id} value={c.id}>
                    {MODE_ICON[c.mode]} {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {storages.length === 0 && (
            <p className={styles.fieldHint}>저장고를 불러오는 중… 보이지 않으면 홈에서 저장고를 먼저 만들어 주세요.</p>
          )}
        </section>

        <section className={styles.section}>
          <label className={styles.label}>카테고리 <span className={styles.required}>*</span></label>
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

        {/* Quantity */}
        <section className={styles.section}>
          <label className={styles.label}>수량</label>
          <div className={styles.segControl}>
            {(['rough', 'exact'] as QuantityMode[]).map(m => (
              <button
                key={m}
                className={`${styles.seg} ${quantityMode === m ? styles.segActive : ''}`}
                onClick={() => setQuantityMode(m)}
              >
                {m === 'rough' ? '대략' : '정확'}
              </button>
            ))}
          </div>
          {quantityMode === 'rough' ? (
            <div className={styles.roughGrid}>
              {(['little', 'some', 'lots'] as const).map(q => (
                <button
                  key={q}
                  className={`${styles.roughBtn} ${roughQty === q ? styles.roughBtnActive : ''}`}
                  onClick={() => setRoughQty(q)}
                >
                  {q === 'little' ? '조금' : q === 'some' ? '보통' : '많음'}
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.exactRow}>
              <input
                className={styles.amountInput}
                type="number"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                min="0"
              />
              <input
                className={styles.unitInput}
                value={unit}
                onChange={e => setUnit(e.target.value)}
                placeholder="개"
                maxLength={8}
              />
            </div>
          )}
        </section>

        {/* Optional / expandable */}
        <button className={styles.expandBtn} onClick={() => setShowExtra(v => !v)}>
          {showExtra ? '▲' : '▼'} 추가 정보 (기한, 상태, 메모)
        </button>

        {showExtra && (
          <>
            <section className={styles.section}>
              <label className={styles.label}>기한</label>
              <div className={styles.dateRow}>
                <select
                  className={styles.selectSm}
                  value={dateKind}
                  onChange={e => setDateKind(e.target.value as DateKind | '')}
                >
                  <option value="">없음</option>
                  <option value="useBy">소비기한</option>
                  <option value="bestBefore">유통기한</option>
                </select>
                {dateKind && (
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={dateValue}
                    onChange={e => setDateValue(e.target.value)}
                  />
                )}
              </div>
            </section>

            <section className={styles.section}>
              <label className={styles.label}>상태</label>
              <div className={styles.stateGrid}>
                {(['unopened', 'opened', 'fresh', 'trimmed', 'cooked'] as StockState[]).map(s => (
                  <button
                    key={s}
                    className={`${styles.stateBtn} ${state === s ? styles.stateBtnActive : ''}`}
                    onClick={() => setState(s)}
                  >
                    {STATE_LABEL[s]}
                  </button>
                ))}
              </div>
            </section>

            <section className={styles.section}>
              <label className={styles.label} htmlFor="note">메모</label>
              <textarea
                id="note"
                className={styles.textarea}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="특이사항 메모"
                rows={3}
              />
            </section>
          </>
        )}

        {error && <p className={styles.error}>{error}</p>}

        <button className={styles.saveBtn} onClick={handleSave} disabled={saving || !dataReady}>
          {saving ? '저장 중…' : !dataReady ? '불러오는 중…' : '추가'}
        </button>
      </div>

      {iconPickerOpen && (
        <IconPicker
          current={icon}
          suggested={selectedIng?.icon ?? categories.find(c => c.id === categoryId)?.icon}
          onSelect={ic => { setIcon(ic); setIconManuallySet(true) }}
          onClose={() => setIconPickerOpen(false)}
        />
      )}
    </div>
  )
}

const STATE_LABEL: Record<StockState, string> = {
  unopened: '미개봉', opened: '개봉', fresh: '신선', trimmed: '손질', cooked: '조리',
}
