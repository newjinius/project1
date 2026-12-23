'use client'

import { useCallback, useEffect, useState } from 'react'

// 타임라인 기록 본문 글자 크기 (유저별·디바이스별 설정 → localStorage)
export type EntryFontSize = 'sm' | 'md' | 'lg'
export const ENTRY_FONT_KEY = 'chagok-entry-font'
export const DEFAULT_ENTRY_FONT: EntryFontSize = 'md'
export const ENTRY_FONT_ORDER: EntryFontSize[] = ['sm', 'md', 'lg']

export function readEntryFontSize(): EntryFontSize {
  if (typeof window === 'undefined') return DEFAULT_ENTRY_FONT
  const v = localStorage.getItem(ENTRY_FONT_KEY)
  return v === 'sm' || v === 'md' || v === 'lg' ? v : DEFAULT_ENTRY_FONT
}

export function writeEntryFontSize(f: EntryFontSize) {
  localStorage.setItem(ENTRY_FONT_KEY, f)
  document.documentElement.dataset.entryFont = f
  // 같은 탭 내 다른 구독자(설정 ↔ 타임라인 토글)에게 알림
  window.dispatchEvent(new CustomEvent('entryfontchange'))
}

export function useEntryFontSize() {
  const [size, setSize] = useState<EntryFontSize>(DEFAULT_ENTRY_FONT)

  useEffect(() => {
    const v = readEntryFontSize()
    setSize(v)
    document.documentElement.dataset.entryFont = v
    const sync = () => setSize(readEntryFontSize())
    window.addEventListener('entryfontchange', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('entryfontchange', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const update = useCallback((f: EntryFontSize) => {
    writeEntryFontSize(f)
    setSize(f)
  }, [])

  return [size, update] as const
}
