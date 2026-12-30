'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import WeekCalendar from './WeekCalendar'
import TodayClient from './TodayClient'
import { createClient } from '@/lib/supabase/client'
import { getDayRange, todayInTimezone } from '@/lib/utils/timezone'
import { withAttachments } from '@/lib/supabase/withAttachments'
import {
  mapEntryWithStickers,
  type EntryWithStickers,
  type EntryWithStickersRaw,
  type Sticker,
} from '@/types'

interface Props {
  initialEntries: EntryWithStickers[]
  allStickers: Sticker[]
  initialDateStr: string
  timezone: string
  userId: string
  ascending: boolean
  initialFocusId?: string
}

export default function TodayView({
  initialEntries,
  allStickers: initialStickers,
  initialDateStr,
  timezone,
  userId,
  ascending,
  initialFocusId,
}: Props) {
  const [dateStr, setDateStr] = useState(initialDateStr)
  const [entries, setEntries] = useState(initialEntries)
  const [stickers, setStickers] = useState(initialStickers)
  const [loading, setLoading] = useState(false)
  const [focusId, setFocusId] = useState<string | undefined>(initialFocusId)
  const reqId = useRef(0)

  // 검색/간직함에서 넘어온 focus: 한 번만 적용 → URL에서 제거하고 잠시 뒤 강조 해제
  useEffect(() => {
    if (!initialFocusId) return
    setFocusId(initialFocusId)
    const url = initialDateStr === todayInTimezone(timezone) ? '/today' : `/today?date=${initialDateStr}`
    window.history.replaceState(null, '', url)
    const t = setTimeout(() => setFocusId(undefined), 2600)
    return () => clearTimeout(t)
  }, [initialFocusId, initialDateStr, timezone])

  // 서버 재검증(mutation 후 router.refresh)으로 새 props가 오면 동기화 — 서버가 진실.
  // 순수 클라 날짜 전환은 router.refresh를 부르지 않으므로 props 불변 → 이 effect 미발동.
  useEffect(() => {
    setEntries(initialEntries)
    setDateStr(initialDateStr)
  }, [initialEntries, initialDateStr])
  useEffect(() => { setStickers(initialStickers) }, [initialStickers])

  // silent=true: 낙관적 UI가 이미 반영된 mutation 후 백그라운드 재조회(디밍 없음)
  const fetchFor = useCallback(async (ds: string, silent = false) => {
    const my = ++reqId.current
    if (!silent) setLoading(true)
    const supabase = createClient()
    const { start, end } = getDayRange(ds, timezone)
    const { data: raw } = await supabase
      .from('entries')
      .select('*, entry_stickers(sticker_id, sticker:stickers(*))')
      .gte('recorded_at', start)
      .lte('recorded_at', end)
      .order('recorded_at', { ascending })
    if (my !== reqId.current) return // 더 최신 요청 있으면 폐기(빠른 연속 탭 경합 방지)
    const base = (raw ?? []).map(r => mapEntryWithStickers(r as EntryWithStickersRaw))
    const withAtt = await withAttachments(supabase, base)
    if (my !== reqId.current) return
    setEntries(withAtt)
    setLoading(false)
  }, [timezone, ascending])

  // 현재 날짜 entries만 가볍게 재조회 (TodayClient mutation 후 호출)
  const refetchCurrent = useCallback(() => { void fetchFor(dateStr, true) }, [fetchFor, dateStr])

  // 스티커 목록 재조회 (새 스티커 생성 즉시 반영)
  const refetchStickers = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase.from('stickers').select('*').order('sort_order', { ascending: true })
    if (data) setStickers(data as Sticker[])
  }, [])

  const handleSelectDate = useCallback((ds: string) => {
    if (ds === dateStr) return
    setDateStr(ds) // 헤더 즉시 반영
    // URL만 동기화(서버 왕복 X). 새로고침/딥링크/네비 '오늘' 유지 대비.
    const url = ds === todayInTimezone(timezone) ? '/today' : `/today?date=${ds}`
    window.history.replaceState(null, '', url)
    void fetchFor(ds)
  }, [dateStr, fetchFor, timezone])

  return (
    <>
      <WeekCalendar
        selectedDateStr={dateStr}
        timezone={timezone}
        onSelectDate={handleSelectDate}
        loading={loading}
      />
      <div
        className="max-w-lg mx-auto w-full px-4 pt-3 transition-opacity"
        style={{ paddingBottom: 'calc(var(--composer-height, 96px) + 12px)' }}
      >
        <div className={loading ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
          <TodayClient
            entries={entries}
            allStickers={stickers}
            selectedDateStr={dateStr}
            timezone={timezone}
            userId={userId}
            focusId={focusId}
            onRefetch={refetchCurrent}
            onStickersChange={refetchStickers}
          />
        </div>
      </div>
    </>
  )
}
