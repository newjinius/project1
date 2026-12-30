'use client'

import { useState, useRef, useEffect } from 'react'
import type { EntryWithStickers } from '@/types'
import { formatTimeInTimezone, dateStrInTimezone, localTimeISO } from '@/lib/utils/timezone'
import { Trash2, Sticker, Pencil, Check, X, Clock, Copy, MoreVertical, ImagePlus, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { resizeImage } from '@/lib/utils/image'
import StickerChip from '@/components/sticker/StickerChip'
import RichText from '@/components/ui/RichText'
import AttachmentGallery from '@/components/ui/AttachmentGallery'
import type { PhotoDraft } from './QuickEntryComposer'

// 수정 모드 사진 항목: 기존(유지) 또는 신규(업로드 대기)
export type EditPhoto =
  | { kind: 'existing'; id: string; url: string }
  | { kind: 'new'; draft: PhotoDraft }

const MAX_EDIT_PHOTOS = 4

interface Props {
  entry: EntryWithStickers
  onDelete: () => void
  onStickerOpen: () => void
  onUpdate: (text: string) => void
  onUpdatePhotos?: (entryId: string, items: EditPhoto[]) => void
  onChangeTime: (recordedAtISO: string) => void
  onCopied: () => void
  onEditingChange?: (id: string, editing: boolean) => void
  timezone: string
  isOptimistic?: boolean
  isLast?: boolean
  focused?: boolean
}

export default function EntryCard({ entry, onDelete, onStickerOpen, onUpdate, onUpdatePhotos, onChangeTime, onCopied, onEditingChange, timezone, isOptimistic, isLast, focused }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isTimeEditing, setIsTimeEditing] = useState(false)
  const [editText, setEditText] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editPhotos, setEditPhotos] = useState<EditPhoto[]>([])
  const [photoErr, setPhotoErr] = useState('')
  const [highlight, setHighlight] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const addFileRef = useRef<HTMLInputElement>(null)
  const replaceFileRef = useRef<HTMLInputElement>(null)
  const replaceIdx = useRef<number | null>(null)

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
    setEditPhotos((entry.attachments ?? []).map(a => ({ kind: 'existing' as const, id: a.id, url: a.url })))
    setPhotoErr('')
    setIsEditing(true)
    setMenuOpen(false)
  }

  const cancelEdit = () => {
    // 취소 시 신규로 만든 미리보기 URL 정리(기존 텍스트·사진은 entry에서 복원)
    editPhotos.forEach(p => { if (p.kind === 'new') URL.revokeObjectURL(p.draft.previewUrl) })
    setEditPhotos([])
    setIsEditing(false)
  }

  const addEditFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setPhotoErr('')
    const room = MAX_EDIT_PHOTOS - editPhotos.length
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const r = await resizeImage(file)
        setEditPhotos(prev => [...prev, { kind: 'new', draft: { ...r, previewUrl: URL.createObjectURL(r.blob) } }])
      } catch (e) {
        setPhotoErr(e instanceof Error ? e.message : '사진 처리 실패')
      }
    }
    if (addFileRef.current) addFileRef.current.value = ''
  }

  const replaceEditFile = async (files: FileList | null) => {
    const idx = replaceIdx.current
    if (!files || files.length === 0 || idx == null) return
    setPhotoErr('')
    try {
      const r = await resizeImage(files[0])
      setEditPhotos(prev => prev.map((p, i) => {
        if (i !== idx) return p
        if (p.kind === 'new') URL.revokeObjectURL(p.draft.previewUrl)
        return { kind: 'new', draft: { ...r, previewUrl: URL.createObjectURL(r.blob) } }
      }))
    } catch (e) {
      setPhotoErr(e instanceof Error ? e.message : '사진 처리 실패')
    }
    replaceIdx.current = null
    if (replaceFileRef.current) replaceFileRef.current.value = ''
  }

  const deleteEditPhoto = (idx: number) => {
    setEditPhotos(prev => {
      const p = prev[idx]
      if (p?.kind === 'new') URL.revokeObjectURL(p.draft.previewUrl)
      return prev.filter((_, i) => i !== idx)
    })
  }

  const saveEdit = () => {
    const trimmed = editText.trim()
    // 텍스트·사진 모두 비면 빈 기록이 되므로 저장 금지
    if (!trimmed && editPhotos.length === 0) return

    if (trimmed && trimmed !== entry.plain_text) onUpdate(trimmed)

    // 사진 변경 감지(추가/삭제/교체/순서) — 바뀐 경우에만 사진 저장 호출(텍스트만 수정 시 사진 유지)
    const origIds = (entry.attachments ?? []).map(a => a.id)
    const curExistingIds = editPhotos.filter(p => p.kind === 'existing').map(p => (p as { id: string }).id)
    const hasNew = editPhotos.some(p => p.kind === 'new')
    const photosChanged = hasNew
      || curExistingIds.length !== origIds.length
      || curExistingIds.some((id, i) => id !== origIds[i])
    if (photosChanged) onUpdatePhotos?.(entry.id, editPhotos)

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
              placeholder="내용을 입력하세요"
              className="w-full bg-transparent text-ink-brown text-[length:var(--entry-font-size)] leading-relaxed outline-none resize-none placeholder:text-muted-brown/40"
            />

            {/* 사진 편집: 썸네일(교체/삭제) + 추가 — 저장 시 최종 반영 */}
            <div className="flex flex-wrap gap-2 mt-2.5">
              {editPhotos.map((p, idx) => (
                <div key={idx} className="relative w-16 h-16 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.kind === 'existing' ? p.url : p.draft.previewUrl}
                    alt=""
                    className="w-16 h-16 rounded-lg object-cover border border-paper-edge"
                  />
                  <button
                    type="button"
                    onClick={() => { replaceIdx.current = idx; replaceFileRef.current?.click() }}
                    aria-label="사진 교체"
                    className="absolute inset-0 flex items-center justify-center rounded-lg hover:bg-ink-brown/35 text-transparent hover:text-soft-white transition-colors"
                  >
                    <RefreshCw size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEditPhoto(idx)}
                    aria-label="사진 삭제"
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-ink-brown/80 text-soft-white flex items-center justify-center"
                  >
                    <X size={11} strokeWidth={2} />
                  </button>
                </div>
              ))}
              {editPhotos.length < MAX_EDIT_PHOTOS && (
                <button
                  type="button"
                  onClick={() => addFileRef.current?.click()}
                  aria-label="사진 추가"
                  className="w-16 h-16 shrink-0 flex items-center justify-center rounded-lg border border-dashed border-paper-dark text-muted-brown hover:border-warm-taupe hover:text-warm-taupe transition-colors"
                >
                  <ImagePlus size={18} strokeWidth={1.6} />
                </button>
              )}
            </div>
            {photoErr && <p className="text-[11px] text-red-400 mt-1">{photoErr}</p>}
            <input ref={addFileRef} type="file" accept="image/*" multiple className="hidden" onChange={e => addEditFiles(e.target.files)} />
            <input ref={replaceFileRef} type="file" accept="image/*" className="hidden" onChange={e => replaceEditFile(e.target.files)} />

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
                disabled={!editText.trim() && editPhotos.length === 0}
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl transition-colors',
                  (editText.trim() || editPhotos.length > 0)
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

        {/* 첨부 사진 — 원본비 유지 미리보기 + 클릭 시 확대 뷰어 */}
        {entry.attachments && entry.attachments.length > 0 && (
          <AttachmentGallery attachments={entry.attachments} />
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
