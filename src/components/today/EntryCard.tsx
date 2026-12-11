'use client'

import { useState, useRef, useEffect } from 'react'
import type { EntryWithStickers } from '@/types'
import { formatTimeInTimezone, dateStrInTimezone, localTimeISO } from '@/lib/utils/timezone'
import { Trash2, Sticker, Pencil, Check, X, Clock, Copy } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import StickerChip from '@/components/sticker/StickerChip'
import RichText from '@/components/ui/RichText'

interface Props {
  entry: EntryWithStickers
  onDelete: () => void
  onStickerOpen: () => void
  onUpdate: (text: string) => void
  onChangeTime: (recordedAtISO: string) => void
  onCopied: () => void
  timezone: string
  isOptimistic?: boolean
}

export default function EntryCard({ entry, onDelete, onStickerOpen, onUpdate, onChangeTime, onCopied, timezone, isOptimistic }: Props) {
  const [showActions, setShowActions] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isTimeEditing, setIsTimeEditing] = useState(false)
  const [editText, setEditText] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Focus + resize when edit mode opens
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
      el.focus()
      const len = el.value.length
      el.setSelectionRange(len, len)
    }
  }, [isEditing])

  // Auto-resize while typing
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
    }
  }, [editText, isEditing])

  const startEdit = () => {
    setEditText(entry.plain_text)
    setIsEditing(true)
    setShowActions(false)
  }

  const cancelEdit = () => setIsEditing(false)

  const saveEdit = () => {
    const trimmed = editText.trim()
    if (trimmed && trimmed !== entry.plain_text) {
      onUpdate(trimmed)
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit() }
    if (e.key === 'Escape') cancelEdit()
  }

  const startTimeEdit = () => {
    setEditDate(dateStrInTimezone(entry.recorded_at, timezone))
    setEditTime(formatTimeInTimezone(entry.recorded_at, timezone))
    setIsTimeEditing(true)
    setShowActions(false)
  }

  const saveTimeEdit = () => {
    if (editDate && editTime) onChangeTime(localTimeISO(editDate, editTime, timezone))
    setIsTimeEditing(false)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(entry.plain_text)
      onCopied()
    } catch {
      // clipboard 미지원/권한 거부 — 무시
    }
    setShowActions(false)
  }

  return (
    <div
      className={cn(
        'group relative bg-soft-white rounded-2xl px-4 py-3 border border-paper-edge/60 transition-opacity duration-200',
        isOptimistic && 'opacity-50',
      )}
    >
      <div className="flex items-start gap-3">
        {/* Time */}
        <time
          className="text-[11px] text-muted-brown/70 font-mono pt-[3px] w-9 shrink-0 text-right leading-none"
          dateTime={entry.recorded_at}
        >
          {formatTimeInTimezone(entry.recorded_at, timezone)}
        </time>

        {/* Content */}
        <div
          className="flex-1 min-w-0"
          onTouchEnd={() => !isOptimistic && !isEditing && setShowActions(v => !v)}
        >
          {isEditing ? (
            <>
              <textarea
                ref={textareaRef}
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                className="w-full bg-transparent text-ink-brown text-[15px] leading-relaxed outline-none resize-none placeholder:text-muted-brown/40"
              />
              <div className="flex items-center gap-1 mt-2 justify-end">
                <button
                  onClick={cancelEdit}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-muted-brown hover:text-ink-brown rounded-xl hover:bg-paper-edge transition-colors"
                >
                  <X size={12} strokeWidth={2} />
                  취소
                </button>
                <button
                  onClick={saveEdit}
                  disabled={!editText.trim()}
                  className={cn(
                    'flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl transition-colors',
                    editText.trim()
                      ? 'bg-warm-taupe text-soft-white hover:bg-ink-brown'
                      : 'bg-paper-edge text-muted-brown/40 cursor-default',
                  )}
                >
                  <Check size={12} strokeWidth={2} />
                  저장
                </button>
              </div>
            </>
          ) : (
            entry.plain_text.trim() && (
              <RichText
                content={entry.content}
                plainText={entry.plain_text}
                className="text-ink-brown text-[15px] leading-relaxed"
              />
            )
          )}

          {/* 첨부 사진 */}
          {entry.attachments && entry.attachments.length > 0 && (
            <div className={cn(
              'grid gap-1.5 mt-2',
              entry.attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
            )}>
              {entry.attachments.map(a => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={a.id}
                  src={a.url}
                  alt=""
                  loading="lazy"
                  className={cn(
                    'w-full rounded-xl object-cover border border-paper-edge/60',
                    entry.attachments!.length === 1 ? 'max-h-72' : 'aspect-square',
                  )}
                />
              ))}
            </div>
          )}

          {entry.stickers.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {entry.stickers.map(s => (
                <StickerChip key={s.id} sticker={s} />
              ))}
            </div>
          )}

          {/* 날짜·시간 변경 패널 (§5) */}
          {isTimeEditing && (
            <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
              <input
                type="date"
                value={editDate}
                onChange={e => setEditDate(e.target.value)}
                className="text-xs bg-paper-cream border border-paper-edge rounded-lg px-2 py-1 text-ink-brown outline-none"
              />
              <input
                type="time"
                value={editTime}
                onChange={e => setEditTime(e.target.value)}
                className="text-xs bg-paper-cream border border-paper-edge rounded-lg px-2 py-1 text-ink-brown outline-none"
              />
              <button
                onClick={e => { e.stopPropagation(); saveTimeEdit() }}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl bg-warm-taupe text-soft-white hover:bg-ink-brown transition-colors"
              >
                <Check size={12} strokeWidth={2} />저장
              </button>
              <button
                onClick={e => { e.stopPropagation(); setIsTimeEditing(false) }}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-muted-brown hover:text-ink-brown rounded-xl hover:bg-paper-edge transition-colors"
              >
                <X size={12} strokeWidth={2} />취소
              </button>
            </div>
          )}
        </div>

        {/* Action buttons (hidden while editing) */}
        {!isOptimistic && !isEditing && !isTimeEditing && (
          <div className={cn(
            'flex flex-col items-center gap-1 shrink-0 -mr-1 pt-0.5 transition-opacity',
            showActions ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}>
            <button
              onClick={e => { e.stopPropagation(); startEdit() }}
              className="p-1.5 rounded-xl text-muted-brown/40 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors"
              aria-label="수정"
            >
              <Pencil size={14} strokeWidth={1.5} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); startTimeEdit() }}
              className="p-1.5 rounded-xl text-muted-brown/40 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors"
              aria-label="날짜·시간 변경"
            >
              <Clock size={14} strokeWidth={1.5} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); handleCopy() }}
              className="p-1.5 rounded-xl text-muted-brown/40 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors"
              aria-label="복사"
            >
              <Copy size={14} strokeWidth={1.5} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); onStickerOpen() }}
              className="p-1.5 rounded-xl text-muted-brown/40 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors"
              aria-label="스티커"
            >
              <Sticker size={14} strokeWidth={1.5} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); onDelete() }}
              className="p-1.5 rounded-xl text-muted-brown/40 hover:text-red-400 hover:bg-red-50 transition-colors"
              aria-label="삭제"
            >
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
