import { useState, useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useStockLots } from '../hooks/useStockLots'
import { useBasketLotIds } from '../hooks/useBasket'
import { recommendRecipes, type RecommendType, type RecipeMatch } from '../lib/recipeEngine'
import { findIngredientByName } from '../hooks/useIngredients'
import { useDragToClose } from '../hooks/useDragToClose'
import type { Recipe, IngredientDef, AppSettings, StockLot } from '../db/types'
import styles from './Recipe.module.css'

const TYPE_LABELS: Record<RecommendType, string> = {
  basket: '🧺 바구니 중심',
  priority: '🔥 등급 중심',
  noShopping: '🏠 장보기 없이',
  fewMore: '🛒 한두 개만 더',
  custom: '🎯 재료 골라서',
  favorites: '⭐ 즐겨찾기',
}

export default function RecipePage() {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null)
  const [ingredientMap, setIngredientMap] = useState<Map<string, IngredientDef>>(new Map())
  const [loading, setLoading] = useState(true)
  const [activeType, setActiveType] = useState<RecommendType>('basket')
  const [selected, setSelected] = useState<RecipeMatch | null>(null)
  const [visibleCount, setVisibleCount] = useState(30)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [selectedIngIds, setSelectedIngIds] = useState<string[]>([])
  const [aiPromptOpen, setAiPromptOpen] = useState(false)
  const [aiUserRequest, setAiUserRequest] = useState('')

  // 뒤로가기로 overlay 닫기
  useEffect(() => {
    if (!selected) return
    // React Router의 기존 state 보존하면서 overlay 마커 추가
    window.history.pushState({ ...window.history.state, recipeOverlay: true }, '')
    const handlePop = (e: PopStateEvent) => {
      if (!e.state?.recipeOverlay) setSelected(null)
    }
    window.addEventListener('popstate', handlePop)
    return () => window.removeEventListener('popstate', handlePop)
  }, [selected])

  const lots = useStockLots()
  const basketIds = useBasketLotIds()
  const settings = useLiveQuery(() => db.settings.get(1))


  // Lazy load recipe data
  useEffect(() => {
    Promise.all([
      import('../../data/recipes.json'),
      import('../../data/ingredients.seed.json'),
    ]).then(([recipesMod, seedMod]) => {
      setRecipes((recipesMod as { default: Recipe[] }).default)
      const map = new Map<string, IngredientDef>()
      for (const ing of (seedMod as { default: { ingredients: IngredientDef[] } }).default.ingredients) {
        map.set(ing.id, ing)
      }
      setIngredientMap(map)
      setLoading(false)
    })
  }, [])

  // Auto-select type based on basket state
  useEffect(() => {
    if (basketIds.size > 0 && activeType === 'basket') return
    if (basketIds.size === 0 && activeType === 'basket') setActiveType('priority')
  }, [basketIds.size])

  const defaultSettings: AppSettings = useMemo(() => ({
    id: 1,
    stapleIngredients: [],
    equipment: [],
    excludedIngredients: [],
    allergens: [],
    timezone: 'Asia/Seoul',
    weekStartsOn: 1,
    autoPriorityEnabled: true,
    recommendationWeights: { basket: 0.45, stockMatch: 0.30, priority: 0.15, minShopping: 0.10 },
  }), [])

  const effectiveSettings = settings ?? defaultSettings

  // Unique ingredient options from fridge lots (for custom picker)
  // Each option has a resolved ingredientId (may be null for unmatched lots)
  const customIngOptions = useMemo(() => {
    const seenId = new Set<string>()
    const seenName = new Set<string>()
    const result: { resolvedId: string | null; name: string; icon: string }[] = []
    for (const lot of lots) {
      const resolvedId = lot.ingredientId ?? findIngredientByName(lot.displayName)?.id ?? null
      const key = resolvedId ?? lot.displayName.trim().toLowerCase()
      if (resolvedId ? seenId.has(resolvedId) : seenName.has(key)) continue
      if (resolvedId) seenId.add(resolvedId); else seenName.add(key)
      const def = resolvedId ? ingredientMap.get(resolvedId) : undefined
      result.push({ resolvedId, name: lot.displayName, icon: def?.icon ?? lot.icon })
    }
    return result.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  }, [lots, ingredientMap])

  const matches = useMemo(() => {
    if (!recipes || loading) return []
    if (activeType === 'custom' && selectedIngIds.length > 0) {
      // Split selected into ID-based and text-based
      const idTerms: string[] = []
      const textTerms: string[] = []
      for (const key of selectedIngIds) {
        if (key.startsWith('__text__')) textTerms.push(key.slice(8))
        else idTerms.push(key)
      }
      return recommendRecipes(activeType, lots, basketIds, effectiveSettings, recipes, ingredientMap,
        idTerms.length > 0 ? idTerms : undefined, 300, textTerms.length > 0 ? textTerms : undefined)
    }
    return recommendRecipes(activeType, lots, basketIds, effectiveSettings, recipes, ingredientMap, undefined, 300)
  }, [recipes, activeType, lots, basketIds, effectiveSettings, ingredientMap, loading, selectedIngIds])

  // Reset counts/filters when tab changes
  useEffect(() => {
    setVisibleCount(30)
    setFavoritesOnly(false)
    setSelectedIngIds([])
  }, [activeType])

  const favoriteIds = useMemo(
    () => new Set(settings?.favoriteRecipeIds ?? []),
    [settings?.favoriteRecipeIds]
  )

  async function toggleFavorite(id: string) {
    const favs = new Set(settings?.favoriteRecipeIds ?? [])
    if (favs.has(id)) favs.delete(id); else favs.add(id)
    await db.settings.update(1, { favoriteRecipeIds: [...favs] })
  }

  const displayedMatches = useMemo(() => {
    if (activeType === 'favorites' || favoritesOnly) {
      return matches.filter(m => favoriteIds.has(m.recipe.id))
    }
    return matches
  }, [matches, activeType, favoritesOnly, favoriteIds])

  // AI prompt
  const aiPrompt = useMemo(() => {
    if (!aiPromptOpen) return ''
    const basketLots = lots.filter(l => basketIds.has(l.id))
    const priorityLots = lots.filter(l => !basketIds.has(l.id) && (l.priorityLevel === 3 || l.priorityLevel === 4))
    const otherLots = lots.filter(l => !basketIds.has(l.id) && (!l.priorityLevel || l.priorityLevel <= 2))
    const fmtLot = (l: StockLot) => `${l.icon} ${l.displayName}${l.quantityMode === 'rough' ? ` (${l.roughQuantity === 'little' ? '조금' : l.roughQuantity === 'some' ? '보통' : '많음'})` : l.amount !== null ? ` (${l.amount}${l.unit ?? ''})` : ''}`

    return [
      '아래 재료로 만들 수 있는 집밥 메뉴를 3개 추천해줘.',
      '',
      basketLots.length > 0 ? `[꼭 쓰고 싶은 재료(냉털 바구니)]\n${basketLots.map(fmtLot).join('\n')}` : '',
      priorityLots.length > 0 ? `[빨리 먹어야 하는 재료]\n${priorityLots.map(fmtLot).join('\n')}` : '',
      otherLots.length > 0 ? `[집에 있는 다른 재료]\n${otherLots.map(fmtLot).join('\n')}` : '',
      effectiveSettings.stapleIngredients.length > 0 ? `[있는 양념·소스]\n${effectiveSettings.stapleIngredients.join(', ')}` : '',
      effectiveSettings.allergens.length > 0 ? `[빼야 할 재료]\n${effectiveSettings.allergens.join(', ')}` : '',
      aiUserRequest ? `[요청]\n${aiUserRequest}` : '',
      '',
      '조건: 위에 없는 재료는 \'추가 필요\'로 따로 표시해줘. 각 메뉴는 아래 JSON 형식으로 답해줘.',
      '{"title":"","servings":0,"minutes":0,"ingredients":[{"name":"","amount":"","have":true}],"steps":[""],"tip":""}',
    ].filter(Boolean).join('\n')
  }, [aiPromptOpen, lots, basketIds, effectiveSettings, aiUserRequest])

  if (loading) {
    return (
      <div className="page">
        <header className="page-header">
          <h1 className={styles.pageTitle}>📖 레시피</h1>
        </header>
        <div className={styles.loading}>레시피 불러오는 중…</div>
      </div>
    )
  }

  return (
    <div className="page">
      <header className={styles.header}>
        <h1 className={styles.pageTitle}>📖 레시피</h1>
        <button className={styles.aiBtn} onClick={() => setAiPromptOpen(true)} title="AI 프롬프트 생성">
          AI
        </button>
      </header>

      {/* Type chips */}
      <div className={styles.chips}>
        {(Object.keys(TYPE_LABELS) as RecommendType[]).map(type => (
          <button
            key={type}
            className={`${styles.chip} ${activeType === type ? styles.chipActive : ''}`}
            onClick={() => setActiveType(type)}
          >
            {TYPE_LABELS[type]}
          </button>
        ))}
      </div>

      {/* Custom ingredient picker */}
      {activeType === 'custom' && (
        <div className={styles.customPicker}>
          <p className={styles.customPickerLabel}>
            포함할 재료 선택 {selectedIngIds.length > 0 && <span className={styles.customPickerCount}>({selectedIngIds.length}개 선택됨)</span>}
          </p>
          <div className={styles.customPickerChips}>
            {customIngOptions.map(opt => {
              const key = opt.resolvedId ?? `__text__${opt.name}`
              const active = selectedIngIds.includes(key)
              return (
                <button
                  key={key}
                  className={`${styles.customChip} ${active ? styles.customChipActive : ''} ${!opt.resolvedId ? styles.customChipText : ''}`}
                  onClick={() => {
                    setSelectedIngIds(prev =>
                      active ? prev.filter(id => id !== key) : [...prev, key]
                    )
                    setVisibleCount(30)
                  }}
                >
                  {opt.icon} {opt.name}
                </button>
              )
            })}
          </div>
          {selectedIngIds.length > 0 && (
            <button className={styles.customClearBtn} onClick={() => setSelectedIngIds([])}>
              선택 초기화
            </button>
          )}
        </div>
      )}

      {/* Favorites-only toggle (shown only on non-favorites tabs) */}
      {activeType !== 'favorites' && activeType !== 'custom' && (
        <div className={styles.favFilterRow}>
          <button
            className={`${styles.favFilterBtn} ${favoritesOnly ? styles.favFilterBtnActive : ''}`}
            onClick={() => { setFavoritesOnly(v => !v); setVisibleCount(30) }}
          >
            {favoritesOnly ? '⭐ 즐겨찾기만 보는 중' : '⭐ 즐겨찾기만 보기'}
          </button>
        </div>
      )}

      <div className="page-content">
        {displayedMatches.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>🍳</span>
            <p>조건에 맞는 레시피가 없어요</p>
            <p className={styles.emptyHint}>
              {activeType === 'favorites' ? '레시피 카드의 ♡를 눌러 즐겨찾기에 추가하세요' :
               favoritesOnly ? '이 탭에서 즐겨찾기한 레시피가 없어요' :
               activeType === 'custom' && selectedIngIds.length === 0 ? '위에서 포함할 재료를 선택하세요' :
               activeType === 'custom' ? '선택한 재료를 모두 쓰는 레시피가 없어요' :
               activeType === 'basket' ? '냉털 바구니에 재료를 담아보세요' :
               activeType === 'noShopping' ? '더 많은 재료를 등록하면 보여요' :
               '다른 추천 유형을 시도해보세요'}
            </p>
          </div>
        ) : (
          <>
            <p className={styles.resultCount}>{displayedMatches.length}개 레시피</p>
            {displayedMatches.slice(0, visibleCount).map(m => (
              <RecipeCard
                key={m.recipe.id}
                match={m}
                isFavorite={favoriteIds.has(m.recipe.id)}
                onToggleFavorite={() => toggleFavorite(m.recipe.id)}
                onClick={() => setSelected(m)}
              />
            ))}
            {visibleCount < displayedMatches.length && (
              <button
                className={styles.loadMoreBtn}
                onClick={() => setVisibleCount(v => v + 30)}
              >
                더보기 ({Math.min(visibleCount, displayedMatches.length)}/{displayedMatches.length})
              </button>
            )}
          </>
        )}
      </div>

      {selected && (
        <RecipeDetail
          match={selected}
          lots={lots}
          isFavorite={favoriteIds.has(selected.recipe.id)}
          onToggleFavorite={() => toggleFavorite(selected.recipe.id)}
          onClose={() => { window.history.back() }}
        />
      )}

      {aiPromptOpen && (
        <AiPromptModal
          prompt={aiPrompt}
          userRequest={aiUserRequest}
          onUserRequestChange={setAiUserRequest}
          onClose={() => setAiPromptOpen(false)}
        />
      )}
    </div>
  )
}

function RecipeCard({ match, isFavorite, onToggleFavorite, onClick }: {
  match: RecipeMatch
  isFavorite?: boolean
  onToggleFavorite?: () => void
  onClick: () => void
}) {
  const { recipe, basketUsed, haveCount, matchRate, missingCount, reasons } = match
  const pct = Math.round(matchRate * 100)
  const imgUrl = recipe.imageUrl?.replace('http://', 'https://')

  return (
    <div className={styles.card} onClick={onClick} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onClick() }}>
      {onToggleFavorite && (
        <button
          className={`${styles.favoriteBtn} ${isFavorite ? styles.favoriteBtnActive : ''}`}
          onClick={e => { e.stopPropagation(); onToggleFavorite() }}
          aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
        >
          {isFavorite ? '♥' : '♡'}
        </button>
      )}
      {imgUrl && (
        <div className={styles.cardImg}>
          <img src={imgUrl} alt="" loading="lazy" onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
        </div>
      )}
      <div className={styles.cardBody}>
        <div className={styles.cardTop}>
          <span className={styles.cardTitle}>{recipe.title}</span>
          <div className={styles.cardMeta}>
            {recipe.minutes && <span>⏱ {recipe.minutes}분</span>}
            {recipe.servings && <span>👥 {recipe.servings}인분</span>}
            {recipe.difficulty && <span>{recipe.difficulty}</span>}
          </div>
        </div>
        <div className={styles.cardStats}>
          <span className={styles.statMatch} style={{ '--pct': `${pct}%` } as React.CSSProperties}>
            보유 {pct}%
          </span>
          {haveCount > 0 && <span className={styles.statHave}>🧊 {haveCount}개</span>}
          {basketUsed > 0 && <span className={styles.statBasket}>🧺 {basketUsed}개</span>}
          {missingCount > 0 && <span className={styles.statMissing}>부족 {missingCount}개</span>}
        </div>
        {reasons.length > 0 && (
          <p className={styles.cardReason}>{reasons[0]}</p>
        )}
        {recipe.dishType && (
          <span className={styles.cardTag}>{recipe.dishType}</span>
        )}
      </div>
    </div>
  )
}

function RecipeDetail({ match, lots, isFavorite, onToggleFavorite, onClose }: {
  match: RecipeMatch
  lots: ReturnType<typeof useStockLots>
  isFavorite?: boolean
  onToggleFavorite?: () => void
  onClose: () => void
}) {
  const { recipe, matches } = match
  const imgUrl = recipe.imageUrl?.replace('http://', 'https://')
  const { panelRef, handleRef, handleClick } = useDragToClose(onClose)

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.detail} ref={panelRef} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHandle} ref={handleRef} onClick={handleClick} />

        {/* Header */}
        {imgUrl && (
          <div className={styles.detailImg}>
            <img src={imgUrl} alt={recipe.title} onError={e => { (e.target as HTMLImageElement).parentElement!.style.display = 'none' }} />
          </div>
        )}
        <div className={styles.detailHeader}>
          <div className={styles.detailTitleRow}>
            <h2 className={styles.detailTitle}>{recipe.title}</h2>
            {onToggleFavorite && (
              <button
                className={`${styles.favoriteBtn} ${styles.favoriteBtnLg} ${isFavorite ? styles.favoriteBtnActive : ''}`}
                onClick={onToggleFavorite}
                aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              >
                {isFavorite ? '♥' : '♡'}
              </button>
            )}
          </div>
          <div className={styles.detailMeta}>
            {recipe.minutes && <span>⏱ {recipe.minutes}분</span>}
            {recipe.servings && <span>👥 {recipe.servings}인분</span>}
            {recipe.difficulty && <span>난이도: {recipe.difficulty}</span>}
            {recipe.calories && <span>{recipe.calories}kcal</span>}
          </div>
          {recipe.summary && <p className={styles.detailSummary}>{recipe.summary}</p>}
        </div>

        <div className={styles.detailContent}>
          {/* Ingredients */}
          <section className={styles.detailSection}>
            <h3 className={styles.detailSectionTitle}>재료</h3>
            <IngredientGroupList matches={matches} lots={lots} />
          </section>

          {/* Steps */}
          {recipe.steps.length > 0 && (
            <section className={styles.detailSection}>
              <h3 className={styles.detailSectionTitle}>만드는 법</h3>
              {recipe.steps.map(step => (
                <div key={step.order} className={styles.step}>
                  <span className={styles.stepNum}>{step.order}</span>
                  <p className={styles.stepText}>{step.text}</p>
                </div>
              ))}
            </section>
          )}

          {/* Tip */}
          {recipe.tip && (
            <section className={styles.detailSection}>
              <h3 className={styles.detailSectionTitle}>💡 Tip</h3>
              <p className={styles.tipText}>{recipe.tip}</p>
            </section>
          )}

          {/* Source */}
          <p className={styles.detailSource}>출처: {recipe.source.sourceName ?? recipe.source.provider}</p>
        </div>

        <button className={styles.detailClose} onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}

function IngredientGroupList({ matches, lots }: {
  matches: RecipeMatch['matches']
  lots: ReturnType<typeof useStockLots>
}) {
  // Group by ingredient.group, preserving order of first appearance
  const sections: Array<{ group: string | undefined; items: RecipeMatch['matches'] }> = []
  const seen = new Map<string, RecipeMatch['matches']>()

  for (const m of matches) {
    const key = m.ingredient.group ?? ''
    if (!seen.has(key)) {
      seen.set(key, [])
      sections.push({ group: m.ingredient.group, items: seen.get(key)! })
    }
    seen.get(key)!.push(m)
  }

  if (sections.length <= 1) {
    // No meaningful grouping — flat list
    return <>{matches.map((m, i) => <IngredientLine key={i} match={m} lots={lots} />)}</>
  }

  return (
    <>
      {sections.map((sec, si) => (
        <div key={si}>
          {sec.group && (
            <p className={styles.ingGroupHeader}>{sec.group}</p>
          )}
          {sec.items.map((m, i) => <IngredientLine key={i} match={m} lots={lots} />)}
        </div>
      ))}
    </>
  )
}

function IngredientLine({ match, lots }: {
  match: RecipeMatch['matches'][0]
  lots: ReturnType<typeof useStockLots>
}) {
  const { ingredient: ing, status, lotId, substituteFor } = match
  const lot = lotId ? lots.find(l => l.id === lotId) : undefined

  const statusIcon = {
    have: '✅',
    substitute: '🔄',
    missing: '❌',
    staple: '🧂',
    always: '💧',
  }[status]

  const statusClass = {
    have: styles.ingHave,
    substitute: styles.ingSub,
    missing: styles.ingMissing,
    staple: styles.ingStaple,
    always: styles.ingHave,
  }[status]

  return (
    <div className={`${styles.ingLine} ${statusClass}`}>
      <span className={styles.ingStatus}>{statusIcon}</span>
      <div className={styles.ingInfo}>
        <span className={styles.ingName}>{ing.name}</span>
        {ing.amountText && <span className={styles.ingAmount}>{ing.amountText}</span>}
        {ing.group && <span className={styles.ingGroup}>({ing.group})</span>}
        {status === 'substitute' && substituteFor && (
          <span className={styles.ingSubNote}>대체 가능</span>
        )}
        {lot && (
          <span className={styles.ingLot}>
            {lot.icon} {lot.displayName}
            {lot.priorityLevel && lot.priorityLevel >= 3 && <span className={styles.ingUrgent}> 🔥</span>}
          </span>
        )}
      </div>
    </div>
  )
}

function AiPromptModal({ prompt, userRequest, onUserRequestChange, onClose }: {
  prompt: string
  userRequest: string
  onUserRequestChange: (v: string) => void
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const { panelRef, handleRef, handleClick } = useDragToClose(onClose)

  async function handleCopy() {
    await navigator.clipboard.writeText(prompt)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.aiModal} ref={panelRef} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHandle} ref={handleRef} onClick={handleClick} />
        <h2 className={styles.aiTitle}>🤖 AI에게 물어보기</h2>
        <p className={styles.aiDesc}>현재 재료로 AI 프롬프트를 생성해요. 복사해서 ChatGPT 등에 붙여넣으세요.</p>

        <label className={styles.aiLabel}>추가 요청 (선택)</label>
        <input
          className={styles.aiInput}
          value={userRequest}
          onChange={e => onUserRequestChange(e.target.value)}
          placeholder="예: 채식 메뉴만, 20분 이내, 간단한 것으로"
        />

        <div className={styles.aiPromptBox}>
          <pre className={styles.aiPromptText}>{prompt}</pre>
        </div>

        <div className={styles.aiActions}>
          <button className={styles.aiCopyBtn} onClick={handleCopy}>
            {copied ? '✅ 복사됨' : '📋 복사'}
          </button>
          <button className={styles.aiCloseBtn} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}
