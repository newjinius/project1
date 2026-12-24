// 유리병 일러스트 공통 좌표계 — 모든 레이어가 동일 viewBox/경로를 공유한다.
// 추후 제작 에셋도 이 캔버스 비율(140x160)에 맞춰 교체한다.
export const JAR_VIEWBOX = '0 0 140 160'
export const JAR_RATIO = 140 / 160

// 유리병 몸통 경로(뒷면/앞면/내부 마스크 공용)
export const JAR_BODY_PATH =
  'M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z'

// 내부 마스크용 경로(살짝 안쪽 — 메모 조각이 유리 밖으로 넘치지 않도록)
export const JAR_INTERIOR_PATH =
  'M30 62 Q28 70 28 80 L28 127 Q28 138 39 140 L101 140 Q112 138 112 127 L112 80 Q112 70 110 62 Z'

// 내부 메모 조각 위치(아래 → 위로 채움). 최대 8개.
export interface MemoPos { x: number; y: number; w: number; h: number; rot: number }
export const MEMO_POSITIONS: MemoPos[] = [
  { x: 32, y: 120, w: 36, h: 22, rot: -7 },
  { x: 70, y: 118, w: 32, h: 22, rot: 6 },
  { x: 36, y: 100, w: 32, h: 20, rot: -5 },
  { x: 72, y: 102, w: 28, h: 20, rot: 7 },
  { x: 54, y: 114, w: 24, h: 16, rot: -3 },
  { x: 38, y: 82, w: 28, h: 18, rot: -6 },
  { x: 70, y: 80, w: 26, h: 18, rot: 5 },
  { x: 46, y: 65, w: 22, h: 15, rot: -4 },
]

export const MEMO_FALLBACK_COLORS = ['#F6E7BD', '#F1D5CF', '#DCE7F3', '#DFE9D5', '#E5DDF0', '#F2D8B8']
