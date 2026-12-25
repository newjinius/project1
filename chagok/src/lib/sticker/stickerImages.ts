// Paper Cut 스티커/메모 에셋 매핑.
// iconKey → 투명 배경 스티커 PNG. 없거나 로드 실패 시 StickerImage가 라인 아이콘으로 폴백(데이터 불변).
export const STICKER_IMAGE_MAP: Record<string, string> = {
  heart: '/paper-cut/stickers/heart.png',
  coffee: '/paper-cut/stickers/coffee.png',
  star: '/paper-cut/stickers/star.png',
  lightbulb: '/paper-cut/stickers/lightbulb.png',
  trophy: '/paper-cut/stickers/trophy.png',
  mail: '/paper-cut/stickers/envelope.png', // 앱 iconKey 'mail' = envelope 에셋
}

// 새 스티커 생성 시 제공하는 Paper Cut 스티커 세트(아이콘). 이름은 사용자 자유.
export const PAPER_STICKER_KEYS: string[] = ['heart', 'coffee', 'star', 'mail', 'trophy', 'lightbulb']

export function getStickerImagePath(iconKey: string): string | undefined {
  return STICKER_IMAGE_MAP[iconKey]
}

export function hasStickerImage(iconKey: string): boolean {
  return !!STICKER_IMAGE_MAP[iconKey]
}

// 기억병 메모지 색 PNG (5색). 스티커 색(STICKER_COLORS)을 가장 가까운 메모 색에 매핑.
const MEMO_BY_COLOR: Record<string, string> = {
  '#F6E7BD': 'yellow', // butter-yellow
  '#F1D5CF': 'peach', // dusty-peach
  '#DCE7F3': 'blue', // soft-blue
  '#DFE9D5': 'mint', // muted-mint
  '#E5DDF0': 'lavender', // lavender
  '#EADAC6': 'yellow', // caramel-beige → warm
  '#F2D8B8': 'peach', // soft-orange → peach
  '#E7E5E0': 'lavender', // warm-gray → 중립 → lavender
}
const MEMO_CYCLE = ['yellow', 'peach', 'blue', 'mint', 'lavender']

// 색(없으면 seed 해시로 안정적 색) → 메모 PNG 경로
export function getMemoImagePath(color?: string | null, seed?: string): string {
  let name: string | undefined
  if (color) name = MEMO_BY_COLOR[color.toUpperCase()]
  if (!name) {
    let h = 0
    const s = seed ?? color ?? ''
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
    name = MEMO_CYCLE[h % MEMO_CYCLE.length]
  }
  return `/paper-cut/memos/${name}.png`
}

export const UNFOLDED_MEMO = '/paper-cut/memos/unfolded.png'
