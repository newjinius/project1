'use client'

import { useState, useRef, useEffect } from 'react'
import type { EntryWithStickers } from '@/types'
import { formatTimeInTimezone, dateStrInTimezone, localTimeISO } from '@/lib/utils/timezone'
import { Trash2, Sticker, Pencil, Check, X, Clock, Copy, MoreVertical } from 'lucide-react'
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
  onEditingChange?: (id: string, editing: boolean) => void
  timezone: string
  isOptimistic?: boolean
  isLast?: boolean
  focused?: boolean
}

export default function EntryCard({ entry, onDelete, onStickerOpen, onUpdate, onChangeTime, onCopied, onEditingChange, timezone, isOptimistic, isLast, focused }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isTimeEditing, setIsTimeEditing] = useState(false)
  const [editText, setEditText] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [highlight, setHighlight] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // 검색/간직함에서 넘어와 이 기록이 대상이면: 스크롤 이동 + 일시 강조
  useEffect(() => {
    if (!focused) return
    const el = rootRef.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlight(true)
    const t = setTimeout(() => setHighlight(false), 2200)
    return () => clearTimeout(t)
  }, [focused])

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

  // Auto-resize while typing (스크롤 위치 보존: height='auto' 축소로 화면이 textarea 상단으로 튀는 문제 방지)
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current
      const scroller = document.scrollingElement || document.documentElement
      const prevTop = scroller.scrollTop
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
      scroller.scrollTop = prevTop
    }
  }, [editText, isEditing])

  // 수정 모드 진입/종료를 상위에 통보 → 수정 중 하단 고정 입력영역 숨김(커서 가림 방지)
  useEffect(() => {
    onEditingChange?.(entry.id, isEditing)
  }, [isEditing, onEditingChange, entry.id])

  // 언마운트 시 수정 상태 해제 통보
  useEffect(() => () => { onEditingChange?.(entry.id, false) }, [onEditingChange, entry.id])

  const startEdit = () => {
    setEditText(entry.plain_text)
    setIsEditing(true)
    setMenuOpen(false)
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
    setMenuOpen(false)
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
    setMenuOpen(false)
  }

  // 메뉴 열렸을 때 Esc로 닫기
  useEffect(() => {
    if (!menuOpen) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [menuOpen])

  const stickerColor = entry.stickers[0]?.color
  const showActions = !isOptimistic && !isEditing && !isTimeEditing
  return (
    <div
      ref={rootRef}
      id={`entry-${entry.id}`}
      className={cn('group flex gap-2.5 transition-opacity duration-200 scroll-mt-28', isOptimistic && 'opacity-50')}
    >
      {/* 타임라인 레일: 시간 + 점 + 세로 연결선 (하루 흐름 시각화) */}
      <div className="relative flex flex-col items-center w-10 shrink-0">
        <time className="text-[12px] text-muted-brown font-mono leading-none pt-2.5" dateTime={entry.recorded_at}>
          {formatTimeInTimezone(entry.recorded_at, timezone)}
        </time>
        <span
          className="relative z-10 w-2.5 h-2.5 rounded-full mt-1.5 ring-2 ring-paper-cream shrink-0"
          style={{ backgroundColor: stickerColor ?? 'var(--color-paper-dark)' }}
        />
        {!isLast && <span className="absolute top-9 bottom-[-10px] w-px bg-paper-edge" />}
      </div>

      {/* 메모 카드 — 배경은 아이보리 통일, 컬러 구분은 타임라인 점 + 스티커 칩에 위임.
          본문은 카드 전체 가로폭 사용(액션은 하단 행으로 이동). */}
      <div className={cn(
        'flex-1 min-w-0 bg-soft-white rounded-2xl px-4 py-3 border transition-all duration-500',
        highlight ? 'border-warm-taupe ring-2 ring-warm-taupe/40 bg-warm-taupe/5' : 'border-paper-edge/60',
      )}>
        {/* Content — 전체 폭 */}
        {isEditing ? (
          <>
            <textarea
              ref={textareaRef}
              value={editText}
              onChange={e => setEditText(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              className="w-full bg-transparent text-ink-brown text-[length:var(--entry-font-size)] leading-relaxed outline-none resize-none placeholder:text-muted-brown/40"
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
              className="text-ink-brown text-[length:var(--entry-font-size)] leading-relaxed"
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

        {/* 하단 액션 행: 스티커 칩(좌) + 스티커·더보기 버튼(우). 본문 가로폭을 침범하지 않음.
            칩/버튼을 한 행에 두어 스티커 있는 기록은 높이 추가가 거의 없고,
            짧은 기록도 컴팩트한 한 행만 추가. */}
        {showActions && (
          <div className="flex items-center gap-1.5 mt-1.5 -mb-1">
            <div className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
              {entry.stickers.map(s => (
                <StickerChip key={s.id} sticker={s} />
              ))}
            </div>
            <div className="flex items-center shrink-0 -mr-2">
              {/* 스티커 바로가기 — 더보기에 숨기지 않고 카드에 상시 노출 */}
              <button
                onClick={e => { e.stopPropagation(); onStickerOpen() }}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-muted-brown hover:text-warm-taupe hover:bg-paper-cream/80 transition-all"
                style={entry.stickers.length > 0 ? { color: entry.stickers[0].color } : undefined}
                aria-label="스티커 달기"
                title="스티커"
              >
                <Sticker size={17} strokeWidth={1.75} />
              </button>
              <div className="relative">
                <button
                  onClick={e => { e.stopPropagation(); setMenuOpen(v => !v) }}
                  className={cn(
                    'w-9 h-9 flex items-center justify-center rounded-lg hover:text-warm-taupe hover:bg-paper-cream/80 transition-all',
                    menuOpen ? 'text-warm-taupe' : 'text-muted-brown',
                  )}
                  aria-label="더보기"
                >
                  <MoreVertical size={17} strokeWidth={1.75} />
                </button>

                {menuOpen && (
                  <>
                    {/* 바깥 클릭 닫기 */}
                    <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 bottom-10 z-40 w-28 bg-soft-white rounded-xl border border-paper-edge shadow-lg py-1 overflow-hidden">
                      {([
                        { icon: Pencil, label: '수정', on: startEdit },
                        { icon: Clock, label: '시간 변경', on: startTimeEdit },
                        { icon: Copy, label: '복사', on: handleCopy },
                      ] as const).map(({ icon: Icon, label, on }) => (
                        <button
                          key={label}
                          onClick={e => { e.stopPropagation(); setMenuOpen(false); on() }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-ink-brown hover:bg-paper-cream/80 transition-colors"
                        >
                          <Icon size={14} strokeWidth={1.5} className="text-muted-brown shrink-0" />
                          {label}
                        </button>
                      ))}
                      <button
                        onClick={e => { e.stopPropagation(); setMenuOpen(false); onDelete() }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-red-500 hover:bg-red-50 transition-colors border-t border-paper-edge/60"
                      >
                        <Trash2 size={14} strokeWidth={1.5} className="shrink-0" />
                        삭제
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
