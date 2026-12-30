'use client'

import { useRef, useEffect, useState } from 'react'
import { Send, Maximize2, Clock, ImagePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { todayInTimezone, localNoonISO, localTimeISO } from '@/lib/utils/timezone'
import { resizeImage, type ResizedImage } from '@/lib/utils/image'

export interface PhotoDraft extends ResizedImage {
  previewUrl: string
}

const MAX_PHOTOS = 4

interface Props {
  selectedDateStr: string
  timezone: string
  userId: string
  onCreate: (text: string, recordedAt: string, timezone: string, photos: PhotoDraft[]) => void
  onExpand: (text: string) => void
  isPending: boolean
  hidden?: boolean
}

export default function QuickEntryComposer({ selectedDateStr, timezone, userId, onCreate, onExpand, isPending, hidden }: Props) {
  const todayStr = todayInTimezone(timezone)
  const isToday = selectedDateStr === todayStr
  const isFuture = selectedDateStr > todayStr
  const targetDateLabel = new Date(selectedDateStr + 'T00:00:00')
    .toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })
  const [text, setText] = useState('')
  const [time, setTime] = useState('12:00') // used only for past-date entries
  const [photos, setPhotos] = useState<PhotoDraft[]>([])
  const [photoError, setPhotoError] = useState('')
  const taRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  // 날짜별 작성 draft — 텍스트는 localStorage(날짜 키), 사진은 메모리 맵. 날짜/화면 이동 시 섞이거나 유실되지 않게.
  const draftKeyFor = (d: string) => `chagok-draft-${userId}-${d}`
  const prevDateRef = useRef(selectedDateStr)
  const photoMap = useRef<Map<string, PhotoDraft[]>>(new Map())
  const textRef = useRef(text); textRef.current = text
  const photosRef = useRef(photos); photosRef.current = photos

  // 고정 입력영역의 실제 높이를 CSS 변수로 노출 → 타임라인 하단 패딩이 이를 반영해
  // (과거 날짜 시간선택 행·사진 미리보기로 높이가 커져도) 콘텐츠가 가려지지 않게 함
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const setVar = () =>
      document.documentElement.style.setProperty('--composer-height', `${el.offsetHeight}px`)
    setVar()
    const ro = new ResizeObserver(setVar)
    ro.observe(el)
    return () => {
      ro.disconnect()
      document.documentElement.style.removeProperty('--composer-height')
    }
  }, [])

  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setPhotoError('')
    const room = MAX_PHOTOS - photos.length
    const picked = Array.from(files).slice(0, room)
    for (const file of picked) {
      try {
        const r = await resizeImage(file)
        setPhotos(prev => [...prev, { ...r, previewUrl: URL.createObjectURL(r.blob) }])
      } catch (e) {
        setPhotoError(e instanceof Error ? e.message : '사진 처리 실패')
      }
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const removePhoto = (idx: number) => {
    setPhotos(prev => {
      URL.revokeObjectURL(prev[idx].previewUrl)
      return prev.filter((_, i) => i !== idx)
    })
  }

  // 최초: 현재 날짜 draft 복원
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKeyFor(selectedDateStr))
      if (saved) setText(saved)
    } catch { /* ignore */ }
    // 최초 1회만 — selectedDateStr 변경은 아래 전환 effect가 처리
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 날짜 전환: 이전 날짜 작성내용 보관(텍스트+사진) → 새 날짜 draft 로드(섞임/유실 방지)
  useEffect(() => {
    const prev = prevDateRef.current
    if (prev === selectedDateStr) return
    try {
      if (textRef.current) localStorage.setItem(draftKeyFor(prev), textRef.current)
      else localStorage.removeItem(draftKeyFor(prev))
    } catch { /* ignore */ }
    photoMap.current.set(prev, photosRef.current)

    let newText = ''
    try { newText = localStorage.getItem(draftKeyFor(selectedDateStr)) ?? '' } catch { /* ignore */ }
    setText(newText)
    setPhotos(photoMap.current.get(selectedDateStr) ?? [])
    prevDateRef.current = selectedDateStr
  }, [selectedDateStr])

  // 현재 날짜 텍스트 draft 저장
  useEffect(() => {
    try {
      if (text) localStorage.setItem(draftKeyFor(selectedDateStr), text)
      else localStorage.removeItem(draftKeyFor(selectedDateStr))
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  useEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 128)}px`
  }, [text])

  const submit = () => {
    const trimmed = text.trim()
    // 사진만 있고 텍스트 없을 때도 허용 (텍스트 없으면 공백 1칸을 본문으로)
    if ((!trimmed && photos.length === 0) || isPending) return

    // 오늘이면 현재 시각, 과거 날짜면 사용자가 지정한 시간(기본 정오, 설정 타임존 기준)
    const recordedAt = isToday
      ? new Date().toISOString()
      : (time ? localTimeISO(selectedDateStr, time, timezone) : localNoonISO(selectedDateStr, timezone))

    onCreate(trimmed || ' ', recordedAt, timezone, photos)
    setText('')
    setPhotos([])
    photoMap.current.delete(selectedDateStr)
    try { localStorage.removeItem(draftKeyFor(selectedDateStr)) } catch { /* ignore */ }
  }

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return // IME 조합 중 Enter 무시
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div
      ref={rootRef}
      className={cn(
        'fixed inset-x-0 z-30 bg-paper-cream/95 backdrop-blur-sm border-t border-paper-edge/50',
        hidden && 'hidden',
      )}
      style={{ bottom: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="max-w-lg mx-auto w-full px-4 py-2">
        {/* 과거/미래 날짜: 대상 날짜·시간을 명확히 표시 + 기록 시간 지정 */}
        {!isToday && (
          <div className="flex items-center gap-1.5 mb-1.5 px-1 flex-wrap">
            <span className={cn(
              'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
              isFuture ? 'bg-soft-blue/50 text-ink-brown' : 'bg-paper-edge text-muted-brown',
            )}>
              {isFuture ? '예정' : '지난 기록'}
            </span>
            <span className="text-[11px] text-ink-brown font-medium">{targetDateLabel}</span>
            <Clock size={12} className="text-muted-brown/70 ml-0.5" strokeWidth={1.5} />
            <input
              type="time"
              value={time}
              onChange={e => setTime(e.target.value)}
              aria-label="기록 시간"
              className="text-[11px] text-ink-brown bg-soft-white border border-paper-edge rounded-lg px-2 py-0.5 outline-none focus:border-warm-taupe"
            />
            <span className="text-[11px] text-muted-brown">에 기록</span>
          </div>
        )}

        {/* 사진 미리보기 */}
        {photos.length > 0 && (
          <div className="flex gap-2 mb-2 px-1 overflow-x-auto">
            {photos.map((p, i) => (
              <div key={i} className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.previewUrl} alt="" className="w-16 h-16 rounded-xl object-cover border border-paper-edge" />
                <button
                  onClick={() => removePhoto(i)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-ink-brown/80 text-soft-white flex items-center justify-center"
                  aria-label="사진 제거"
                >
                  <X size={11} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>
        )}
        {photoError && <p className="text-[11px] text-red-400 mb-1.5 px-1">{photoError}</p>}

        <div className={cn(
          'flex items-center gap-1.5 bg-soft-white rounded-2xl pl-2 pr-2 py-2',
          'border transition-all',
          text || photos.length ? 'border-paper-dark shadow-sm' : 'border-paper-edge'
        )}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={e => addPhotos(e.target.files)}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={photos.length >= MAX_PHOTOS}
            className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-muted-brown/80 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors disabled:opacity-30"
            aria-label="사진 첨부"
            title="사진 첨부"
          >
            <ImagePlus size={17} strokeWidth={1.6} />
          </button>
          <button
            onClick={() => onExpand(text)}
            className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-muted-brown/80 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors"
            aria-label="확장 에디터"
            title="긴 글 작성"
          >
            <Maximize2 size={17} strokeWidth={1.6} />
          </button>
          <textarea
            ref={taRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={handleKey}
            placeholder="지금 이 순간을 기록해보세요…"
            className="flex-1 resize-none bg-transparent outline-none text-ink-brown text-[length:var(--entry-font-size)] leading-relaxed placeholder:text-muted-brown/65 min-h-[22px]"
            rows={1}
            disabled={isPending}
          />
          <button
            onClick={submit}
            disabled={(!text.trim() && photos.length === 0) || isPending}
            className={cn(
              'shrink-0 w-10 h-10 flex items-center justify-center rounded-xl transition-all',
              text.trim() || photos.length
                ? 'bg-warm-taupe text-soft-white hover:bg-ink-brown active:scale-95'
                : 'text-muted-brown/45 cursor-default'
            )}
            aria-label="기록"
          >
            <Send size={17} strokeWidth={2} />
          </button>
        </div>
        <p className="text-[11px] text-muted-brown/70 text-center mt-1">
          Enter로 기록 · Shift+Enter로 줄바꿈
        </p>
      </div>
    </div>
  )
}
