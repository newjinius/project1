'use client'

import type { EntryWithStickers } from '@/types'
import { PencilLine } from 'lucide-react'
import EntryCard, { type EditPhoto } from './EntryCard'

interface Props {
  entries: EntryWithStickers[]
  onDelete: (id: string) => void
  onStickerOpen: (id: string) => void
  onUpdate: (id: string, text: string) => void
  onUpdatePhotos: (entryId: string, items: EditPhoto[]) => void
  onChangeTime: (id: string, recordedAtISO: string) => void
  onCopied: () => void
  onEditingChange: (id: string, editing: boolean) => void
  timezone: string
  focusId?: string
  loading?: boolean
}

export default function Timeline({ entries, onDelete, onStickerOpen, onUpdate, onUpdatePhotos, onChangeTime, onCopied, onEditingChange, timezone, focusId, loading }: Props) {
  if (entries.length === 0) {
    // 날짜 전환 로딩 중에는 '기록 없음' 대신 조용한 로딩 표시(이전 날짜 기록 오인·깜빡임 방지)
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center py-20" aria-busy="true" aria-live="polite">
          <div className="w-7 h-7 rounded-full border-2 border-paper-edge border-t-warm-taupe animate-spin" />
        </div>
      )
    }
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center select-none">
        <div className="w-14 h-14 rounded-full bg-paper-edge/40 flex items-center justify-center mb-4">
          <PencilLine size={22} className="text-muted-brown/50" strokeWidth={1.5} />
        </div>
        <p className="text-muted-brown text-sm font-medium">아직 기록이 없어요</p>
        <p className="text-muted-brown/60 text-xs mt-1">아래 입력창에서 첫 기록을 남겨보세요</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {entries.map((entry, i) => (
        <EntryCard
          key={entry.id}
          entry={entry}
          onDelete={() => onDelete(entry.id)}
          onStickerOpen={() => onStickerOpen(entry.id)}
          onUpdate={(text) => onUpdate(entry.id, text)}
          onUpdatePhotos={onUpdatePhotos}
          onChangeTime={(iso) => onChangeTime(entry.id, iso)}
          onCopied={onCopied}
          onEditingChange={onEditingChange}
          timezone={timezone}
          isOptimistic={entry.id.startsWith('opt-')}
          isLast={i === entries.length - 1}
          focused={focusId === entry.id}
        />
      ))}
    </div>
  )
}
