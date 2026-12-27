// 재료 아이콘 선택용 대표 아이콘 풀.
// 현재는 이모지를 iconId로 사용(여러 ingredientId가 같은 이모지 공유).
// 추후 asset-map.json으로 이모지 → 펠트 이미지 매핑 예정이므로, 선택 UI/데이터는
// "icon(문자열)" 값을 그대로 유지한다(에셋 교체 시 매핑 레이어만 추가).

export interface IconGroup {
  /** db category id */
  category: string
  label: string
  icons: string[]
}

// 카테고리별 대표 아이콘(ingredients.seed.json에서 실제 쓰이는 이모지 기반 + 공통)
export const ICON_GROUPS: IconGroup[] = [
  { category: 'vegfruit', label: '채소·과일', icons: ['🥬', '🧅', '🧄', '🫚', '🥔', '🍠', '🥕', '🌿', '🌱', '🥒', '🎃', '🍆', '🍅', '🫑', '🌶️', '🥦', '🍄', '🍎', '🍌', '🍋', '🥑', '🍐', '🍊', '🍍', '🫐', '🥝'] },
  { category: 'meat', label: '육류', icons: ['🥩', '🥓', '🍗'] },
  { category: 'seafood', label: '수산물', icons: ['🦐', '🦑', '🐙', '🦪', '🐚', '🐟', '🦀', '🟩'] },
  { category: 'processed', label: '가공·냉동', icons: ['🍢', '🥫', '🥓', '🌭', '🥟', '⬜', '🧊'] },
  { category: 'dairy', label: '유제품·달걀', icons: ['🥚', '🥛', '🧀', '🧈'] },
  { category: 'banchan', label: '반찬·김치', icons: ['🥬', '🟨', '🫙'] },
  { category: 'sauce', label: '소스·조미료', icons: ['🫙', '🧂', '🍬', '🌶️', '🫒', '🍶', '🍯', '🥫', '🌾', '🍛', '🍃', '🍷'] },
  { category: 'grain', label: '곡류·면류', icons: ['🍚', '🍝', '🍜', '🍡', '🌾', '🍞', '🫘'] },
  { category: 'trimmed', label: '손질·소분', icons: ['🧄', '🌿', '🧊', '🧅', '🍲', '🫚'] },
  { category: 'beverage', label: '음료·주류', icons: ['🧃', '🍷', '🍶', '🥛', '☕'] },
  { category: 'other', label: '기타', icons: ['📦', '💧', '🥜', '🌰', '🔴', '🟤', '🍯'] },
]

// 전체(중복 제거) — '전체' 탭용
export const ALL_ICONS: string[] = (() => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const g of ICON_GROUPS) for (const ic of g.icons) if (!seen.has(ic)) { seen.add(ic); out.push(ic) }
  return out
})()

export const FALLBACK_ICON = '📦'
