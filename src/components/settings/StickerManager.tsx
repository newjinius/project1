'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Sticker } from '@/types'
import StickerIcon from '@/components/sticker/StickerIcon'
import StickerForm from '@/components/sticker/StickerForm'
import { createSticker, deleteSticker } from '@/app/(main)/stickers/actions'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Props {
  initialStickers: Sticker[]
}

export default function StickerManager({ initialStickers }: Props) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [isPending, startTransition] = useTransition()

  const handleCreate = (name: string, iconKey: string, color: string) => {
    startTransition(async () => {
      await createSticker(name, iconKey, color)
      setShowForm(false)
      router.refresh()
    })
  }

  const handleDelete = (id: string) => {
    startTransition(async () => {
      await deleteSticker(id)
      router.refresh()
    })
  }

  return (
    <div className="bg-soft-white rounded-2xl border border-paper-edge overflow-hidden">
      {/* Sticker list */}
      {initialStickers.length === 0 && !showForm && (
        <p className="text-muted-brown/60 text-sm text-center py-6 px-4">
          아직 스티커가 없어요.<br />아래 버튼으로 첫 스티커를 만들어보세요.
        </p>
      )}
      {initialStickers.map((s, i) => (
        <div
          key={s.id}
          className={cn(
            'flex items-center gap-3 px-4 py-3',
            i > 0 && 'border-t border-paper-edge/60'
          )}
        >
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: s.color }}
          >
            <StickerIcon iconKey={s.icon_key} size={17} />
          </div>
          <span className="flex-1 text-sm text-ink-brown font-medium">{s.name}</span>
          <button
            onClick={() => handleDelete(s.id)}
            disabled={isPending}
            className="p-1.5 rounded-xl text-muted-brown/40 hover:text-red-400 hover:bg-red-50 transition-colors disabled:opacity-30"
            aria-label="삭제"
          >
            <Trash2 size={14} strokeWidth={1.5} />
          </button>
        </div>
      ))}

      {/* Inline form */}
      {showForm && (
        <div className={cn(
          'px-4 py-4',
          initialStickers.length > 0 && 'border-t border-paper-edge/60'
        )}>
          <StickerForm
            onSave={handleCreate}
            onCancel={() => setShowForm(false)}
            isPending={isPending}
          />
        </div>
      )}

      {/* Add button */}
      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className={cn(
            'w-full flex items-center gap-2 px-4 py-3.5 text-sm text-muted-brown hover:text-warm-taupe hover:bg-paper-cream/60 transition-colors',
            initialStickers.length > 0 && 'border-t border-paper-edge/60'
          )}
        >
          <Plus size={15} strokeWidth={1.5} />
          새 스티커 만들기
        </button>
      )}
    </div>
  )
}
