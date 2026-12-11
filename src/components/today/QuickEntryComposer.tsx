'use client'

import { useRef, useEffect, useState } from 'react'
import { Send, Maximize2, Clock } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { todayInTimezone, localNoonISO, localTimeISO } from '@/lib/utils/timezone'

interface Props {
  selectedDateStr: string
  timezone: string
  userId: string
  onCreate: (text: string, recordedAt: string, timezone: string) => void
  onExpand: (text: string) => void
  isPending: boolean
}

export default function QuickEntryComposer({ selectedDateStr, timezone, userId, onCreate, onExpand, isPending }: Props) {
  const isToday = selectedDateStr === todayInTimezone(timezone)
  const [text, setText] = useState('')
  const [time, setTime] = useState('12:00') // used only for past-date entries
  const taRef = useRef<HTMLTextAreaElement>(null)
  const draftKey = `chagok-draft-${userId}`

  // Restore draft on mount (per account)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey)
      if (saved) setText(saved)
    } catch { /* ignore */ }
  }, [draftKey])

  // Persist draft (debounced-ish via effect)
  useEffect(() => {
    try {
      if (text) localStorage.setItem(draftKey, text)
      else localStorage.removeItem(draftKey)
    } catch { /* ignore */ }
  }, [text, draftKey])

  useEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 128)}px`
  }, [text])

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed || isPending) return

    // 오늘이면 현재 시각, 과거 날짜면 사용자가 지정한 시간(기본 정오, 설정 타임존 기준)
    const recordedAt = isToday
      ? new Date().toISOString()
      : (time ? localTimeISO(selectedDateStr, time, timezone) : localNoonISO(selectedDateStr, timezone))

    onCreate(trimmed, recordedAt, timezone)
    setText('')
    try { localStorage.removeItem(draftKey) } catch { /* ignore */ }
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
      className="fixed inset-x-0 z-30 bg-paper-cream/95 backdrop-blur-sm border-t border-paper-edge/50"
      style={{ bottom: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="max-w-lg mx-auto w-full px-4 py-2">
        {/* 과거 날짜: 기록 시간 지정 */}
        {!isToday && (
          <div className="flex items-center gap-1.5 mb-1.5 px-1">
            <Clock size={13} className="text-muted-brown/70" strokeWidth={1.5} />
            <span className="text-[11px] text-muted-brown">이 기록의 시간</span>
            <input
              type="time"
              value={time}
              onChange={e => setTime(e.target.value)}
              className="text-[11px] text-ink-brown bg-soft-white border border-paper-edge rounded-lg px-2 py-0.5 outline-none focus:border-warm-taupe"
            />
          </div>
        )}
        <div className={cn(
          'flex items-end gap-1.5 bg-soft-white rounded-2xl pl-2 pr-2 py-2',
          'border transition-all',
          text ? 'border-paper-dark shadow-sm' : 'border-paper-edge'
        )}>
          <button
            onClick={() => onExpand(text)}
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-xl text-muted-brown/50 hover:text-warm-taupe hover:bg-paper-cream/80 transition-colors"
            aria-label="확장 에디터"
            title="긴 글 작성"
          >
            <Maximize2 size={15} strokeWidth={1.5} />
          </button>
          <textarea
            ref={taRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={handleKey}
            placeholder="지금 이 순간을 기록해보세요…"
            className="flex-1 resize-none bg-transparent outline-none text-ink-brown text-[15px] leading-relaxed placeholder:text-muted-brown/50 min-h-[22px]"
            rows={1}
            disabled={isPending}
          />
          <button
            onClick={submit}
            disabled={!text.trim() || isPending}
            className={cn(
              'shrink-0 w-8 h-8 flex items-center justify-center rounded-xl transition-all',
              text.trim()
                ? 'bg-warm-taupe text-soft-white hover:bg-ink-brown active:scale-95'
                : 'text-muted-brown/30 cursor-default'
            )}
            aria-label="기록"
          >
            <Send size={15} strokeWidth={2} />
          </button>
        </div>
        <p className="text-[10px] text-muted-brown/40 text-center mt-1">
          Enter로 기록 · Shift+Enter로 줄바꿈
        </p>
      </div>
    </div>
  )
}
