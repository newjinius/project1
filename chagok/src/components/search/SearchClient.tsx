'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useTransition, useState, useEffect, useRef } from 'react'
import { Search, X, Sparkles, ArrowDownNarrowWide, ArrowUpNarrowWide, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { EntryWithStickers, Sticker } from '@/types'
import StickerImage from '@/components/sticker/StickerImage'
import SearchResultItem from './SearchResultItem'

interface Props {
  initialQuery: string
  entries: EntryWithStickers[]
  allStickers: Sticker[]
  activeStickerId: string
  jarOnly: boolean
  sort: 'asc' | 'desc'
  from: string
  to: string
  timezone: string
}

function buildUrl(opts: { q: string; st: string; jar: boolean; sort: 'asc' | 'desc'; from: string; to: string }): string {
  const p = new URLSearchParams()
  if (opts.q.trim()) p.set('q', opts.q.trim())
  if (opts.st) p.set('st', opts.st)
  if (opts.jar) p.set('jar', '1')
  if (opts.sort === 'asc') p.set('sort', 'asc')
  if (opts.from) p.set('from', opts.from)
  if (opts.to) p.set('to', opts.to)
  const qs = p.toString()
  return qs ? `/search?${qs}` : '/search'
}

export default function SearchClient({
  initialQuery, entries, allStickers, activeStickerId, jarOnly, sort, from, to, timezone,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [value, setValue] = useState(initialQuery)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [])

  const go = useCallback((url: string) => {
    startTransition(() => router.replace(url))
  }, [router])

  const current = { q: value, st: activeStickerId, jar: jarOnly, sort, from, to }

  const handleChange = (v: string) => {
    setValue(v)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => go(buildUrl({ ...current, q: v })), 350)
  }

  const toggleSticker = (id: string) =>
    go(buildUrl({ ...current, st: activeStickerId === id ? '' : id, jar: false }))
  const toggleJar = () => go(buildUrl({ ...current, jar: !jarOnly, st: '' }))
  const toggleSort = () => go(buildUrl({ ...current, sort: sort === 'desc' ? 'asc' : 'desc' }))
  const setFrom = (v: string) => go(buildUrl({ ...current, from: v }))
  const setTo = (v: string) => go(buildUrl({ ...current, to: v }))
  const clearDates = () => go(buildUrl({ ...current, from: '', to: '' }))
  const clearAll = () => { setValue(''); go('/search') }

  const activeStickerName = allStickers.find(s => s.id === activeStickerId)?.name
  const hasCriteria = value.trim() || activeStickerId || jarOnly || from || to
  // 정렬을 제외한 '필터'가 하나라도 걸려 있으면 초기화 노출
  const hasFilters = !!(value.trim() || activeStickerId || jarOnly || from || to)
  // 검색 진행 상태: 디바운스 대기(입력값≠서버 반영 질의) 또는 요청 전송 중
  const loading = isPending || value.trim() !== initialQuery

  return (
    <div className="flex flex-col gap-3">
      {/* Search box */}
      <div className={cn(
        'flex items-center gap-2 px-4 py-3 bg-soft-white rounded-2xl border border-paper-edge transition-opacity',
        isPending ? 'opacity-60' : '',
      )}>
        <Search size={16} className="text-muted-brown shrink-0" strokeWidth={1.5} />
        <input
          type="text"
          value={value}
          onChange={e => handleChange(e.target.value)}
          placeholder="기록 검색"
          autoFocus
          className="flex-1 bg-transparent text-ink-brown text-sm outline-none placeholder:text-muted-brown/45"
        />
        {value && (
          <button onClick={() => handleChange('')} className="p-0.5 rounded-full hover:bg-paper-edge transition-colors" aria-label="검색어 지우기">
            <X size={14} className="text-muted-brown" />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2">
        {/* 간직한 기록만 + 초기화 + 정렬 */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={toggleJar}
            aria-pressed={jarOnly}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors',
              jarOnly ? 'bg-warm-taupe text-soft-white border-warm-taupe' : 'text-muted-brown border-paper-edge hover:border-paper-dark',
            )}
          >
            <Sparkles size={13} strokeWidth={1.5} />
            간직한 기록만
          </button>
          <div className="flex items-center gap-1.5">
            {hasFilters && (
              <button
                onClick={clearAll}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs text-muted-brown hover:text-ink-brown hover:bg-paper-edge/60 transition-colors"
              >
                <RotateCcw size={12} strokeWidth={1.75} />
                초기화
              </button>
            )}
            <button
              onClick={toggleSort}
              aria-label={sort === 'desc' ? '최신순 정렬 (눌러서 오래된순)' : '오래된순 정렬 (눌러서 최신순)'}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-muted-brown border border-paper-edge hover:border-paper-dark transition-colors"
            >
              {sort === 'desc' ? <ArrowUpNarrowWide size={13} strokeWidth={1.5} /> : <ArrowDownNarrowWide size={13} strokeWidth={1.5} />}
              {sort === 'desc' ? '최신순' : '오래된순'}
            </button>
          </div>
        </div>

        {/* 날짜 범위 — 한국어 라벨 + a11y */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-muted-brown shrink-0 pr-0.5">기간</span>
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={e => setFrom(e.target.value)}
            aria-label="시작 날짜"
            lang="ko"
            className="flex-1 min-w-0 bg-soft-white border border-paper-edge rounded-xl px-2.5 py-1.5 text-ink-brown outline-none focus:border-warm-taupe transition-colors"
          />
          <span className="text-muted-brown/50">~</span>
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={e => setTo(e.target.value)}
            aria-label="종료 날짜"
            lang="ko"
            className="flex-1 min-w-0 bg-soft-white border border-paper-edge rounded-xl px-2.5 py-1.5 text-ink-brown outline-none focus:border-warm-taupe transition-colors"
          />
          {(from || to) && (
            <button onClick={clearDates} className="p-1.5 rounded-lg text-muted-brown hover:bg-paper-edge transition-colors shrink-0" aria-label="날짜 초기화">
              <X size={14} />
            </button>
          )}
        </div>

        {/* 스티커 필터 */}
        {allStickers.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            {allStickers.map(s => {
              const active = activeStickerId === s.id
              return (
                <button
                  key={s.id}
                  onClick={() => toggleSticker(s.id)}
                  className={cn(
                    'flex items-center gap-1 pl-1 pr-2.5 py-1 rounded-full border text-xs font-medium shrink-0 transition-all',
                    active ? 'border-ink-brown/40 ring-1 ring-ink-brown/20' : 'border-paper-edge hover:border-paper-dark',
                  )}
                  style={active ? { backgroundColor: s.color + '99' } : {}}
                >
                  <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: s.color }}>
                    <StickerImage iconKey={s.icon_key} size={12} />
                  </span>
                  <span className="text-ink-brown">{s.name}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* 적용된 필터 요약 — 현재 어떤 조건으로 보고 있는지 명확히 */}
      {hasFilters && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-brown">
          <span className="text-muted-brown/70">적용됨</span>
          {value.trim() && <span className="px-2 py-0.5 rounded-full bg-paper-edge/60 text-ink-brown">“{value.trim()}”</span>}
          {jarOnly && <span className="px-2 py-0.5 rounded-full bg-paper-edge/60 text-ink-brown">간직한 기록만</span>}
          {activeStickerName && <span className="px-2 py-0.5 rounded-full bg-paper-edge/60 text-ink-brown">{activeStickerName}</span>}
          {(from || to) && <span className="px-2 py-0.5 rounded-full bg-paper-edge/60 text-ink-brown">{from || '처음'} ~ {to || '오늘'}</span>}
        </div>
      )}

      {/* Results — 상태 구분: 조건없음 / 결과있음 / 검색중 / 결과없음 */}
      {!hasCriteria ? (
        <p className="text-center text-muted-brown/55 text-sm pt-12">키워드나 스티커로 찾아보세요</p>
      ) : entries.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-brown/70 px-1">{entries.length}개 기록</p>
          {entries.map(entry => (
            <SearchResultItem key={entry.id} entry={entry} query={value.trim()} timezone={timezone} />
          ))}
        </div>
      ) : loading ? (
        // 검색 완료 전(디바운스·요청중) — 결과 없음 메시지 대신 진행 표시
        <p className="text-center text-muted-brown/45 text-sm pt-12">검색 중…</p>
      ) : (
        <p className="text-center text-muted-brown/55 text-sm pt-12">조건에 맞는 기록이 없어요</p>
      )}
    </div>
  )
}
