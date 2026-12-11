// Sticker icon definitions
// iconKey maps to a Lucide icon name for initial implementation.
// Replace SVG source with custom illustrated icons in a later phase.

export interface StickerIconDef {
  key: string
  label: string
  category: string
}

export const STICKER_ICONS: StickerIconDef[] = [
  // 감정/표현
  { key: 'heart',      label: '하트',    category: '감정' },
  { key: 'star',       label: '별',      category: '감정' },
  { key: 'sparkles',   label: '반짝임',  category: '감정' },
  { key: 'smile',      label: '웃음',    category: '감정' },
  { key: 'sun',        label: '햇빛',    category: '자연' },
  { key: 'moon',       label: '달',      category: '자연' },
  { key: 'cloud',      label: '구름',    category: '자연' },
  // 음식
  { key: 'coffee',     label: '커피',    category: '음식' },
  { key: 'cake-slice', label: '케이크',  category: '음식' },
  { key: 'utensils',   label: '식사',    category: '음식' },
  { key: 'cookie',     label: '쿠키',    category: '음식' },
  // 소통
  { key: 'gift',       label: '선물',    category: '소통' },
  { key: 'mail',       label: '편지',    category: '소통' },
  { key: 'message-circle', label: '말풍선', category: '소통' },
  { key: 'ribbon',     label: '리본',    category: '소통' },
  // 아이디어/기록
  { key: 'lightbulb',  label: '전구',    category: '아이디어' },
  { key: 'pencil',     label: '연필',    category: '아이디어' },
  { key: 'book-open',  label: '책',      category: '아이디어' },
  { key: 'notebook',   label: '노트',    category: '아이디어' },
  // 음악/미디어
  { key: 'music',      label: '음악',    category: '취미' },
  { key: 'headphones', label: '헤드폰',  category: '취미' },
  { key: 'camera',     label: '카메라',  category: '취미' },
  // 성취
  { key: 'trophy',     label: '트로피',  category: '성취' },
  { key: 'medal',      label: '메달',    category: '성취' },
  { key: 'check-circle', label: '완료',  category: '성취' },
  // 장소/이동
  { key: 'home',       label: '집',      category: '장소' },
  { key: 'luggage',    label: '여행',    category: '장소' },
  { key: 'plane',      label: '비행기',  category: '장소' },
  { key: 'car',        label: '자동차',  category: '장소' },
  // 동물
  { key: 'cat',        label: '고양이',  category: '동물' },
  { key: 'dog',        label: '강아지',  category: '동물' },
]

export const STICKER_ICON_CATEGORIES = [
  '감정', '자연', '음식', '소통', '아이디어', '취미', '성취', '장소', '동물',
]

export function getStickerIcon(key: string): StickerIconDef | undefined {
  return STICKER_ICONS.find(icon => icon.key === key)
}
