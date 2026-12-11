'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateSettings } from '@/app/(main)/settings/actions'
import { SUPPORTED_TIMEZONES } from '@/lib/utils/timezone'
import { cn } from '@/lib/utils/cn'
import { ArrowDownNarrowWide, ArrowUpNarrowWide, Check, ChevronDown } from 'lucide-react'

interface Props {
  timezone: string
  sortOrder: 'asc' | 'desc'
}

export default function PreferencesManager({ timezone, sortOrder }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [tz, setTz] = useState(timezone)
  const [sort, setSort] = useState<'asc' | 'desc'>(sortOrder)

  const save = (patch: { timezone?: string; timeline_sort_order?: 'asc' | 'desc' }) => {
    startTransition(async () => {
      const r = await updateSettings(patch)
      if ('error' in r) console.error('updateSettings:', r.error)
      router.refresh()
    })
  }

  const handleSort = (next: 'asc' | 'desc') => {
    if (next === sort) return
    setSort(next)
    save({ timeline_sort_order: next })
  }

  const handleTz = (next: string) => {
    setTz(next)
    save({ timezone: next })
  }

  return (
    <div className="bg-soft-white rounded-2xl border border-paper-edge overflow-hidden">
      {/* 타임라인 정렬 */}
      <div className="px-4 py-3.5">
        <p className="text-sm text-ink-brown font-medium mb-0.5">타임라인 정렬</p>
        <p className="text-[11px] text-muted-brown/70 mb-3">오늘 기록을 보여주는 순서</p>
        <div className="flex gap-2">
          <button
            onClick={() => handleSort('asc')}
            disabled={isPending}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium border transition-all active:scale-[0.98]',
              sort === 'asc'
                ? 'bg-warm-taupe text-soft-white border-warm-taupe'
                : 'bg-transparent text-muted-brown border-paper-edge hover:border-paper-dark',
            )}
          >
            <ArrowDownNarrowWide size={14} strokeWidth={1.5} />
            오래된 순
          </button>
          <button
            onClick={() => handleSort('desc')}
            disabled={isPending}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium border transition-all active:scale-[0.98]',
              sort === 'desc'
                ? 'bg-warm-taupe text-soft-white border-warm-taupe'
                : 'bg-transparent text-muted-brown border-paper-edge hover:border-paper-dark',
            )}
          >
            <ArrowUpNarrowWide size={14} strokeWidth={1.5} />
            최신 순
          </button>
        </div>
      </div>

      {/* 타임존 */}
      <div className="px-4 py-3.5 border-t border-paper-edge/60">
        <p className="text-sm text-ink-brown font-medium mb-0.5">타임존</p>
        <p className="text-[11px] text-muted-brown/70 mb-3">기록 날짜 계산 기준</p>
        <div className="relative">
          <select
            value={tz}
            onChange={e => handleTz(e.target.value)}
            disabled={isPending}
            className="w-full appearance-none bg-paper-cream/60 border border-paper-edge rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-ink-brown outline-none focus:border-warm-taupe transition-colors cursor-pointer disabled:opacity-60"
          >
            {SUPPORTED_TIMEZONES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <ChevronDown
            size={16}
            strokeWidth={1.5}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-brown pointer-events-none"
          />
        </div>
      </div>

      {/* 저장 상태 */}
      {isPending && (
        <div className="px-4 py-2 border-t border-paper-edge/60 flex items-center gap-1.5 text-[11px] text-muted-brown">
          <Check size={12} strokeWidth={2} />
          저장 중…
        </div>
      )}
    </div>
  )
}
