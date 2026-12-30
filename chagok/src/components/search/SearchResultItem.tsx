import Link from 'next/link'
import { formatFullDateInTimezone, formatTimeInTimezone, dateStrInTimezone } from '@/lib/utils/timezone'
import StickerChip from '@/components/sticker/StickerChip'
import RichText from '@/components/ui/RichText'
import type { EntryWithStickers } from '@/types'

interface Props {
  entry: EntryWithStickers
  query: string
  timezone: string
}

function highlightText(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={i} className="bg-warm-taupe/25 text-ink-brown rounded-sm px-0.5 not-italic">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

export default function SearchResultItem({ entry, query, timezone }: Props) {
  const dateStr = dateStrInTimezone(entry.recorded_at, timezone)

  return (
    <Link
      href={`/today?date=${dateStr}&focus=${entry.id}`}
      className="block bg-soft-white rounded-2xl border border-paper-edge px-4 py-3.5 hover:border-muted-brown/30 transition-all active:scale-[0.99]"
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[11px] text-muted-brown">{formatFullDateInTimezone(entry.recorded_at, timezone)}</span>
        <span className="text-[11px] text-muted-brown/45">{formatTimeInTimezone(entry.recorded_at, timezone)}</span>
      </div>
      {query.trim() ? (
        // 검색 모드(§15): 키워드 하이라이트 우선 → plain_text 기준
        <p className="text-ink-brown text-[length:var(--entry-font-size)] leading-relaxed line-clamp-4 whitespace-pre-wrap break-words">
          {highlightText(entry.plain_text, query)}
        </p>
      ) : (
        // 모아보기 모드(§12): 원본 리치 서식 유지
        <RichText
          content={entry.content}
          plainText={entry.plain_text}
          className="text-ink-brown text-[length:var(--entry-font-size)] leading-relaxed line-clamp-4"
        />
      )}
      {entry.stickers.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2.5">
          {entry.stickers.map(s => (
            <StickerChip key={s.id} sticker={s} size="sm" />
          ))}
        </div>
      )}
    </Link>
  )
}
