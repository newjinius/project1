'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useTransition, useState, useEffect, useRef } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { EntryWithStickers } from '@/types'
import SearchResultItem from './SearchResultItem'

interface Props {
  initialQuery: string
  entries: EntryWithStickers[]
  timezone: string
}

export default function SearchClient({ initialQuery, entries, timezone }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [value, setValue] = useState(initialQuery)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [])

  const updateSearch = useCallback((q: string) => {
    startTransition(() => {
      if (q.trim()) {
        router.replace(`/search?q=${encodeURIComponent(q.trim())}`)
      } else {
        router.replace('/search')
      }
    })
  }, [router])

  const handleChange = (v: string) => {
    setValue(v)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => updateSearch(v), 350)
  }

  const handleClear = () => {
    setValue('')
    router.replace('/search')
  }

  return (
    <div className="flex flex-col gap-4">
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
          <button
            onClick={handleClear}
            className="p-0.5 rounded-full hover:bg-paper-edge transition-colors"
            aria-label="검색어 지우기"
          >
            <X size={14} className="text-muted-brown" />
          </button>
        )}
      </div>

      {!value.trim() ? (
        <p className="text-center text-muted-brown/55 text-sm pt-12">키워드를 입력하세요</p>
      ) : entries.length === 0 ? (
        <p className="text-center text-muted-brown/55 text-sm pt-12">
          &apos;{value.trim()}&apos;에 대한 결과가 없어요
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-brown/70 px-1">{entries.length}개 기록</p>
          {entries.map(entry => (
            <SearchResultItem key={entry.id} entry={entry} query={value.trim()} timezone={timezone} />
          ))}
        </div>
      )}
    </div>
  )
}
