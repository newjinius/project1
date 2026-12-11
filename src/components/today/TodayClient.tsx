'use client'

import { useOptimistic, useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence } from 'framer-motion'
import type { EntryWithStickers, Sticker } from '@/types'
import { createEntry, deleteEntry, updateEntry, createAttachment } from '@/app/(main)/today/actions'
import { addEntrySticker, removeEntrySticker, createSticker } from '@/app/(main)/stickers/actions'
import { createClient } from '@/lib/supabase/client'
import { todayInTimezone, localNoonISO } from '@/lib/utils/timezone'
import Timeline from './Timeline'
import QuickEntryComposer, { type PhotoDraft } from './QuickEntryComposer'
import ExpandedEditor from './ExpandedEditor'
import SaveToJarEffect from './SaveToJarEffect'
import StickerPicker from '@/components/sticker/StickerPicker'

type OptAction =
  | { type: 'add'; entry: EntryWithStickers }
  | { type: 'delete'; id: string }
  | { type: 'update'; id: string; text: string }
  | { type: 'addSticker'; entryId: string; sticker: Sticker }
  | { type: 'removeSticker'; entryId: string; stickerId: string }

function reducer(state: EntryWithStickers[], action: OptAction): EntryWithStickers[] {
  switch (action.type) {
    case 'add':
      return [...state, action.entry]
    case 'delete':
      return state.filter(e => e.id !== action.id)
    case 'update':
      return state.map(e => e.id === action.id ? { ...e, plain_text: action.text } : e)
    case 'addSticker':
      return state.map(e =>
        e.id === action.entryId
          ? { ...e, stickers: [...e.stickers, action.sticker] }
          : e
      )
    case 'removeSticker':
      return state.map(e =>
        e.id === action.entryId
          ? { ...e, stickers: e.stickers.filter(s => s.id !== action.stickerId) }
          : e
      )
  }
}

interface Props {
  entries: EntryWithStickers[]
  allStickers: Sticker[]
  selectedDateStr: string
  timezone: string
  userId: string
}

export default function TodayClient({ entries, allStickers, selectedDateStr, timezone, userId }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()      // create / delete
  const [isUpdating, startUpdating] = useTransition()       // edit (separate so composer stays enabled)
  const [isCreating, startCreating] = useTransition()
  const [optimistic, dispatch] = useOptimistic(entries, reducer)
  const [pickerEntryId, setPickerEntryId] = useState<string | null>(null)
  const [expand, setExpand] = useState<{ text: string } | null>(null)
  const [saveEffect, setSaveEffect] = useState<{ color: string } | null>(null)

  const selectedEntry = pickerEntryId ? optimistic.find(e => e.id === pickerEntryId) : null

  const handleCreate = (text: string, recordedAt: string, tz: string, contentJson?: object, photos: PhotoDraft[] = []) => {
    const temp: EntryWithStickers = {
      id: 'opt-' + Date.now(),
      user_id: '',
      content: contentJson ?? {},
      plain_text: text,
      recorded_at: recordedAt,
      recorded_timezone: tz,
      created_at: recordedAt,
      updated_at: recordedAt,
      stickers: [],
      attachments: photos.map((p, i) => ({
        id: 'opt-att-' + i, entry_id: '', user_id: '', storage_path: '',
        width: p.width, height: p.height, byte_size: p.blob.size, sort_order: i,
        created_at: recordedAt, url: p.previewUrl,
      })),
    }
    startTransition(async () => {
      dispatch({ type: 'add', entry: temp })
      const r = await createEntry(text, recordedAt, tz, contentJson)
      if ('error' in r) {
        console.error('createEntry:', r.error)
        router.refresh()
        return
      }
      // 사진 업로드 → attachment 연결
      if (photos.length > 0 && 'id' in r) {
        const supabase = createClient()
        for (let i = 0; i < photos.length; i++) {
          const p = photos[i]
          const path = `${userId}/${r.id}/${crypto.randomUUID()}.webp`
          const { error: upErr } = await supabase.storage
            .from('entry-photos')
            .upload(path, p.blob, { contentType: 'image/webp' })
          if (upErr) { console.error('upload:', upErr.message); continue }
          const ar = await createAttachment(r.id, path, p.width, p.height, p.blob.size, i)
          if ('error' in ar) console.error('createAttachment:', ar.error)
        }
      }
      router.refresh()
    })
  }

  const handleUpdate = (id: string, text: string) => {
    startUpdating(async () => {
      dispatch({ type: 'update', id, text })
      const result = await updateEntry(id, text)
      if ('error' in result) console.error('updateEntry failed:', result.error)
      router.refresh()
    })
  }

  const handleDelete = (id: string) => {
    startTransition(async () => {
      dispatch({ type: 'delete', id })
      const r = await deleteEntry(id)
      if ('error' in r) console.error('deleteEntry:', r.error)
      router.refresh()
    })
  }

  const handleAddSticker = (stickerId: string) => {
    const entryId = pickerEntryId
    if (!entryId) return
    const sticker = allStickers.find(s => s.id === stickerId)
    if (!sticker) return
    // 최초 부착(스티커 0→1)이면 기억병 담기 연출 (기획 §9)
    const target = optimistic.find(e => e.id === entryId)
    if (target && target.stickers.length === 0) setSaveEffect({ color: sticker.color })
    startTransition(async () => {
      dispatch({ type: 'addSticker', entryId, sticker })
      await addEntrySticker(entryId, stickerId)
      router.refresh()
    })
  }

  const handleRemoveSticker = (stickerId: string) => {
    const entryId = pickerEntryId
    if (!entryId) return
    startTransition(async () => {
      dispatch({ type: 'removeSticker', entryId, stickerId })
      await removeEntrySticker(entryId, stickerId)
      router.refresh()
    })
  }

  const handleCreateSticker = (name: string, iconKey: string, color: string) => {
    startCreating(async () => {
      await createSticker(name, iconKey, color)
      router.refresh()
    })
  }

  const handleExpandSave = (plainText: string, contentJson: object) => {
    const isToday = selectedDateStr === todayInTimezone(timezone)
    const recordedAt = isToday ? new Date().toISOString() : localNoonISO(selectedDateStr, timezone)
    handleCreate(plainText, recordedAt, timezone, contentJson)
    setExpand(null)
  }

  return (
    <>
      <Timeline
        entries={optimistic}
        onDelete={handleDelete}
        onUpdate={handleUpdate}
        onStickerOpen={setPickerEntryId}
        timezone={timezone}
      />
      <QuickEntryComposer
        selectedDateStr={selectedDateStr}
        timezone={timezone}
        userId={userId}
        onCreate={(text, recordedAt, tz, photos) => handleCreate(text, recordedAt, tz, undefined, photos)}
        onExpand={(text) => setExpand({ text })}
        isPending={isPending}
      />
      {selectedEntry && (
        <StickerPicker
          entry={selectedEntry}
          allStickers={allStickers}
          onAdd={handleAddSticker}
          onRemove={handleRemoveSticker}
          onClose={() => setPickerEntryId(null)}
          onCreateSticker={handleCreateSticker}
          isCreating={isCreating}
        />
      )}
      <AnimatePresence>
        {expand && (
          <ExpandedEditor
            initialText={expand.text}
            onSave={handleExpandSave}
            onClose={() => setExpand(null)}
          />
        )}
      </AnimatePresence>
      {saveEffect && (
        <SaveToJarEffect color={saveEffect.color} onDone={() => setSaveEffect(null)} />
      )}
    </>
  )
}
