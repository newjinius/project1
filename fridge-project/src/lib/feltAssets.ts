// 펠트 에셋 매핑 유틸. asset-map.json(204 재료 + 12 카테고리 → 48 대표 iconId → webp).
// 이미지는 public/assets/felt/ 에서 URL로 서빙. icon(이모지 문자열)은 폴백으로 유지.
import assetMap from '../data/felt/asset-map.json'

const BASE = '/assets/felt'

type IconEntry = { src: string; label: string }
const icons = assetMap.icons as Record<string, IconEntry>
const ingredients = assetMap.ingredients as Record<string, string>
const categories = assetMap.categories as Record<string, string>
const navigation = assetMap.navigation as Record<string, string>
const fallbackIconId = assetMap.fallbackIconId as string

export interface IconOption { id: string; src: string; label: string }

/** 수동 선택 펠트 아이콘 저장 형식 (icon 필드에 "felt:{iconId}"로 저장 — 스키마 변경 없이 iconId 분리) */
export const FELT_PREFIX = 'felt:'
export function toFeltValue(iconId: string): string { return FELT_PREFIX + iconId }
export function parseFeltValue(value?: string | null): string | undefined {
  return value && value.startsWith(FELT_PREFIX) ? value.slice(FELT_PREFIX.length) : undefined
}

/** iconId → public URL */
export function iconSrc(iconId: string): string | undefined {
  const e = icons[iconId]
  return e ? `${BASE}/${e.src}` : undefined
}

/** ingredientId → 대표 webp URL (없으면 category 폴백 → fallbackIconId) */
export function ingredientImage(ingredientId?: string | null, categoryId?: string | null): string | undefined {
  if (ingredientId && ingredients[ingredientId]) return iconSrc(ingredients[ingredientId])
  if (categoryId && categories[categoryId]) return iconSrc(categories[categoryId])
  return iconSrc(fallbackIconId)
}

/** 카테고리 대표 webp URL */
export function categoryImage(categoryId?: string | null): string | undefined {
  if (categoryId && categories[categoryId]) return iconSrc(categories[categoryId])
  return iconSrc(fallbackIconId)
}

/** 네비 아이콘 URL (home/basket/recipe/diary) */
export function navImage(key: string): string | undefined {
  const file = navigation[key]
  return file ? `${BASE}/${file}` : undefined
}

/** 아이콘 선택 UI용 전체 옵션 (48 대표, 한국어 라벨) */
export const ICON_OPTIONS: IconOption[] = Object.entries(icons).map(([id, e]) => ({
  id, src: `${BASE}/${e.src}`, label: e.label,
}))

/** 저장고/배경 에셋 베이스 경로 */
export const FELT_BASE = BASE
