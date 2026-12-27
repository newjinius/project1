import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getUserRecipe, saveUserRecipe, deleteUserRecipe } from '../hooks/useUserRecipes'
import { nanoid } from '../utils/nanoid'
import { findIngredientByName } from '../hooks/useIngredients'
import type { UserRecipe, RecipeIngredient, RecipeStep } from '../db/types'
import UiIcon from '../components/UiIcon'
import styles from './UserRecipeForm.module.css'

interface IngRow { name: string; amount: string }
interface StepRow { text: string }

function parseAiJson(text: string): Partial<FormState> | null {
  try {
    const json = JSON.parse(text.trim())
    if (!json.title) return null
    return {
      title: String(json.title ?? ''),
      servings: json.servings ? String(json.servings) : '',
      minutes: json.minutes ? String(json.minutes) : '',
      ingredients: Array.isArray(json.ingredients)
        ? json.ingredients.map((i: { name?: string; amount?: string }) => ({
            name: String(i.name ?? ''),
            amount: String(i.amount ?? ''),
          }))
        : [{ name: '', amount: '' }],
      steps: Array.isArray(json.steps)
        ? json.steps.map((s: string) => ({ text: String(s) }))
        : [{ text: '' }],
      tip: String(json.tip ?? ''),
    }
  } catch {
    return null
  }
}

interface FormState {
  title: string
  servings: string
  minutes: string
  ingredients: IngRow[]
  steps: StepRow[]
  tip: string
}

export default function UserRecipeFormPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isEdit = !!id

  const [form, setForm] = useState<FormState>({
    title: '',
    servings: '',
    minutes: '',
    ingredients: [{ name: '', amount: '' }],
    steps: [{ text: '' }],
    tip: '',
  })
  const [aiText, setAiText] = useState('')
  const [aiOpen, setAiOpen] = useState(false)
  const [aiError, setAiError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    getUserRecipe(id).then(r => {
      if (!r) return
      setForm({
        title: r.title,
        servings: r.servings ? String(r.servings) : '',
        minutes: r.minutes ? String(r.minutes) : '',
        ingredients: r.ingredients.map(i => ({ name: i.name, amount: i.amountText ?? '' })),
        steps: r.steps.map(s => ({ text: s.text })),
        tip: r.tip ?? '',
      })
    })
  }, [id])

  function setField<K extends keyof FormState>(key: K, val: FormState[K]) {
    setForm(f => ({ ...f, [key]: val }))
  }

  function setIng(i: number, field: keyof IngRow, val: string) {
    setForm(f => {
      const ings = [...f.ingredients]
      ings[i] = { ...ings[i], [field]: val }
      return { ...f, ingredients: ings }
    })
  }

  function addIng() {
    setForm(f => ({ ...f, ingredients: [...f.ingredients, { name: '', amount: '' }] }))
  }

  function removeIng(i: number) {
    setForm(f => ({ ...f, ingredients: f.ingredients.filter((_, idx) => idx !== i) }))
  }

  function setStep(i: number, val: string) {
    setForm(f => {
      const steps = [...f.steps]
      steps[i] = { text: val }
      return { ...f, steps }
    })
  }

  function addStep() {
    setForm(f => ({ ...f, steps: [...f.steps, { text: '' }] }))
  }

  function removeStep(i: number) {
    setForm(f => ({ ...f, steps: f.steps.filter((_, idx) => idx !== i) }))
  }

  function applyAiPaste() {
    const parsed = parseAiJson(aiText)
    if (!parsed) { setAiError('JSON 형식이 맞지 않아요. AI에게 JSON 형식으로 답해달라고 요청해보세요.'); return }
    setForm(f => ({ ...f, ...parsed }))
    setAiOpen(false)
    setAiText('')
    setAiError('')
  }

  async function handleSave() {
    if (!form.title.trim()) return
    setSaving(true)
    const now = Date.now()
    const ingredients: RecipeIngredient[] = form.ingredients
      .filter(r => r.name.trim())
      .map(r => {
        const def = findIngredientByName(r.name.trim())
        return {
          raw: `${r.name.trim()}${r.amount ? ' ' + r.amount : ''}`,
          name: r.name.trim(),
          amountText: r.amount.trim() || undefined,
          role: 'main' as const,
          ingredientId: def?.id,
        }
      })
    const steps: RecipeStep[] = form.steps
      .filter(s => s.text.trim())
      .map((s, i) => ({ order: i + 1, text: s.text.trim() }))

    const recipe: UserRecipe = {
      id: id ?? nanoid(),
      source: { provider: 'user' },
      title: form.title.trim(),
      servings: form.servings ? Number(form.servings) : undefined,
      minutes: form.minutes ? Number(form.minutes) : undefined,
      tip: form.tip.trim() || undefined,
      tags: [],
      ingredients,
      steps,
      createdAt: isEdit ? (await getUserRecipe(id!))?.createdAt ?? now : now,
      updatedAt: now,
    }
    await saveUserRecipe(recipe)
    setSaving(false)
    navigate('/recipe')
  }

  async function handleDelete() {
    if (!id) return
    if (!confirm('이 레시피를 삭제할까요?')) return
    await deleteUserRecipe(id)
    navigate('/recipe')
  }

  const canSave = form.title.trim().length > 0

  return (
    <div className="page">
      <header className="page-header">
        <button className={styles.backBtn} onClick={() => navigate('/recipe')} aria-label="뒤로"><UiIcon name="back" size={20} /></button>
        <h1 className={styles.pageTitle}>{isEdit ? '레시피 수정' : '레시피 등록'}</h1>
        {isEdit && (
          <button className={styles.deleteBtn} onClick={handleDelete}>삭제</button>
        )}
      </header>

      <div className={styles.form}>
        {/* AI paste */}
        <div className={styles.aiPasteSection}>
          <button
            className={`${styles.aiPasteToggle} ${aiOpen ? styles.aiPasteToggleOpen : ''}`}
            onClick={() => { setAiOpen(v => !v); setAiError('') }}
          >
            🤖 AI 결과 붙여넣기 {aiOpen ? '▲' : '▼'}
          </button>
          {aiOpen && (
            <div className={styles.aiPasteBox}>
              <p className={styles.aiPasteHint}>
                레시피 탭의 <strong>AI 버튼</strong>으로 프롬프트를 복사해{' '}
                <a href="https://chat.openai.com" target="_blank" rel="noreferrer" className={styles.aiLink}>ChatGPT</a>{' '}또는{' '}
                <a href="https://claude.ai" target="_blank" rel="noreferrer" className={styles.aiLink}>Claude</a>에 붙여넣기 하세요.
                AI 답변(JSON 블록)을 아래에 붙여넣으면 자동으로 채워집니다.
              </p>
              <textarea
                className={styles.aiPasteInput}
                placeholder={'{"title":"된장찌개","servings":2,...}'}
                value={aiText}
                onChange={e => { setAiText(e.target.value); setAiError('') }}
                rows={5}
              />
              {aiError && <p className={styles.aiPasteError}>{aiError}</p>}
              <button className={styles.aiPasteApply} onClick={applyAiPaste} disabled={!aiText.trim()}>
                양식에 채우기
              </button>
            </div>
          )}
        </div>

        {/* Title */}
        <div className={styles.field}>
          <label className={styles.label}>레시피 이름 *</label>
          <input
            className={styles.input}
            type="text"
            placeholder="예: 된장찌개"
            value={form.title}
            onChange={e => setField('title', e.target.value)}
          />
        </div>

        {/* Servings + Minutes */}
        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>인분</label>
            <input
              className={styles.input}
              type="number"
              placeholder="2"
              min="1"
              value={form.servings}
              onChange={e => setField('servings', e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>조리 시간 (분)</label>
            <input
              className={styles.input}
              type="number"
              placeholder="30"
              min="1"
              value={form.minutes}
              onChange={e => setField('minutes', e.target.value)}
            />
          </div>
        </div>

        {/* Ingredients */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>재료</span>
            <button className={styles.addBtn} onClick={addIng}>+ 추가</button>
          </div>
          {form.ingredients.map((ing, i) => (
            <div key={i} className={styles.ingRow}>
              <input
                className={`${styles.input} ${styles.ingName}`}
                placeholder="재료명"
                value={ing.name}
                onChange={e => setIng(i, 'name', e.target.value)}
              />
              <input
                className={`${styles.input} ${styles.ingAmount}`}
                placeholder="양 (예: 1개)"
                value={ing.amount}
                onChange={e => setIng(i, 'amount', e.target.value)}
              />
              {form.ingredients.length > 1 && (
                <button className={styles.removeBtn} onClick={() => removeIng(i)} aria-label="제거">×</button>
              )}
            </div>
          ))}
        </div>

        {/* Steps */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>조리 순서</span>
            <button className={styles.addBtn} onClick={addStep}>+ 추가</button>
          </div>
          {form.steps.map((step, i) => (
            <div key={i} className={styles.stepRow}>
              <span className={styles.stepNum}>{i + 1}</span>
              <textarea
                className={`${styles.input} ${styles.stepText}`}
                placeholder={`${i + 1}단계`}
                value={step.text}
                onChange={e => setStep(i, e.target.value)}
                rows={2}
              />
              {form.steps.length > 1 && (
                <button className={styles.removeBtn} onClick={() => removeStep(i)} aria-label="제거">×</button>
              )}
            </div>
          ))}
        </div>

        {/* Tip */}
        <div className={styles.field}>
          <label className={styles.label}>팁 / 메모 (선택)</label>
          <textarea
            className={styles.input}
            placeholder="조리 팁이나 메모를 적어보세요"
            value={form.tip}
            onChange={e => setField('tip', e.target.value)}
            rows={3}
          />
        </div>

        <button
          className={styles.saveBtn}
          onClick={handleSave}
          disabled={!canSave || saving}
        >
          {saving ? '저장 중…' : isEdit ? '수정 완료' : '레시피 저장'}
        </button>
      </div>
    </div>
  )
}
