import { useState, useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db } from '../db'
import { useStockLots, consumeStockLot, updateStockLot } from '../hooks/useStockLots'
import { useBasketLotIds, addToBasket } from '../hooks/useBasket'
import { useUserRecipes, useFavorites } from '../hooks/useUserRecipes'
import { recommendRecipes, type RecommendType, type RecipeMatch } from '../lib/recipeEngine'
import { findIngredientByName } from '../hooks/useIngredients'
import { useDragToClose } from '../hooks/useDragToClose'
import type { Recipe, IngredientDef, AppSettings, StockLot } from '../db/types'
import IngredientIcon from '../components/IngredientIcon'
import UiIcon from '../components/UiIcon'
import { navImage } from '../lib/feltAssets'
import { useDragScroll } from '../hooks/useDragScroll'
import styles from './Recipe.module.css'

type AllType = RecommendType | 'mine'

const TYPE_LABELS: Record<AllType, string> = {
  basket: '바구니 중심',
  priority: '등급 중심',
  noShopping: '장보기 없이',
  fewMore: '한두 개만 더',
  custom: '재료 골라서',
  favorites: '즐겨찾기',
  mine: '내 레시피',
}

export default function RecipePage() {
  const navigate = useNavigate()
  const chipsRef = useDragScroll<HTMLDivElement>()
  const basketStripRef = useDragScroll<HTMLDivElement>()
  const [recipes, setRecipes] = useState<Recipe[] | null>(null)
  const [ingredientMap, setIngredientMap] = useState<Map<string, IngredientDef>>(new Map())
  const [loading, setLoading] = useState(true)
  // 냉털 탭 '요리 추천' CTA로 진입 시 해당 추천 유형으로 시작
  // (HashRouter는 navigate state가 유실될 수 있어 sessionStorage 사용)
  const [activeType, setActiveType] = useState<AllType>(() => {
    try {
      const rec = sessionStorage.getItem('fridge:recipeRec')
      if (rec) { sessionStorage.removeItem('fridge:recipeRec'); return rec as AllType }
    } catch { /* ignore */ }
    return 'basket'
  })
  const [selected, setSelected] = useState<RecipeMatch | null>(null)
  const [visibleCount, setVisibleCount] = useState(30)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [selectedIngIds, setSelectedIngIds] = useState<string[]>([])
  // 상세 필터 (카테고리 / 조리시간 / 즐겨찾기) — 필터 시트
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterCats, setFilterCats] = useState<Set<string>>(new Set())
  const [filterTime, setFilterTime] = useState<'' | '15' | '30' | '60' | '60+'>('')
  const [ingSearch, setIngSearch] = useState('') // 재료 골라서 — 재료 검색
  const [aiPromptOpen, setAiPromptOpen] = useState(false)
  const [aiUserRequest, setAiUserRequest] = useState('')
  const [cookToast, setCookToast] = useState<{ msg: string; onUndo?: () => void } | null>(null)

  useEffect(() => {
    if (!cookToast) return
    const t = setTimeout(() => setCookToast(null), 5000)
    return () => clearTimeout(t)
  }, [cookToast])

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
  const basketLots = useMemo(() => lots.filter(l => basketIds.has(l.id)), [lots, basketIds])
  const settings = useLiveQuery(() => db.settings.get(1))
  const userRecipes = useUserRecipes()
  const { favoriteIds, toggle: toggleFavorite } = useFavorites()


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

  // (바구니 비었을 때 basket→priority 자동 전환 제거:
  //  cloud 바구니 지연 로드 시 priority로 고착되고, 빈 상태는 basket 탭 안내가 담당)

  const defaultSettings: AppSettings = useMemo(() => ({
    id: 1,
    stapleIngredients: [],
    equipment: [],
    excludedIngredients: [],
    allergens: [],
    timezone: 'Asia/Seoul',
    weekStartsOn: 1,
    autoPriorityEnabled: false,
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

  const allRecipes = useMemo(() => {
    if (!recipes) return []
    return [...recipes, ...(userRecipes ?? [])]
  }, [recipes, userRecipes])

  const matches = useMemo(() => {
    if (!recipes || loading) return []
    if (activeType === 'mine') {
      if (!userRecipes?.length) return []
      // 'favorites' 타입은 재고 필터를 걸지 않음 → 등록한 레시피 전부 표시
      // ('noShopping'은 지금 재고로 만들 수 있는 것만 남겨서, 재료 없는 내 레시피가 사라졌음)
      return recommendRecipes('favorites', lots, basketIds, effectiveSettings, userRecipes, ingredientMap, undefined, 300)
    }
    if (activeType === 'custom' && selectedIngIds.length > 0) {
      const idTerms: string[] = []
      const textTerms: string[] = []
      for (const key of selectedIngIds) {
        if (key.startsWith('__text__')) textTerms.push(key.slice(8))
        else idTerms.push(key)
      }
      return recommendRecipes(activeType, lots, basketIds, effectiveSettings, allRecipes, ingredientMap,
        idTerms.length > 0 ? idTerms : undefined, 300, textTerms.length > 0 ? textTerms : undefined)
    }
    return recommendRecipes(activeType, lots, basketIds, effectiveSettings, allRecipes, ingredientMap, undefined, 300)
  }, [recipes, activeType, lots, basketIds, effectiveSettings, ingredientMap, loading, selectedIngIds, userRecipes, allRecipes])

  // Reset counts/filters when tab changes
  useEffect(() => {
    setVisibleCount(30)
    setFavoritesOnly(false)
    setSelectedIngIds([])
    setFilterCats(new Set())
    setFilterTime('')
    setIngSearch('')
  }, [activeType])

  // 재료 골라서 — 검색어로 재료 칩 필터
  const filteredIngOptions = useMemo(() => {
    const q = ingSearch.trim().toLowerCase().replace(/\s/g, '')
    if (!q) return customIngOptions
    return customIngOptions.filter(o => o.name.toLowerCase().replace(/\s/g, '').includes(q))
  }, [customIngOptions, ingSearch])

  // 현재 추천 결과에 존재하는 카테고리(dishType) 목록 (빈도순)
  const catOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of matches) {
      const d = m.recipe.dishType
      if (d) counts.set(d, (counts.get(d) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }))
  }, [matches])

  const activeFilterCount =
    filterCats.size + (filterTime ? 1 : 0) + (favoritesOnly && activeType !== 'favorites' ? 1 : 0)

  const displayedMatches = useMemo(() => {
    let r = matches
    if (activeType === 'favorites' || favoritesOnly) {
      r = r.filter(m => favoriteIds.has(m.recipe.id))
    }
    if (filterCats.size > 0) {
      r = r.filter(m => m.recipe.dishType != null && filterCats.has(m.recipe.dishType))
    }
    if (filterTime) {
      r = r.filter(m => {
        const min = m.recipe.minutes
        if (min == null) return false
        if (filterTime === '15') return min <= 15
        if (filterTime === '30') return min <= 30
        if (filterTime === '60') return min <= 60
        return min > 60 // '60+'
      })
    }
    return r
  }, [matches, activeType, favoritesOnly, favoriteIds, filterCats, filterTime])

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
          <h1 className={styles.pageTitle}>레시피</h1>
        </header>
        <div className={styles.loading}>레시피 불러오는 중…</div>
      </div>
    )
  }

  return (
    <div className="page">
      <header className={styles.header}>
        <h1 className={styles.pageTitle}>레시피</h1>
        <div className={styles.headerActions}>
          <button
            className={`${styles.filterBtn} ${activeFilterCount > 0 ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterOpen(true)}
            title="필터"
          >
            <UiIcon name="filter" size={15} /> 필터{activeFilterCount > 0 && <span className={styles.filterBadge}>{activeFilterCount}</span>}
          </button>
          <button className={styles.aiBtn} onClick={() => setAiPromptOpen(true)} title="AI 프롬프트 생성">
            AI
          </button>
        </div>
      </header>

      {/* Type chips */}
      <div className={styles.chips} ref={chipsRef}>
        {(Object.keys(TYPE_LABELS) as AllType[]).map(type => (
          <button
            key={type}
            className={`${styles.chip} ${activeType === type ? styles.chipActive : ''}`}
            onClick={() => setActiveType(type)}
          >
            {TYPE_LABELS[type]}
          </button>
        ))}
      </div>

      {/* 내 레시피 add button */}
      {activeType === 'mine' && (
        <div className={styles.mineAddRow}>
          <button className={styles.mineAddBtn} onClick={() => navigate('/recipe/new')}>
            + 새 레시피 등록
          </button>
        </div>
      )}

      {/* Custom ingredient picker */}
      {activeType === 'custom' && (
        <div className={styles.customPicker}>
          <p className={styles.customPickerLabel}>
            포함할 재료 선택 {selectedIngIds.length > 0 && <span className={styles.customPickerCount}>({selectedIngIds.length}개 선택됨)</span>}
          </p>
          <div className={styles.ingSearchRow}>
            <UiIcon name="search" size={16} className={styles.ingSearchIcon} />
            <input
              className={styles.ingSearchInput}
              type="search"
              placeholder="재료 검색"
              value={ingSearch}
              onChange={e => setIngSearch(e.target.value)}
              aria-label="재료 검색"
            />
            {ingSearch && (
              <button className={styles.ingSearchClear} onClick={() => setIngSearch('')} aria-label="검색 지우기">×</button>
            )}
          </div>
          <div className={styles.customPickerChips}>
            {filteredIngOptions.length === 0 ? (
              <p className={styles.ingSearchEmpty}>검색 결과가 없어요</p>
            ) : filteredIngOptions.map(opt => {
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

      {/* 활성 필터 요약 칩 */}
      {activeFilterCount > 0 && (
        <div className={styles.activeFilterRow}>
          {favoritesOnly && activeType !== 'favorites' && (
            <span className={styles.activeFilterChip}>즐겨찾기</span>
          )}
          {[...filterCats].map(c => (
            <span key={c} className={styles.activeFilterChip}>{c}</span>
          ))}
          {filterTime && (
            <span className={styles.activeFilterChip}>
              {filterTime === '60+' ? '60분 초과' : `${filterTime}분 이내`}
            </span>
          )}
          <button
            className={styles.activeFilterClear}
            onClick={() => { setFilterCats(new Set()); setFilterTime(''); setFavoritesOnly(false); setVisibleCount(30) }}
          >
            초기화
          </button>
        </div>
      )}

      <div className="page-content">
        {/* 바구니 중심: 현재 담긴 재료를 상단에 표시 */}
        {activeType === 'basket' && basketLots.length > 0 && (
          <div className={styles.basketStrip} ref={basketStripRef}>
            <span className={styles.basketStripLabel}>담은 재료</span>
            <div className={styles.basketStripChips}>
              {basketLots.map(l => (
                <span key={l.id} className={styles.basketStripChip}>
                  <IngredientIcon ingredientId={l.ingredientId} categoryId={l.categoryId} emoji={l.icon} size={15} /> {l.displayName}
                </span>
              ))}
            </div>
          </div>
        )}

        {displayedMatches.length === 0 ? (
          <div className={styles.empty}>
            <img src={navImage('recipe')} alt="" aria-hidden="true" width={56} height={56} className={styles.emptyIcon} style={{ objectFit: 'contain' }} />
            {activeType === 'basket' && basketLots.length === 0 ? (
              <>
                <p>냉털 바구니가 비어있어요</p>
                <p className={styles.emptyHint}>먹고 싶은 재료를 바구니에 담으면 그 재료로 만들 메뉴를 추천해요</p>
                <button className={styles.emptyActionBtn} onClick={() => navigate('/basket')}>바구니에 재료 담으러 가기</button>
              </>
            ) : activeType === 'basket' ? (
              <>
                <p>담은 재료로 만들 레시피를 못 찾았어요</p>
                <p className={styles.emptyHint}>조건을 완화하거나 AI에게 맞춤 레시피를 받아보세요</p>
                <div className={styles.emptyActions}>
                  <button className={styles.emptyActionBtn} onClick={() => setActiveType('fewMore')}>한두 개만 더 사서 만들기</button>
                  <button className={styles.emptyActionBtnAi} onClick={() => setAiPromptOpen(true)}>AI 맞춤 레시피</button>
                </div>
              </>
            ) : (
              <>
                <p>조건에 맞는 레시피가 없어요</p>
                <p className={styles.emptyHint}>
                  {activeType === 'mine' ? '아직 등록한 레시피가 없어요' :
                   activeType === 'favorites' ? '레시피 카드의 ♡를 눌러 즐겨찾기에 추가하세요' :
                   favoritesOnly ? '이 탭에서 즐겨찾기한 레시피가 없어요' :
                   activeType === 'custom' && selectedIngIds.length === 0 ? '위에서 포함할 재료를 선택하세요' :
                   activeType === 'custom' ? '선택한 재료를 모두 쓰는 레시피가 없어요' :
                   activeType === 'noShopping' ? '더 많은 재료를 등록하면 보여요' :
                   '다른 추천 유형을 시도해보세요'}
                </p>
                {(activeType === 'noShopping' || activeType === 'custom') && (
                  <button className={styles.emptyActionBtnAi} onClick={() => setAiPromptOpen(true)}>AI 맞춤 레시피</button>
                )}
              </>
            )}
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
                onEdit={m.recipe.source.provider === 'user' ? () => navigate(`/recipe/user/${m.recipe.id}`) : undefined}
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
          ingredientMap={ingredientMap}
          isFavorite={favoriteIds.has(selected.recipe.id)}
          onToggleFavorite={() => toggleFavorite(selected.recipe.id)}
          onClose={() => { window.history.back() }}
          onCookDone={(msg, onUndo) => { setCookToast({ msg, onUndo }); window.history.back() }}
        />
      )}

      {cookToast && (
        <div className={styles.cookToast}>
          <span>{cookToast.msg}</span>
          {cookToast.onUndo && (
            <button className={styles.cookToastUndo} onClick={() => { cookToast.onUndo!(); setCookToast(null) }}>
              실행 취소
            </button>
          )}
        </div>
      )}

      {filterOpen && (
        <FilterSheet
          catOptions={catOptions}
          filterCats={filterCats}
          filterTime={filterTime}
          favoritesOnly={favoritesOnly}
          showFavorites={activeType !== 'favorites'}
          resultCount={displayedMatches.length}
          onToggleCat={c => { setFilterCats(prev => { const n = new Set(prev); if (n.has(c)) n.delete(c); else n.add(c); return n }); setVisibleCount(30) }}
          onSetTime={t => { setFilterTime(t); setVisibleCount(30) }}
          onToggleFavorites={() => { setFavoritesOnly(v => !v); setVisibleCount(30) }}
          onReset={() => { setFilterCats(new Set()); setFilterTime(''); setFavoritesOnly(false); setVisibleCount(30) }}
          onClose={() => setFilterOpen(false)}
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

function FilterSheet({ catOptions, filterCats, filterTime, favoritesOnly, showFavorites, resultCount, onToggleCat, onSetTime, onToggleFavorites, onReset, onClose }: {
  catOptions: { name: string; count: number }[]
  filterCats: Set<string>
  filterTime: '' | '15' | '30' | '60' | '60+'
  favoritesOnly: boolean
  showFavorites: boolean
  resultCount: number
  onToggleCat: (c: string) => void
  onSetTime: (t: '' | '15' | '30' | '60' | '60+') => void
  onToggleFavorites: () => void
  onReset: () => void
  onClose: () => void
}) {
  const { panelRef, handleRef, handleClick } = useDragToClose(onClose)
  const TIMES: { value: '' | '15' | '30' | '60' | '60+'; label: string }[] = [
    { value: '', label: '전체' },
    { value: '15', label: '15분 이내' },
    { value: '30', label: '30분 이내' },
    { value: '60', label: '60분 이내' },
    { value: '60+', label: '60분 초과' },
  ]
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.filterSheet} ref={panelRef} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHandle} ref={handleRef} onClick={handleClick} />
        <div className={styles.filterSheetHead}>
          <h2 className={styles.filterSheetTitle}>필터</h2>
          <button className={styles.filterResetBtn} onClick={onReset}>초기화</button>
        </div>
        <div className={styles.filterSheetBody}>
          {showFavorites && (
            <section className={styles.filterGroup}>
              <h3 className={styles.filterGroupTitle}>즐겨찾기</h3>
              <button
                className={`${styles.filterChip} ${favoritesOnly ? styles.filterChipActive : ''}`}
                onClick={onToggleFavorites}
              >
                내가 즐겨찾기한 레시피만 보기
              </button>
            </section>
          )}
          <section className={styles.filterGroup}>
            <h3 className={styles.filterGroupTitle}>조리 시간</h3>
            <div className={styles.filterChips}>
              {TIMES.map(t => (
                <button
                  key={t.value || 'all'}
                  className={`${styles.filterChip} ${filterTime === t.value ? styles.filterChipActive : ''}`}
                  onClick={() => onSetTime(t.value)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </section>
          {catOptions.length > 0 && (
            <section className={styles.filterGroup}>
              <h3 className={styles.filterGroupTitle}>카테고리</h3>
              <div className={styles.filterChips}>
                {catOptions.map(c => (
                  <button
                    key={c.name}
                    className={`${styles.filterChip} ${filterCats.has(c.name) ? styles.filterChipActive : ''}`}
                    onClick={() => onToggleCat(c.name)}
                  >
                    {c.name} <span className={styles.filterChipCount}>{c.count}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <button className={styles.filterApplyBtn} onClick={onClose}>
          {resultCount}개 레시피 보기
        </button>
      </div>
    </div>
  )
}

// 이미지 로딩 실패/없음 시 통일된 요리 일러스트 플레이스홀더
function RecipeThumb({ url, alt, className }: { url?: string; alt?: string; className?: string }) {
  const [err, setErr] = useState(false)
  const show = url && !err
  // 사진 없음/로드 오류 → 펠트 프라이팬 대체 이미지(장식). 기존 이모지 미사용.
  return (
    <div className={`${className ?? ''} ${show ? '' : styles.thumbFallback}`}>
      {show
        ? <img src={url} alt={alt ?? ''} loading="lazy" onError={() => setErr(true)} />
        : <img src="/assets/felt/recipe/recipe-placeholder.webp" alt="" aria-hidden="true" className={styles.thumbFallbackImg} />}
    </div>
  )
}

function RecipeCard({ match, isFavorite, onToggleFavorite, onClick, onEdit }: {
  match: RecipeMatch
  isFavorite?: boolean
  onToggleFavorite?: () => void
  onClick: () => void
  onEdit?: () => void
}) {
  const { recipe, basketUsed, haveCount, matchRate, missingCount, reasons } = match
  const pct = Math.round(matchRate * 100)
  const imgUrl = recipe.imageUrl?.replace('http://', 'https://')

  return (
    <div className={styles.card} onClick={onClick} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onClick() }}>
      {onEdit && (
        <button
          className={styles.editRecipeBtn}
          onClick={e => { e.stopPropagation(); onEdit() }}
          aria-label="레시피 편집"
        >
          <UiIcon name="edit" size={16} />
        </button>
      )}
      {onToggleFavorite && (
        <button
          className={`${styles.favoriteBtn} ${isFavorite ? styles.favoriteBtnActive : ''} ${onEdit ? styles.favoriteBtnWithEdit : ''}`}
          onClick={e => { e.stopPropagation(); onToggleFavorite() }}
          aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
        >
          {isFavorite ? '♥' : '♡'}
        </button>
      )}
      <RecipeThumb url={imgUrl} className={styles.cardImg} />
      <div className={styles.cardBody}>
        <div className={styles.cardTop}>
          <span className={styles.cardTitle}>{recipe.title}</span>
          <div className={styles.cardMeta}>
            {recipe.minutes && <span>{recipe.minutes}분</span>}
            {recipe.servings && <span>{recipe.servings}인분</span>}
            {recipe.difficulty && <span>{recipe.difficulty}</span>}
          </div>
        </div>
        <div className={styles.cardStats}>
          <span className={styles.statMatch} style={{ '--pct': `${pct}%` } as React.CSSProperties}>
            보유율 {pct}%
          </span>
          {haveCount > 0 && <span className={styles.statHave}>냉장고 {haveCount}종</span>}
          {basketUsed > 0 && <span className={styles.statBasket}>바구니 {basketUsed}종</span>}
          {missingCount > 0 && <span className={styles.statMissing}>부족 {missingCount}종</span>}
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

function RecipeDetail({ match, lots, ingredientMap, isFavorite, onToggleFavorite, onClose, onCookDone }: {
  match: RecipeMatch
  lots: ReturnType<typeof useStockLots>
  ingredientMap: Map<string, IngredientDef>
  isFavorite?: boolean
  onToggleFavorite?: () => void
  onClose: () => void
  onCookDone?: (msg: string, onUndo?: () => void) => void
}) {
  const { recipe, matches } = match
  const imgUrl = recipe.imageUrl?.replace('http://', 'https://')
  const { panelRef, handleRef, handleClick } = useDragToClose(onClose)
  const [cookOpen, setCookOpen] = useState(false)
  const actionableCount = new Set(
    matches.filter(m => (m.status === 'have' || m.status === 'substitute') && !!m.lotId).map(m => m.lotId)
  ).size

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.detail} ref={panelRef} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHandle} ref={handleRef} onClick={handleClick} />

        {/* Header */}
        <RecipeThumb url={imgUrl} alt={recipe.title} className={styles.detailImg} />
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
            {recipe.minutes && <span>{recipe.minutes}분</span>}
            {recipe.servings && <span>{recipe.servings}인분</span>}
            {recipe.difficulty && <span>난이도 {recipe.difficulty}</span>}
            {recipe.calories && <span>{recipe.calories}kcal</span>}
          </div>
          {recipe.summary && <p className={styles.detailSummary}>{recipe.summary}</p>}
        </div>

        <div className={styles.detailContent}>
          {/* 보유 요약 — 목록 카드와 동일 집계(정규화 종류 기준) */}
          <div className={styles.detailSummaryBar}>
            <span className={styles.detailStatMatch}>보유율 {Math.round(match.matchRate * 100)}%</span>
            <span className={styles.detailStatSep}>·</span>
            <span>냉장고 {match.haveCount}종</span>
            {match.basketUsed > 0 && <><span className={styles.detailStatSep}>·</span><span>바구니 {match.basketUsed}종</span></>}
            {match.missingCount > 0 && <><span className={styles.detailStatSep}>·</span><span className={styles.detailStatMissing}>부족 {match.missingCount}종</span></>}
          </div>

          {/* Ingredients */}
          <section className={styles.detailSection}>
            <h3 className={styles.detailSectionTitle}>재료 <span className={styles.detailSectionNote}>(소스·조미료 포함 전체)</span></h3>
            <IngredientGroupList matches={matches} lots={lots} />
          </section>

          {/* Steps */}
          {recipe.steps.length > 0 ? (
            <section className={styles.detailSection}>
              <h3 className={styles.detailSectionTitle}>만드는 법</h3>
              {recipe.steps.map(step => (
                <div key={step.order} className={styles.step}>
                  <span className={styles.stepNum}>{step.order}</span>
                  <p className={styles.stepText}>{step.text}</p>
                </div>
              ))}
            </section>
          ) : (
            <section className={styles.detailSection}>
              <h3 className={styles.detailSectionTitle}>만드는 법</h3>
              <p className={styles.noStepsNote}>
                이 레시피는 공공데이터에 조리법 단계가 제공되지 않았어요.
                재료는 위 목록을 참고하고, 자세한 조리법은 상단 AI 버튼으로 받아보세요.
              </p>
            </section>
          )}

          {/* Tip */}
          {recipe.tip && (
            <section className={styles.detailSection}>
              <h3 className={styles.detailSectionTitle}>Tip</h3>
              <p className={styles.tipText}>{recipe.tip}</p>
            </section>
          )}

          {/* Source */}
          <p className={styles.detailSource}>출처: {recipe.source.sourceName ?? recipe.source.provider}</p>
        </div>

        {actionableCount > 0 && onCookDone && (
          <button className={styles.cookDoneBtn} onClick={() => setCookOpen(true)}>
            요리했어요!
          </button>
        )}
        <button className={styles.detailClose} onClick={onClose}>닫기</button>
      </div>

      {cookOpen && (
        <CookCompleteModal
          match={match}
          lots={lots}
          ingredientMap={ingredientMap}
          onClose={() => setCookOpen(false)}
          onDone={(msg, onUndo) => { setCookOpen(false); onCookDone!(msg, onUndo) }}
        />
      )}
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

  // 섹션(그룹)별로 모으되, 같은 종류(ingredientId/이름) 중복은 1줄로 병합 — 수량은 나열(별도 표시)
  for (const m of matches) {
    const key = m.ingredient.group ?? ''
    if (!seen.has(key)) {
      seen.set(key, [])
      sections.push({ group: m.ingredient.group, items: seen.get(key)! })
    }
    const list = seen.get(key)!
    const ingKey = m.ingredient.ingredientId ?? `n:${m.ingredient.name.replace(/\s+/g, '').toLowerCase()}`
    const dup = list.find(x => (x.ingredient.ingredientId ?? `n:${x.ingredient.name.replace(/\s+/g, '').toLowerCase()}`) === ingKey)
    if (dup) {
      // 수량 병합: 둘 다 있으면 " + "로 나열
      const a = dup.ingredient.amountText, b = m.ingredient.amountText
      if (b && a && !a.includes(b)) dup.ingredient = { ...dup.ingredient, amountText: `${a} + ${b}` }
      else if (b && !a) dup.ingredient = { ...dup.ingredient, amountText: b }
    } else {
      list.push({ ...m, ingredient: { ...m.ingredient } })
    }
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

  // 라인 스타일 통일: 보유/상시=체크, 대체=substitute, 부족=엑스(close), 상비=텍스트
  const statusMark = status === 'substitute'
    ? <UiIcon name="substitute" size={14} />
    : status === 'missing'
      ? <UiIcon name="close" size={14} />
      : status === 'staple'
        ? <span className={styles.ingStapleMark}>상비</span>
        : <UiIcon name="check" size={14} />

  const statusClass = {
    have: styles.ingHave,
    substitute: styles.ingSub,
    missing: styles.ingMissing,
    staple: styles.ingStaple,
    always: styles.ingHave,
  }[status]

  return (
    <div className={`${styles.ingLine} ${statusClass}`}>
      <span className={styles.ingStatus}>{statusMark}</span>
      <div className={styles.ingInfo}>
        <span className={styles.ingName}>{ing.name}</span>
        {ing.amountText && <span className={styles.ingAmount}>{ing.amountText}</span>}
        {ing.group && <span className={styles.ingGroup}>({ing.group})</span>}
        {status === 'substitute' && substituteFor && (
          <span className={styles.ingSubNote}>대체 가능</span>
        )}
        {lot && (
          <span className={styles.ingLot}>
            <IngredientIcon ingredientId={lot.ingredientId} categoryId={lot.categoryId} emoji={lot.icon} size={16} /> {lot.displayName}
            {lot.priorityLevel && lot.priorityLevel >= 3 && <span className={styles.ingUrgent}>냉털</span>}
          </span>
        )}
      </div>
    </div>
  )
}

type CookAction = 'all' | 'partial' | 'none'
interface CookItem {
  lotId: string
  lot: StockLot
  ingName: string
  ingAmountText: string | undefined
  action: CookAction
  remainRough: 'little' | 'some' | 'lots' | null
  remainAmount: string
}

function CookCompleteModal({ match, lots, ingredientMap, onClose, onDone }: {
  match: RecipeMatch
  lots: StockLot[]
  ingredientMap: Map<string, IngredientDef>
  onClose: () => void
  onDone: (msg: string, onUndo?: () => void) => void
}) {
  const { panelRef, handleRef, handleClick } = useDragToClose(onClose)
  const basketIds = useBasketLotIds()

  // 대상: 현재 보유 재료만(have/substitute). 소스·조미료(inventoryOnly)는 기본 제외하되,
  // 등급이 지정됐거나 냉털바구니에 담긴 소스류는 포함(기본 선택값은 '유지').
  // 같은 재고(lotId)가 레시피에 2번 등장해도 1번만 차감 — lotId 기준 유니크.
  const seenLotIds = new Set<string>()
  const actionable = match.matches.filter(m => {
    if ((m.status !== 'have' && m.status !== 'substitute') || !m.lotId) return false
    const def = m.ingredient.ingredientId ? ingredientMap.get(m.ingredient.ingredientId) : undefined
    if (def?.inventoryOnly) {
      const lot = lots.find(l => l.id === m.lotId)
      const graded = !!lot && lot.priorityLevel !== null
      if (!graded && !basketIds.has(m.lotId)) return false
    }
    if (seenLotIds.has(m.lotId)) return false
    seenLotIds.add(m.lotId)
    return true
  })

  const [items, setItems] = useState<CookItem[]>(() =>
    actionable.map(m => {
      const lot = lots.find(l => l.id === m.lotId)!
      return {
        lotId: m.lotId!,
        lot,
        ingName: m.ingredient.name,
        ingAmountText: m.ingredient.amountText,
        action: 'none', // 기본은 유지 — 사용자가 실제 사용한 재료만 선택
        remainRough: null,
        remainAmount: '',
      }
    })
  )

  function setAction(i: number, action: CookAction) {
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, action, remainRough: null, remainAmount: '' } : it))
  }

  async function handleConfirm() {
    const snapshots: Array<{
      lotId: string
      originalStatus: StockLot['status']
      originalAmount: number | null
      originalRough: StockLot['roughQuantity']
      wasInBasket: boolean
      eventId: string
    }> = []

    for (const item of items) {
      if (item.action === 'none') continue
      const basket = await db.basketEntries.get(item.lotId)
      const wasInBasket = !!basket
      const eventId = crypto.randomUUID()

      if (item.action === 'all') {
        // cloud/local 자동 분기 (status consumed + 바구니 제거 + 이벤트 기록)
        await consumeStockLot(item.lotId)
        snapshots.push({
          lotId: item.lotId, originalStatus: item.lot.status,
          originalAmount: item.lot.amount, originalRough: item.lot.roughQuantity,
          wasInBasket, eventId,
        })
      } else if (item.action === 'partial') {
        if (item.lot.quantityMode === 'rough' && item.remainRough) {
          await updateStockLot(item.lotId, { roughQuantity: item.remainRough })
          snapshots.push({
            lotId: item.lotId, originalStatus: item.lot.status,
            originalAmount: item.lot.amount, originalRough: item.lot.roughQuantity,
            wasInBasket: false, eventId,
          })
        } else if (item.lot.quantityMode === 'exact') {
          const n = parseFloat(item.remainAmount)
          if (!isNaN(n) && n >= 0) {
            await consumeStockLot(item.lotId, { amount: n, unit: item.lot.unit ?? null })
            snapshots.push({
              lotId: item.lotId, originalStatus: item.lot.status,
              originalAmount: item.lot.amount, originalRough: item.lot.roughQuantity,
              wasInBasket: false, eventId,
            })
          }
        }
      }
    }

    const consumed = items.filter(i => i.action === 'all').length
    const partial = items.filter(i => i.action === 'partial').length
    const parts = []
    if (consumed > 0) parts.push(`${consumed}개 소비 완료`)
    if (partial > 0) parts.push(`${partial}개 양 차감`)
    const msg = parts.join(' · ') || '처리 완료'

    async function undo() {
      for (const snap of snapshots) {
        await updateStockLot(snap.lotId, {
          status: snap.originalStatus,
          amount: snap.originalAmount,
          roughQuantity: snap.originalRough,
        })
        if (snap.wasInBasket) await addToBasket(snap.lotId)
      }
    }

    onDone(msg, snapshots.length > 0 ? undo : undefined)
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.cookModal} ref={panelRef} onClick={e => e.stopPropagation()}>
        <div className={styles.detailHandle} ref={handleRef} onClick={handleClick} />
        <div className={styles.cookModalHeader}>
          <h3 className={styles.cookModalTitle}>요리했어요!</h3>
          <span className={styles.cookModalSub}>{match.recipe.title} · 실제 사용한 재료만 정리해요</span>
        </div>

        <div className={styles.cookItems}>
          {items.map((item, i) => (
            <div key={item.lotId} className={styles.cookItem}>
              <div className={styles.cookItemTop}>
                <IngredientIcon ingredientId={item.lot.ingredientId} categoryId={item.lot.categoryId} emoji={item.lot.icon} size={22} className={styles.cookItemIcon} />
                <span className={styles.cookItemName}>{item.lot.displayName}</span>
                {item.ingAmountText && <span className={styles.cookItemAmt}>{item.ingAmountText}</span>}
              </div>
              <div className={styles.cookItemActions}>
                {(['none', 'partial', 'all'] as CookAction[]).map(act => (
                  <button
                    key={act}
                    className={`${styles.cookActionBtn} ${item.action === act ? styles.cookActionBtnActive : ''}`}
                    onClick={() => setAction(i, act)}
                  >
                    {act === 'all' ? '다 먹었어요' : act === 'partial' ? '일부 사용' : '유지'}
                  </button>
                ))}
              </div>
              {item.action === 'partial' && (
                <div className={styles.cookPartial}>
                  <span className={styles.cookPartialLabel}>남은 양</span>
                  {item.lot.quantityMode === 'rough' ? (
                    <div className={styles.cookRoughBtns}>
                      {(['little', 'some', 'lots'] as const).map(r => (
                        <button
                          key={r}
                          className={`${styles.cookRoughBtn} ${item.remainRough === r ? styles.cookRoughBtnActive : ''}`}
                          onClick={() => setItems(prev => prev.map((it, idx) => idx === i ? { ...it, remainRough: r } : it))}
                        >
                          {r === 'little' ? '조금' : r === 'some' ? '보통' : '많음'}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className={styles.cookExact}>
                      <input
                        type="number"
                        min="0"
                        placeholder="남은 양"
                        value={item.remainAmount}
                        onChange={e => setItems(prev => prev.map((it, idx) => idx === i ? { ...it, remainAmount: e.target.value } : it))}
                        className={styles.cookAmtInput}
                      />
                      {item.lot.unit && <span className={styles.cookUnit}>{item.lot.unit}</span>}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className={styles.cookFooter}>
          <button className={styles.cookConfirmBtn} onClick={handleConfirm}>확인</button>
          <button className={styles.cookCancelBtn} onClick={onClose}>취소</button>
        </div>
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
        <h2 className={styles.aiTitle}>AI에게 물어보기</h2>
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
            {copied ? '복사됨' : '복사'}
          </button>
          <button className={styles.aiCloseBtn} onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  )
}
