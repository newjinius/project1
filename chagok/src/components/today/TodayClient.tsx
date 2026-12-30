'use client'

import { useOptimistic, useTransition, useState, useRef, useEffect, useCallback } from 'react'
import { AnimatePresence } from 'framer-motion'
import type { EntryWithStickers, Sticker } from '@/types'
import { createEntry, deleteEntry, updateEntry, updateEntryRecordedAt, createAttachments, updateEntryPhotos } from '@/app/(main)/today/actions'
import type { EditPhoto } from './EntryCard'
import { addEntrySticker, removeEntrySticker, createSticker } from '@/app/(main)/stickers/actions'
import { createClient } from '@/lib/supabase/client'
import { todayInTimezone, localNoonISO } from '@/lib/utils/timezone'
import Timeline from './Timeline'
import QuickEntryComposer, { type PhotoDraft } from './QuickEntryComposer'
import ExpandedEditor from './ExpandedEditor'
import SaveToJarEffect from './SaveToJarEffect'
import StickerPicker from '@/components/sticker/StickerPicker'
import Toast, { type ToastState } from '@/components/ui/Toast'

type OptAction =
  | { type: 'add'; entry: EntryWithStickers }
  | { type: 'delete'; id: string }
  | { type: 'update'; id: string; text: string }
  | { type: 'updateTime'; id: string; recordedAt: string }
  | { type: 'addSticker'; entryId: string; sticker: Sticker }
  | { type: 'removeSticker'; entryId: string; stickerId: string }

function reducer(state: EntryWithStickers[], action: OptAction): EntryWithStickers[] {
  switch (action.type) {
    case 'add':
      return [...state, action.entry]
    case 'delete':
      return state.filter(e => e.id !== action.id)
    case 'update':
      // content(리치텍스트)도 비워 RichText가 새 plain_text로 즉시 표시 (서버가 refresh 때 정식 doc 재생성)
      return state.map(e => e.id === action.id ? { ...e, plain_text: action.text, content: {} } : e)
    case 'updateTime':
      // 시간 표시만 즉시 반영(위치 재정렬은 정렬설정을 몰라 서버 refresh에 맡김)
      return state.map(e => e.id === action.id ? { ...e, recorded_at: action.recordedAt } : e)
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
  // 검색/간직함에서 넘어온 강조 대상 기록 id (스크롤+일시 강조)
  focusId?: string
  // 날짜 전환 로딩 중 — 빈 상태 메시지 대신 로딩 표시
  loading?: boolean
  // 기록 변경 후 현재 날짜 entries만 가볍게 재조회(서버 풀 리렌더 router.refresh 대체)
  onRefetch: () => void
  // 스티커 목록 변경(새 스티커 생성) 후 즉시 재조회
  onStickersChange: () => void
}

export default function TodayClient({ entries, allStickers, selectedDateStr, timezone, userId, focusId, loading, onRefetch, onStickersChange }: Props) {
  const [isPending, startTransition] = useTransition()      // create / delete
  const [, startUpdating] = useTransition()                 // edit (separate so composer stays enabled)
  const [isCreating, startCreating] = useTransition()
  const [optimistic, dispatch] = useOptimistic(entries, reducer)
  const [pickerEntryId, setPickerEntryId] = useState<string | null>(null)
  const [expand, setExpand] = useState<{ text: string; content?: object } | null>(null)
  const [composerKey, setComposerKey] = useState(0) // 저장 성공 시 ++ → 빠른입력창 리셋
  // 확장 에디터 작성중 서식(리치 draft) 보존 — 닫았다 다시 열거나 새로고침해도 유지
  const richDraftKey = `chagok-rich-draft-${userId}`
  const richDraftRef = useRef<{ text: string; content: object } | null>(null)
  useEffect(() => {
    try { const s = localStorage.getItem(richDraftKey); if (s) richDraftRef.current = JSON.parse(s) } catch { /* ignore */ }
  }, [richDraftKey])
  const [saveEffect, setSaveEffect] = useState<{ color: string } | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [editingIds, setEditingIds] = useState<Set<string>>(new Set())
  const delTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  // 기록 인라인 수정 중에는 하단 고정 입력영역을 숨김 (커서가 가려지는 문제 방지)
  const anyEditing = editingIds.size > 0
  const handleEditingChange = useCallback((id: string, editing: boolean) => {
    setEditingIds(prev => {
      if (editing === prev.has(id)) return prev
      const n = new Set(prev)
      if (editing) n.add(id); else n.delete(id)
      return n
    })
  }, [])

  // 삭제 대기중(Undo 창)인 기록은 타임라인에서 숨김
  const visible = optimistic.filter(e => !deletingIds.has(e.id))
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
        onRefetch()
        return
      }
      // 사진 업로드: 병렬 업로드 후 attachment 일괄 insert (순차 왕복 → 동시 처리로 체감 단축)
      if (photos.length > 0 && 'id' in r) {
        const supabase = createClient()
        const uploaded = await Promise.all(photos.map(async (p, i) => {
          const path = `${userId}/${r.id}/${crypto.randomUUID()}.webp`
          const { error: upErr } = await supabase.storage
            .from('entry-photos')
            .upload(path, p.blob, { contentType: 'image/webp' })
          if (upErr) { console.error('upload:', upErr.message); return null }
          return { storagePath: path, width: p.width, height: p.height, byteSize: p.blob.size, sortOrder: i }
        }))
        const items = uploaded.filter((x): x is NonNullable<typeof x> => x !== null)
        const ar = await createAttachments(r.id, items)
        if ('error' in ar) console.error('createAttachments:', ar.error)
      }
      onRefetch()
    })
  }

  const handleUpdate = (id: string, text: string) => {
    startUpdating(async () => {
      dispatch({ type: 'update', id, text })
      const result = await updateEntry(id, text)
      if ('error' in result) console.error('updateEntry failed:', result.error)
      onRefetch()
    })
  }

  // §5 기존 기록 사진 편집 저장: 신규 업로드 → updateEntryPhotos. 실패 시 신규 파일 정리 + 기존 보존.
  const handleUpdatePhotos = (entryId: string, items: EditPhoto[]) => {
    startUpdating(async () => {
      const supabase = createClient()
      const keep: { id: string; sortOrder: number }[] = []
      const add: { storagePath: string; width: number; height: number; byteSize: number; sortOrder: number }[] = []
      const uploadedPaths: string[] = []
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        if (it.kind === 'existing') {
          keep.push({ id: it.id, sortOrder: i })
        } else {
          const path = `${userId}/${entryId}/${crypto.randomUUID()}.webp`
          const { error } = await supabase.storage.from('entry-photos').upload(path, it.draft.blob, { contentType: 'image/webp' })
          if (error) {
            if (uploadedPaths.length) await supabase.storage.from('entry-photos').remove(uploadedPaths)
            setToast({ message: '사진 업로드에 실패했어요. 기존 사진은 유지돼요.' })
            return
          }
          uploadedPaths.push(path)
          add.push({ storagePath: path, width: it.draft.width, height: it.draft.height, byteSize: it.draft.blob.size, sortOrder: i })
        }
      }
      const r = await updateEntryPhotos(entryId, keep, add)
      if (r && 'error' in r) {
        if (uploadedPaths.length) await supabase.storage.from('entry-photos').remove(uploadedPaths)
        setToast({ message: '사진을 저장하지 못했어요.' })
        onRefetch()
        return
      }
      onRefetch()
    })
  }

  // 삭제: 즉시 서버 반영 대신 Undo 창(5s) 제공 (§5 "확인 또는 실행 취소")
  const commitDelete = useCallback((id: string) => {
    delTimers.current.delete(id)
    startTransition(async () => {
      const r = await deleteEntry(id)
      if ('error' in r) console.error('deleteEntry:', r.error)
      setDeletingIds(prev => { const n = new Set(prev); n.delete(id); return n })
      onRefetch()
    })
  }, [onRefetch])

  const handleDelete = (id: string) => {
    const existing = delTimers.current.get(id)
    if (existing) clearTimeout(existing)
    setDeletingIds(prev => new Set(prev).add(id))
    delTimers.current.set(id, setTimeout(() => commitDelete(id), 5000))
    setToast({
      message: '기록을 삭제했어요',
      actionLabel: '실행취소',
      onAction: () => {
        const t = delTimers.current.get(id)
        if (t) clearTimeout(t)
        delTimers.current.delete(id)
        setDeletingIds(prev => { const n = new Set(prev); n.delete(id); return n })
      },
    })
  }

  // 날짜·시간 변경 (§5)
  const handleChangeTime = (id: string, recordedAtISO: string) => {
    startUpdating(async () => {
      dispatch({ type: 'updateTime', id, recordedAt: recordedAtISO }) // 낙관적: 시간 즉시 반영
      const r = await updateEntryRecordedAt(id, recordedAtISO, timezone)
      if ('error' in r) console.error('updateRecordedAt:', r.error)
      onRefetch()
    })
    setToast({ message: '기록 시각을 변경했어요' })
  }

  // 언마운트 시 대기중 삭제를 서버에 확정 (Undo 창에 묻히지 않도록)
  useEffect(() => {
    const timers = delTimers.current
    return () => {
      timers.forEach((t, id) => { clearTimeout(t); void deleteEntry(id) })
    }
  }, [])

  const handleAddSticker = (stickerId: string) => {
    const entryId = pickerEntryId
    if (!entryId) return
    const sticker = allStickers.find(s => s.id === stickerId)
    if (!sticker) return
    const target = optimistic.find(e => e.id === entryId)
    const isFirst = !!target && target.stickers.length === 0
    startTransition(async () => {
      dispatch({ type: 'addSticker', entryId, sticker })
      const r = await addEntrySticker(entryId, stickerId)
      onRefetch()
      // 저장 실패 시 성공 연출/피드백 금지
      if (r && 'error' in r) { setToast({ message: '스티커를 붙이지 못했어요' }); return }
      if (isFirst) {
        // 최초 부착(0→1): 피커를 닫아 기억병 담기 연출이 가려지지 않게 (기획 §9)
        setPickerEntryId(null)
        setSaveEffect({ color: sticker.color })
      } else {
        // 추가 부착: 간단한 피드백만
        setToast({ message: '스티커를 붙였어요' })
      }
    })
  }

  const handleRemoveSticker = (stickerId: string) => {
    const entryId = pickerEntryId
    if (!entryId) return
    startTransition(async () => {
      dispatch({ type: 'removeSticker', entryId, stickerId })
      await removeEntrySticker(entryId, stickerId)
      onRefetch()
    })
  }

  const handleCreateSticker = (name: string, iconKey: string, color: string) => {
    startCreating(async () => {
      await createSticker(name, iconKey, color)
      onStickersChange() // 새 스티커 즉시 목록 반영(새로고침 불필요)
    })
  }

  const clearRichDraft = () => {
    richDraftRef.current = null
    try {
      localStorage.removeItem(richDraftKey)
      localStorage.removeItem(`chagok-draft-${userId}-${selectedDateStr}`) // 해당 날짜 composer 평문 draft도 함께 정리
    } catch { /* ignore */ }
  }

  const handleExpandSave = (plainText: string, contentJson: object) => {
    const isToday = selectedDateStr === todayInTimezone(timezone)
    const recordedAt = isToday ? new Date().toISOString() : localNoonISO(selectedDateStr, timezone)
    const temp: EntryWithStickers = {
      id: 'opt-' + Date.now(), user_id: '', content: contentJson, plain_text: plainText,
      recorded_at: recordedAt, recorded_timezone: timezone, created_at: recordedAt, updated_at: recordedAt,
      stickers: [], attachments: [],
    }
    startTransition(async () => {
      dispatch({ type: 'add', entry: temp })
      const r = await createEntry(plainText, recordedAt, timezone, contentJson)
      if ('error' in r) {
        // 저장 실패: 작성 내용·서식 보존(에디터 열어둠, draft 유지)
        setToast({ message: '저장하지 못했어요. 내용은 보관돼요.' })
        onRefetch()
        return
      }
      // 저장 성공: 모든 작성 상태 초기화(빠른입력창 텍스트·첨부·리치/임시 draft)
      clearRichDraft()
      setExpand(null)
      setComposerKey(k => k + 1) // QuickEntryComposer 리셋(텍스트·사진 비움)
      onRefetch()
    })
  }

  const handleExpandClose = (draft?: { text: string; content: object }) => {
    if (draft) {
      richDraftRef.current = draft
      try { localStorage.setItem(richDraftKey, JSON.stringify(draft)) } catch { /* ignore */ }
    } else {
      clearRichDraft()
    }
    setExpand(null)
  }

  return (
    <>
      <Timeline
        entries={visible}
        onDelete={handleDelete}
        onUpdate={handleUpdate}
        onUpdatePhotos={handleUpdatePhotos}
        onStickerOpen={setPickerEntryId}
        onChangeTime={handleChangeTime}
        onCopied={() => setToast({ message: '기록을 복사했어요' })}
        onEditingChange={handleEditingChange}
        timezone={timezone}
        focusId={focusId}
        loading={loading}
      />
      <QuickEntryComposer
        key={composerKey}
        selectedDateStr={selectedDateStr}
        timezone={timezone}
        userId={userId}
        onCreate={(text, recordedAt, tz, photos) => handleCreate(text, recordedAt, tz, undefined, photos)}
        onExpand={(text) => setExpand({ text, content: richDraftRef.current?.content })}
        isPending={isPending}
        hidden={anyEditing}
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
            initialContent={expand.content}
            targetLabel={
              selectedDateStr === todayInTimezone(timezone)
                ? undefined
                : `${selectedDateStr > todayInTimezone(timezone) ? '예정' : '지난 기록'} · ${new Date(selectedDateStr + 'T00:00:00').toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })}`
            }
            onSave={handleExpandSave}
            onClose={handleExpandClose}
          />
        )}
      </AnimatePresence>
      {saveEffect && (
        <SaveToJarEffect color={saveEffect.color} onDone={() => setSaveEffect(null)} />
      )}
      <AnimatePresence>
        {toast && (
          <Toast
            key={toast.message + (toast.actionLabel ?? '')}
            {...toast}
            onDone={() => setToast(null)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
