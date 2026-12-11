'use client'

import { useState, useRef, useEffect } from 'react'
import type { EntryWithStickers } from '@/types'
import { formatTimeInTimezone } from '@/lib/utils/timezone'
import { Trash2, Sticker, Pencil, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import StickerChip from '@/components/sticker/StickerChip'

interface Props {
  entry: EntryWithStickers
  onDelete: () => void
  onStickerOpen: () => void
  onUpdate: (text: string) => void
  timezone: string
  isOptimistic?: boolean
}

export default function EntryCard({ entry, onDelete, onStickerOpen, onUpdate, timezone, isOptimistic }: Props) {
  const [showActions, setShowActions] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editText, setEditText] = useState('')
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
              <p className="text-ink-brown text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                {entry.plain_text}
              </p>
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
        </div>

        {/* Action buttons (hidden while editing) */}
        {!isOptimistic && !isEditing && (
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
