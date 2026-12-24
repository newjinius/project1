'use client'

import { useEffect, useState } from 'react'
import type { Sticker, EntryWithStickers } from '@/types'
import StickerChip from './StickerChip'
import StickerIcon from './StickerIcon'
import StickerForm from './StickerForm'
import { X, Plus, HelpCircle } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Props {
  entry: EntryWithStickers
  allStickers: Sticker[]
  onAdd: (stickerId: string) => void
  onRemove: (stickerId: string) => void
  onClose: () => void
  onCreateSticker: (name: string, iconKey: string, color: string) => void
  isCreating?: boolean
}

export default function StickerPicker({
  entry,
  allStickers,
  onAdd,
  onRemove,
  onClose,
  onCreateSticker,
  isCreating,
}: Props) {
  const [showForm, setShowForm] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const attachedIds = new Set(entry.stickers.map(s => s.id))

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleCreate = (name: string, iconKey: string, color: string) => {
    onCreateSticker(name, iconKey, color)
    setShowForm(false)
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-ink-brown/20 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Sheet */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col max-h-[72vh]"
        style={{ paddingBottom: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="max-w-lg mx-auto w-full bg-soft-white rounded-t-3xl border-t border-paper-edge shadow-xl flex flex-col overflow-hidden">
          {/* Handle */}
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-8 h-1 rounded-full bg-paper-dark" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2 shrink-0">
            <div className="flex items-center gap-1">
              <h3 className="text-sm font-semibold text-ink-brown pl-2">
                {showForm ? '새 스티커 만들기' : '스티커'}
              </h3>
              {!showForm && (
                <button
                  onClick={() => setShowHelp(v => !v)}
                  className="w-9 h-9 flex items-center justify-center rounded-xl text-muted-brown hover:bg-paper-edge/60 transition-colors"
                  aria-label="스티커 도움말"
                >
                  <HelpCircle size={16} strokeWidth={1.75} />
                </button>
              )}
            </div>
            <button
              onClick={showForm ? () => setShowForm(false) : onClose}
              className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-paper-edge/60 text-muted-brown transition-colors"
              aria-label="닫기"
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>
          {showHelp && !showForm && (
            <div className="px-5 pb-2 shrink-0">
              <p className="text-[12px] text-muted-brown leading-relaxed bg-paper-cream/70 rounded-xl px-3 py-2">
                스티커는 기록을 자유롭게 분류·간직하는 표식이에요. 눌러서 붙이거나 떼고, 직접 만들 수도 있어요. 붙이지 않아도 괜찮아요.
              </p>
            </div>
          )}

          {/* Scrollable content */}
          <div className="overflow-y-auto flex-1 px-5 pb-4">
            {showForm ? (
              <StickerForm
                onSave={handleCreate}
                onCancel={() => setShowForm(false)}
                isPending={isCreating}
              />
            ) : (
              <div className="flex flex-col gap-4">
                {/* 붙은 스티커 */}
                {entry.stickers.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-muted-brown uppercase tracking-wider mb-2">붙은 스티커</p>
                    <div className="flex flex-wrap gap-2">
                      {entry.stickers.map(s => (
                        <StickerChip
                          key={s.id}
                          sticker={s}
                          size="md"
                          onClick={() => onRemove(s.id)}
                          selected
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* 내 스티커 목록 */}
                <div>
                  <p className="text-[11px] font-semibold text-muted-brown uppercase tracking-wider mb-2">내 스티커</p>
                  {allStickers.length === 0 ? (
                    <p className="text-muted-brown/60 text-sm py-4 text-center">
                      아직 스티커가 없어요.<br />아래 버튼으로 첫 스티커를 만들어보세요.
                    </p>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {allStickers.map(s => {
                        const attached = attachedIds.has(s.id)
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => attached ? onRemove(s.id) : onAdd(s.id)}
                            className={cn(
                              'flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition-all active:scale-95',
                              attached
                                ? 'border-warm-taupe ring-1 ring-warm-taupe/40'
                                : 'border-paper-edge hover:border-paper-dark hover:bg-paper-cream/60'
                            )}
                            style={attached ? { backgroundColor: s.color + '33' } : {}}
                          >
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center"
                              style={{ backgroundColor: s.color }}
                            >
                              <StickerIcon iconKey={s.icon_key} size={18} />
                            </div>
                            <span className="text-[10px] text-ink-brown font-medium text-center leading-tight line-clamp-1 w-full">
                              {s.name}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* 새 스티커 만들기 버튼 */}
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl border border-dashed border-paper-dark text-muted-brown text-sm hover:border-warm-taupe hover:text-warm-taupe transition-colors"
                >
                  <Plus size={15} strokeWidth={1.5} />
                  새 스티커 만들기
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
