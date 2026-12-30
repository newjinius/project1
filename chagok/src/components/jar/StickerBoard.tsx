'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { Sticker } from '@/types'
import StickerBadge from '@/components/sticker/StickerBadge'
import StickerForm from '@/components/sticker/StickerForm'
import { createSticker, updateSticker, deleteSticker, reorderStickers } from '@/app/(main)/stickers/actions'
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown, X, Check } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Props {
  stickers: Sticker[]
  counts: Record<string, number>
  onOpenCollection: (sticker: Sticker) => void
}

type FormState = null | { mode: 'new' } | { mode: 'edit'; sticker: Sticker }

export default function StickerBoard({ stickers, counts, onOpenCollection }: Props) {
  const router = useRouter()
  const [editMode, setEditMode] = useState(false)
  const [items, setItems] = useState<Sticker[]>(stickers)
  const [form, setForm] = useState<FormState>(null)
  const [isPending, startTransition] = useTransition()

  // 서버 재검증으로 목록이 바뀌면 동기화
  useEffect(() => { setItems(stickers) }, [stickers])

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...items]
    const j = idx + dir
    if (j < 0 || j >= next.length) return
    ;[next[idx], next[j]] = [next[j], next[idx]]
    setItems(next) // 낙관적
    startTransition(async () => {
      await reorderStickers(next.map(s => s.id))
      router.refresh()
    })
  }

  const handleSave = (name: string, iconKey: string, color: string) => {
    const f = form
    startTransition(async () => {
      if (f?.mode === 'edit') await updateSticker(f.sticker.id, { name, icon_key: iconKey, color })
      else await createSticker(name, iconKey, color)
      setForm(null)
      router.refresh()
    })
  }

  const handleDelete = (s: Sticker) => {
    if (!confirm(`'${s.name}' 스티커를 삭제할까요? 기록은 지워지지 않아요.`)) return
    startTransition(async () => {
      await deleteSticker(s.id)
      router.refresh()
    })
  }

  return (
    <div className="w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-1 mb-2.5">
        <h2 className="text-sm font-semibold text-ink-brown">나만의 스티커</h2>
        {items.length > 0 && (
          <button
            onClick={() => setEditMode(v => !v)}
            className={cn(
              'text-xs font-medium px-2.5 py-1 rounded-lg transition-colors',
              editMode ? 'bg-warm-taupe text-soft-white' : 'text-muted-brown hover:bg-paper-edge/60',
            )}
          >
            {editMode ? '완료' : '편집'}
          </button>
        )}
      </div>

      {editMode ? (
        /* 편집 모드: 리스트 + ↑↓ 순서변경 / 편집 / 삭제 */
        <div className="flex flex-col gap-1.5">
          {items.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2.5 bg-soft-white rounded-xl border border-paper-edge px-2.5 py-2">
              <StickerBadge color={s.color} iconKey={s.icon_key} size={32} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-ink-brown font-medium truncate">{s.name}</p>
                <p className="text-[11px] text-muted-brown">기록 {counts[s.id] ?? 0}개</p>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button onClick={() => move(i, -1)} disabled={i === 0 || isPending} aria-label="위로" className="w-9 h-9 flex items-center justify-center rounded-lg text-muted-brown disabled:opacity-25 hover:bg-paper-edge/60"><ChevronUp size={17} /></button>
                <button onClick={() => move(i, 1)} disabled={i === items.length - 1 || isPending} aria-label="아래로" className="w-9 h-9 flex items-center justify-center rounded-lg text-muted-brown disabled:opacity-25 hover:bg-paper-edge/60"><ChevronDown size={17} /></button>
                <button onClick={() => setForm({ mode: 'edit', sticker: s })} aria-label="편집" className="w-9 h-9 flex items-center justify-center rounded-lg text-muted-brown hover:text-warm-taupe hover:bg-paper-edge/60"><Pencil size={15} /></button>
                <button onClick={() => handleDelete(s)} aria-label="삭제" className="w-9 h-9 flex items-center justify-center rounded-lg text-red-400 hover:bg-red-50"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          <button
            onClick={() => setForm({ mode: 'new' })}
            className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-dashed border-paper-dark text-muted-brown text-sm hover:border-warm-taupe hover:text-warm-taupe transition-colors mt-1"
          >
            <Plus size={15} strokeWidth={1.75} /> 새 스티커 만들기
          </button>
        </div>
      ) : (
        /* 기본 모드: 스티커 이미지 중심 그리드(3~4열) — 카드 배경·테두리 없이 종이 스티커 자체를 강조.
           개수는 코너의 작은 뱃지, 이름은 하단. 클릭 시 모아보기. 마지막 칸은 새로 만들기. */
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-x-1 gap-y-3">
          {items.map(s => (
            <button
              key={s.id}
              onClick={() => onOpenCollection(s)}
              className="group flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 transition-all active:scale-[0.97] hover:bg-paper-edge/30"
            >
              <span className="relative">
                <StickerBadge color={s.color} iconKey={s.icon_key} size={56} />
                {(counts[s.id] ?? 0) > 0 && (
                  <span className="absolute -right-1.5 -bottom-1 min-w-[19px] h-[19px] px-1 rounded-full bg-soft-white border border-paper-edge text-[10px] font-semibold text-muted-brown flex items-center justify-center shadow-sm">
                    {counts[s.id]}
                  </span>
                )}
              </span>
              <span className="text-[12px] font-medium text-ink-brown leading-tight text-center line-clamp-1 w-full px-0.5">{s.name}</span>
            </button>
          ))}
          <button
            onClick={() => setForm({ mode: 'new' })}
            className="group flex flex-col items-center justify-center gap-1.5 rounded-2xl text-muted-brown px-1 py-2 hover:bg-paper-edge/30 transition-colors"
          >
            <span className="w-14 h-14 flex items-center justify-center rounded-full border border-dashed border-paper-dark group-hover:border-warm-taupe group-hover:text-warm-taupe transition-colors">
              <Plus size={22} strokeWidth={1.75} />
            </span>
            <span className="text-[12px] font-medium">새 스티커</span>
          </button>
        </div>
      )}

      {/* 생성/편집 시트 */}
      {form && (
        <>
          <div className="fixed inset-0 z-40 bg-ink-brown/20 backdrop-blur-[2px]" onClick={() => setForm(null)} />
          <div
            className="fixed inset-x-0 bottom-0 z-50 flex flex-col max-h-[80vh]"
            style={{ paddingBottom: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="max-w-lg mx-auto w-full bg-soft-white rounded-t-3xl border-t border-paper-edge shadow-xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3">
                <h3 className="text-sm font-semibold text-ink-brown">{form.mode === 'edit' ? '스티커 편집' : '새 스티커 만들기'}</h3>
                <button onClick={() => setForm(null)} aria-label="닫기" className="w-9 h-9 flex items-center justify-center rounded-xl text-muted-brown hover:bg-paper-edge/60"><X size={18} strokeWidth={1.75} /></button>
              </div>
              <div className="overflow-y-auto px-5 pb-4">
                <StickerForm
                  onSave={handleSave}
                  onCancel={() => setForm(null)}
                  isPending={isPending}
                  initial={form.mode === 'edit' ? { name: form.sticker.name, iconKey: form.sticker.icon_key, color: form.sticker.color } : undefined}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {isPending && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-brown mt-2"><Check size={12} /> 저장 중…</p>
      )}
    </div>
  )
}
