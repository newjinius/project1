import type { Recipe, RecipeIngredient, StockLot, AppSettings, IngredientDef } from '../db/types'

export type RecommendType = 'basket' | 'priority' | 'noShopping' | 'fewMore' | 'custom' | 'favorites'

export interface IngredientMatch {
  ingredient: RecipeIngredient
  status: 'have' | 'substitute' | 'missing' | 'staple' | 'always'
  lotId?: string
  substituteFor?: string
}

export interface RecipeMatch {
  recipe: Recipe
  score: number
  basketUsed: number    // basket 재료 사용 수
  haveCount: number     // 냉장고 재료 사용 수 (절대값)
  matchRate: number     // 0-1 보유율
  missingCount: number
  matches: IngredientMatch[]
  reasons: string[]
}

// ingredientId → StockLot (우선순위 높은 것)
function buildLotIndex(lots: StockLot[]): Map<string, StockLot[]> {
  const idx = new Map<string, StockLot[]>()
  for (const lot of lots) {
    if (!lot.ingredientId) continue
    if (!idx.has(lot.ingredientId)) idx.set(lot.ingredientId, [])
    idx.get(lot.ingredientId)!.push(lot)
  }
  return idx
}

function isSafetyExcluded(lot: StockLot) {
  return lot.safetyCheck === 'needed'
}

export function scoreRecipe(
  recipe: Recipe,
  lots: StockLot[],
  basketLotIds: Set<string>,
  settings: AppSettings,
  ingredientMap: Map<string, IngredientDef>,
): RecipeMatch {
  const lotIdx = buildLotIndex(lots)
  const stapleSet = new Set(settings.stapleIngredients ?? [])
  const allergenSet = new Set(settings.allergens ?? [])
  const excludedSet = new Set(settings.excludedIngredients ?? [])

  const matches: IngredientMatch[] = []

  let haveCount = 0
  let substituteSemiCount = 0
  let missingCount = 0
  let basketUsed = 0
  let prioritySum = 0
  let priorityCount = 0

  // 정규화 종류 기준 집계: 동일 재료가 레시피에 2번 등장해도 1종으로 집계(중복 방지)
  const ingKey = (ing: RecipeIngredient) =>
    ing.ingredientId ?? `n:${ing.name.replace(/\s+/g, '').toLowerCase()}`
  const countedKeys = new Set<string>()   // 보유율/부족/보유수 집계용
  const countedBasketLots = new Set<string>() // 바구니 lot 중복 집계 방지
  const scoringKeys = new Set<string>()   // 분모(종류 수) — garnish 제외

  for (const ing of recipe.ingredients) {
    const key = ingKey(ing)
    const isScoring = ing.role !== 'garnish'
    if (isScoring) scoringKeys.add(key)
    // 이 종류를 집계 카운트에 반영할지(첫 등장 + scoring 대상)
    const firstCount = isScoring && !countedKeys.has(key)

    // Check allergens/excluded
    if (ing.ingredientId) {
      if (allergenSet.has(ing.ingredientId) || excludedSet.has(ing.ingredientId)) {
        matches.push({ ingredient: ing, status: 'missing' })
        if (firstCount && !ing.optional) { missingCount++; countedKeys.add(key) }
        continue
      }
    }

    // Check always available (water)
    const def = ing.ingredientId ? ingredientMap.get(ing.ingredientId) : undefined
    if (def?.alwaysAvailable) {
      matches.push({ ingredient: ing, status: 'always' })
      if (firstCount) { haveCount++; countedKeys.add(key) }
      continue
    }

    // Check staple ingredients
    if (ing.ingredientId && stapleSet.has(ing.ingredientId)) {
      matches.push({ ingredient: ing, status: 'staple' })
      if (firstCount) { haveCount++; countedKeys.add(key) }
      continue
    }

    // Check direct stock match
    const matchingLots = ing.ingredientId ? lotIdx.get(ing.ingredientId) ?? [] : []
    const usableLots = matchingLots.filter(l => !isSafetyExcluded(l))

    // 소스·조미료는 보유율엔 포함하되 냉털 활용 점수(바구니·등급)에선 제외
    const seasoningLike = def?.inventoryOnly || ing.role === 'seasoning'

    if (usableLots.length > 0) {
      const bestLot = usableLots.sort((a, b) => (b.priorityLevel ?? 0) - (a.priorityLevel ?? 0))[0]
      matches.push({ ingredient: ing, status: 'have', lotId: bestLot.id })
      if (firstCount) {
        haveCount++
        countedKeys.add(key)
        if (!seasoningLike) {
          // Check if in basket (같은 lot 중복 집계 방지)
          if (basketLotIds.has(bestLot.id) && !countedBasketLots.has(bestLot.id)) {
            basketUsed++
            countedBasketLots.add(bestLot.id)
          }
          // Priority score
          if (bestLot.priorityLevel) {
            prioritySum += (bestLot.priorityLevel - 1) / 3
            priorityCount++
          }
        }
      }
      continue
    }

    // Check substitutes
    let foundSubstitute = false
    if (ing.ingredientId) {
      const ingDef = ingredientMap.get(ing.ingredientId)
      for (const subId of (ingDef?.substitutes ?? [])) {
        const subLots = lotIdx.get(subId)?.filter(l => !isSafetyExcluded(l)) ?? []
        if (subLots.length > 0) {
          const bestLot = subLots[0]
          matches.push({ ingredient: ing, status: 'substitute', lotId: bestLot.id, substituteFor: subId })
          if (firstCount) { substituteSemiCount += 0.5; countedKeys.add(key) }
          foundSubstitute = true
          break
        }
      }
    }

    if (!foundSubstitute) {
      matches.push({ ingredient: ing, status: 'missing' })
      if (firstCount && !ing.optional) { missingCount++; countedKeys.add(key) }
    }
  }

  const total = scoringKeys.size
  const matchRate = total > 0 ? (haveCount + substituteSemiCount) / total : 0

  // Basket score: 내 바구니에서 얼마나 소진하는가 (절대량 기준)
  const basketSize = basketLotIds.size
  const basketScore = basketSize > 0 ? basketUsed / basketSize : 0

  // Priority score
  const priorityScore = priorityCount > 0 ? prioritySum / priorityCount : 0

  // Shopping minimization score — 부족 재료에 더 강한 패널티
  const shoppingScore = Math.pow(0.6, missingCount)

  const weights = {
    basket: 0.40,
    stockMatch: 0.38,
    priority: 0.12,
    minShopping: 0.10,
  }

  const score =
    basketScore * weights.basket +
    matchRate * weights.stockMatch +
    priorityScore * weights.priority +
    shoppingScore * weights.minShopping

  // Reason strings
  const reasons: string[] = []
  const high = matches.filter(m => m.status === 'have' && m.lotId && lots.find(l => l.id === m.lotId && (l.priorityLevel === 3 || l.priorityLevel === 4)))
  if (high.length > 0) {
    const names = [...new Set(high.map(m => m.ingredient.name))].slice(0, 2).join(', ')
    reasons.push(`빨리 먹어야 할 재료: ${names}`)
  }
  if (missingCount > 0) {
    const missingNames = [...new Set(matches
      .filter(m => m.status === 'missing' && !m.ingredient.optional)
      .map(m => m.ingredient.name))]
      .slice(0, 2)
      .join(', ')
    reasons.push(`부족 재료 ${missingCount}개: ${missingNames}`)
  }

  return { recipe, score, basketUsed, haveCount, matchRate, missingCount, matches, reasons }
}

function nospace(s: string) { return s.replace(/\s+/g, '').toLowerCase() }

export function recommendRecipes(
  type: RecommendType,
  lots: StockLot[],
  basketLotIds: Set<string>,
  settings: AppSettings,
  recipes: Recipe[],
  ingredientMap: Map<string, IngredientDef>,
  customIngredientIds?: string[],
  limit = 30,
  customTextTerms?: string[],
): RecipeMatch[] {
  // Pre-filter
  const allergenSet = new Set(settings.allergens ?? [])
  const excludedSet = new Set(settings.excludedIngredients ?? [])
  const lotIdx = buildLotIndex(lots)

  const filtered = recipes.filter(recipe => {
    // 재료 없는 레시피 / 파싱 미검증 레시피 제외
    if (recipe.ingredients.length === 0) return false
    if (recipe.parseStatus === 'review') return false
    // Exclude if safety-needed lot is a required ingredient
    for (const ing of recipe.ingredients) {
      if (!ing.ingredientId) continue
      if (allergenSet.has(ing.ingredientId) || excludedSet.has(ing.ingredientId)) return false
      const matchingLots = lotIdx.get(ing.ingredientId) ?? []
      const hasOnlySafetyNeeded = matchingLots.length > 0 && matchingLots.every(isSafetyExcluded)
      if (hasOnlySafetyNeeded) return false
    }
    return true
  })

  // Score all
  const scored = filtered.map(r => scoreRecipe(r, lots, basketLotIds, settings, ingredientMap))

  // Type filter
  let candidates = scored
  switch (type) {
    case 'basket':
      // 냉털 목적: 바구니 재료를 쓰고 + 보유율 0% 아닌 레시피만
      candidates = scored.filter(m => m.basketUsed > 0 && m.matchRate > 0)
      break
    case 'priority': {
      // 냉털 목적: 보유율 0% 제외 + 급한 재료(등급 3~4) 포함
      candidates = scored.filter(m => {
        if (m.matchRate <= 0) return false
        return m.matches.some(match => {
          if (match.status !== 'have' || !match.lotId) return false
          const lot = lots.find(l => l.id === match.lotId)
          return lot && (lot.priorityLevel === 3 || lot.priorityLevel === 4)
        })
      })
      break
    }
    case 'noShopping':
      candidates = scored.filter(m => m.missingCount === 0)
      break
    case 'fewMore':
      candidates = scored.filter(m => m.missingCount >= 1 && m.missingCount <= 2)
      break
    case 'custom': {
      const hasIdTerms = customIngredientIds && customIngredientIds.length > 0
      const hasTextTerms = customTextTerms && customTextTerms.length > 0
      if (hasIdTerms || hasTextTerms) {
        candidates = scored.filter(m => {
          const idOk = !hasIdTerms || customIngredientIds!.every(id =>
            m.matches.some(match => match.ingredient.ingredientId === id && (match.status === 'have' || match.status === 'substitute'))
          )
          const textOk = !hasTextTerms || customTextTerms!.every(term => {
            const t = nospace(term)
            return m.recipe.ingredients.some(ing => {
              const n = nospace(ing.name)
              return n.includes(t) || t.includes(n)
            })
          })
          return idOk && textOk
        })
      }
      break
    }
    case 'favorites':
      // No type filter — Recipe.tsx filters by favoriteIds after
      break
  }

  // Sort
  if (type === 'basket') {
    // 바구니 활용수 → 보유율 → 부족 재료 적은 순 → 종합점수
    candidates.sort((a, b) =>
      b.basketUsed - a.basketUsed ||
      b.matchRate - a.matchRate ||
      a.missingCount - b.missingCount ||
      b.score - a.score
    )
  } else if (type === 'fewMore') {
    candidates.sort((a, b) => a.missingCount - b.missingCount || b.score - a.score)
  } else if (type === 'priority') {
    candidates.sort((a, b) => {
      const aHighPrio = a.matches.filter(m => m.status === 'have' && m.lotId && lots.find(l => l.id === m.lotId && (l.priorityLevel === 3 || l.priorityLevel === 4))).length
      const bHighPrio = b.matches.filter(m => m.status === 'have' && m.lotId && lots.find(l => l.id === m.lotId && (l.priorityLevel === 3 || l.priorityLevel === 4))).length
      return bHighPrio - aHighPrio || b.score - a.score
    })
  } else {
    candidates.sort((a, b) => b.score - a.score)
  }

  // Dedup: show only one per duplicateGroupId
  const seenGroups = new Set<string>()
  const deduped: RecipeMatch[] = []
  for (const m of candidates) {
    const gid = m.recipe.duplicateGroupId
    if (gid) {
      if (seenGroups.has(gid)) continue
      seenGroups.add(gid)
    }
    deduped.push(m)
    if (deduped.length >= limit) break
  }

  return deduped
}
