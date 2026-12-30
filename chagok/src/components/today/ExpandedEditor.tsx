'use client'

import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { Placeholder } from '@tiptap/extensions'
// Underline is bundled in StarterKit v3 — don't add it separately (duplicate warning)
import { motion } from 'framer-motion'
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Highlighter,
  List, ListOrdered, Undo2, Redo2, X, Check,
} from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Props {
  initialText?: string
  initialContent?: object // 리치 서식 보존용 Tiptap JSON (있으면 우선)
  targetLabel?: string // 과거/미래 날짜 작성 시 대상 날짜 표시(예: "지난 기록 · 12월 25일(수)")
  onSave: (plainText: string, contentJson: object) => void
  onClose: (draft?: { text: string; content: object }) => void // 닫을 때 작성중 서식 draft 반환
}

function ToolbarButton({
  onClick, active, disabled, label, children,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onMouseDown={e => e.preventDefault()} // keep editor focus
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        'w-9 h-9 flex items-center justify-center rounded-lg transition-colors shrink-0',
        active ? 'bg-warm-taupe text-soft-white' : 'text-muted-brown hover:bg-paper-edge/60',
        disabled && 'opacity-30 cursor-default',
      )}
    >
      {children}
    </button>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto px-2 py-1.5 border-t border-paper-edge/60 bg-paper-cream/95">
      <ToolbarButton label="굵게" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={16} strokeWidth={2} /></ToolbarButton>
      <ToolbarButton label="기울임" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={16} strokeWidth={2} /></ToolbarButton>
      <ToolbarButton label="밑줄" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon size={16} strokeWidth={2} /></ToolbarButton>
      <ToolbarButton label="취소선" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={16} strokeWidth={2} /></ToolbarButton>
      <ToolbarButton label="형광펜" active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight().run()}><Highlighter size={16} strokeWidth={2} /></ToolbarButton>
      <div className="w-px h-5 bg-paper-edge mx-1 shrink-0" />
      <ToolbarButton label="글머리 기호" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={16} strokeWidth={2} /></ToolbarButton>
      <ToolbarButton label="번호 목록" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={16} strokeWidth={2} /></ToolbarButton>
      <div className="w-px h-5 bg-paper-edge mx-1 shrink-0" />
      <ToolbarButton label="실행 취소" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}><Undo2 size={16} strokeWidth={2} /></ToolbarButton>
      <ToolbarButton label="다시 실행" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}><Redo2 size={16} strokeWidth={2} /></ToolbarButton>
    </div>
  )
}

export default function ExpandedEditor({ initialText, initialContent, targetLabel, onSave, onClose }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight,
      Placeholder.configure({ placeholder: '떠오른 생각이나 오늘 있었던 일을 자유롭게 적어보세요…' }),
    ],
    // 서식 JSON이 있으면 그대로 복원(서식 유지), 없으면 평문에서 생성
    content: initialContent ?? (initialText ? initialText.split('\n').map(l => `<p>${l || '<br>'}</p>`).join('') : ''),
    immediatelyRender: false,
    autofocus: 'end',
    editorProps: {
      attributes: { class: 'tiptap min-h-[40vh] outline-none text-ink-brown text-[length:var(--entry-font-size)]' },
    },
  })

  const handleSave = () => {
    if (!editor) return
    const text = editor.getText().trim()
    if (!text) return
    onSave(text, editor.getJSON())
  }

  // 닫기: 작성중 내용이 있으면 서식 포함 draft로 돌려줘 재진입/새로고침 시 복원
  const handleClose = () => {
    if (!editor) { onClose(); return }
    const text = editor.getText().trim()
    onClose(text ? { text, content: editor.getJSON() } : undefined)
  }

  return (
    <motion.div
      className="fixed inset-0 z-[55] bg-paper-cream flex flex-col"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.22 }}
    >
      {/* Header */}
      <div className="shrink-0 border-b border-paper-edge/60 bg-paper-cream/95">
        <div className="max-w-lg mx-auto w-full flex items-center justify-between h-14 px-4">
          <button onClick={handleClose} className="p-2 -ml-2 rounded-xl hover:bg-paper-edge/60 text-muted-brown transition-colors" aria-label="닫기">
            <X size={18} strokeWidth={1.5} />
          </button>
          <div className="text-center">
            <h2 className="text-sm font-semibold text-ink-brown leading-tight">기록 작성</h2>
            {targetLabel && <p className="text-[10px] text-muted-brown mt-0.5">{targetLabel}</p>}
          </div>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-warm-taupe text-soft-white text-sm font-medium rounded-xl hover:bg-ink-brown transition-colors"
          >
            <Check size={14} strokeWidth={2} />
            저장
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto w-full px-4 py-4">
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* Toolbar (bottom, above keyboard) */}
      <div className="shrink-0" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="max-w-lg mx-auto w-full">
          {editor && <Toolbar editor={editor} />}
        </div>
      </div>
    </motion.div>
  )
}
