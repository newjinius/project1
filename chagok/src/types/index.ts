import type { User } from '@supabase/supabase-js'

export type { User }

export interface Entry {
  id: string
  user_id: string
  content: object // Tiptap JSON
  plain_text: string
  recorded_at: string // ISO string
  recorded_timezone: string
  created_at: string
  updated_at: string
}

export interface Sticker {
  id: string
  user_id: string
  name: string
  icon_key: string
  color: string
  sort_order: number
  created_at: string
  updated_at: string
}

export interface EntrySticker {
  entry_id: string
  sticker_id: string
  user_id: string
  created_at: string
}

export interface UserSettings {
  user_id: string
  timezone: string
  theme: 'light' | 'dark' | 'system'
  timeline_sort_order: 'asc' | 'desc'
  created_at: string
  updated_at: string
}

export interface Attachment {
  id: string
  entry_id: string
  user_id: string
  storage_path: string
  width: number | null
  height: number | null
  byte_size: number | null
  sort_order: number
  created_at: string
}

// Attachment with a resolved (signed) display URL
export interface AttachmentWithUrl extends Attachment {
  url: string
}

// Extended for UI
export interface EntryWithStickers extends Entry {
  stickers: Sticker[]
  attachments?: AttachmentWithUrl[]
}

// Raw shape from Supabase join
export interface EntryWithStickersRaw extends Entry {
  entry_stickers: Array<{ sticker_id: string; sticker: Sticker | null }>
}

export function mapEntryWithStickers(raw: EntryWithStickersRaw): EntryWithStickers {
  return {
    ...raw,
    stickers: (raw.entry_stickers ?? []).map(es => es.sticker).filter((s): s is Sticker => s !== null),
  }
}

// Sticker colors palette
export const STICKER_COLORS = [
  { key: 'butter-yellow', value: '#F6E7BD', label: '버터 옐로' },
  { key: 'dusty-peach',   value: '#F1D5CF', label: '더스티 피치' },
  { key: 'soft-blue',     value: '#DCE7F3', label: '소프트 블루' },
  { key: 'muted-mint',    value: '#DFE9D5', label: '뮤트 민트' },
  { key: 'lavender',      value: '#E5DDF0', label: '라벤더' },
  { key: 'caramel-beige', value: '#EADAC6', label: '카라멜 베이지' },
  { key: 'soft-orange',   value: '#F2D8B8', label: '소프트 오렌지' },
  { key: 'warm-gray',     value: '#E7E5E0', label: '웜 그레이' },
] as const

export type StickerColorKey = typeof STICKER_COLORS[number]['key']
