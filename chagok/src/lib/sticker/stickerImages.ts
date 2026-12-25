// Paper Cut 스티커/메모 에셋 매핑 (최적화 WebP).
// iconKey → 투명 WebP. 없거나 로드 실패 시 StickerImage가 라인 아이콘으로 폴백(데이터 불변).

const STK = '/paper-cut/stickers'

// 스티커북 카테고리(아이콘 탐색용 — 기록/이름 의미 고정 아님). 기본 6종 + 신규 24종 = 30.
export const STICKER_CATALOG: { category: string; keys: string[] }[] = [
  { category: '기본', keys: ['heart', 'coffee', 'star', 'mail', 'trophy', 'lightbulb'] },
  { category: '자연', keys: ['sun', 'moon', 'cloud', 'raindrop', 'rainbow', 'clover'] },
  { category: '일상', keys: ['book', 'headphones', 'camera', 'cake', 'house', 'suitcase'] },
  { category: '관계·취향', keys: ['bear', 'ribbon', 'gift', 'chat', 'handshake', 'music-note'] },
  { category: '여러 순간', keys: ['sneaker', 'sprout', 'lightning', 'sad-tear', 'broken-heart', 'bandage'] },
]

// 새 스티커 생성 시 제공하는 전체 아이콘(순서 = 카탈로그). 이름은 사용자 자유.
export const PAPER_STICKER_KEYS: string[] = STICKER_CATALOG.flatMap(c => c.keys)

// 접근성(aria)용 한국어 명칭. 사용자가 짓는 스티커 이름과는 별개(아이콘 설명).
export const STICKER_LABELS: Record<string, string> = {
  heart: '하트', coffee: '커피', star: '별', mail: '편지', trophy: '트로피', lightbulb: '전구',
  sun: '해', moon: '달', cloud: '구름', raindrop: '빗방울', rainbow: '무지개', clover: '클로버',
  book: '책', headphones: '헤드폰', camera: '카메라', cake: '케이크', house: '집', suitcase: '여행가방',
  bear: '곰', ribbon: '리본', gift: '선물', chat: '말풍선', handshake: '악수', 'music-note': '음표',
  sneaker: '운동화', sprout: '새싹', lightning: '번개', 'sad-tear': '눈물', 'broken-heart': '깨진 하트', bandage: '반창고',
}

// 앱 iconKey 'mail' = envelope 에셋(기존 호환). 그 외는 파일명 == 키.
const FILE_OVERRIDE: Record<string, string> = { mail: 'envelope' }

export const STICKER_IMAGE_MAP: Record<string, string> = Object.fromEntries(
  PAPER_STICKER_KEYS.map(k => [k, `${STK}/${FILE_OVERRIDE[k] ?? k}.webp`]),
)

export function getStickerImagePath(iconKey: string): string | undefined {
  return STICKER_IMAGE_MAP[iconKey]
}

export function hasStickerImage(iconKey: string): boolean {
  return !!STICKER_IMAGE_MAP[iconKey]
}

// 기억병 메모지 색 (5색 WebP). 스티커 색(STICKER_COLORS) → 가장 가까운 메모 색.
const MEMO_BY_COLOR: Record<string, string> = {
  '#F6E7BD': 'yellow',
  '#F1D5CF': 'peach',
  '#DCE7F3': 'blue',
  '#DFE9D5': 'mint',
  '#E5DDF0': 'lavender',
  '#EADAC6': 'yellow',
  '#F2D8B8': 'peach',
  '#E7E5E0': 'lavender',
}
const MEMO_CYCLE = ['yellow', 'peach', 'blue', 'mint', 'lavender']

export function getMemoImagePath(color?: string | null, seed?: string): string {
  let name: string | undefined
  if (color) name = MEMO_BY_COLOR[color.toUpperCase()]
  if (!name) {
    let h = 0
    const s = seed ?? color ?? ''
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
    name = MEMO_CYCLE[h % MEMO_CYCLE.length]
  }
  return `/paper-cut/memos/${name}.webp`
}

export const UNFOLDED_MEMO = '/paper-cut/memos/unfolded.webp'

// 기억병 레이어 — 진입 시 선로딩(깜빡임/레이아웃 이동 방지)용 경로.
export const JAR_LAYER_SRCS = [
  '/paper-cut/jar/back.webp',
  '/paper-cut/jar/front.webp',
  '/paper-cut/jar/lid.webp',
]
