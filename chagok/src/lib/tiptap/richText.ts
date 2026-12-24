// Tiptap(ProseMirror) JSON → HTML 직렬화.
// 에디터 확장(StarterKit + Highlight)이 생성하는 고정 스키마만 처리하며,
// 텍스트는 escape + 화이트리스트 태그만 출력 → 본질적으로 XSS 안전(§19).
// StarterKit를 표시 뷰 번들에 끌어오지 않기 위해 generateHTML 대신 자체 직렬화 사용.

interface Mark {
  type: string
  attrs?: Record<string, unknown>
}

interface Node {
  type: string
  text?: string
  content?: Node[]
  marks?: Mark[]
  attrs?: Record<string, unknown>
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 마크 타입 → 래핑 태그 (highlight는 별도 처리)
const MARK_TAG: Record<string, string> = {
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
  code: 'code',
}

function renderMarks(text: string, marks?: Mark[]): string {
  let html = escapeHtml(text)
  if (!marks) return html
  for (const m of marks) {
    if (m.type === 'highlight') {
      html = `<mark>${html}</mark>`
    } else {
      const tag = MARK_TAG[m.type]
      if (tag) html = `<${tag}>${html}</${tag}>`
    }
  }
  return html
}

function renderChildren(node: Node): string {
  return (node.content ?? []).map(renderNode).join('')
}

function renderNode(node: Node): string {
  switch (node.type) {
    case 'text':
      return renderMarks(node.text ?? '', node.marks)
    case 'paragraph':
      return `<p>${renderChildren(node) || '<br>'}</p>`
    case 'hardBreak':
      return '<br>'
    case 'bulletList':
      return `<ul>${renderChildren(node)}</ul>`
    case 'orderedList':
      return `<ol>${renderChildren(node)}</ol>`
    case 'listItem':
      return `<li>${renderChildren(node)}</li>`
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 1), 1), 6)
      return `<h${level}>${renderChildren(node)}</h${level}>`
    }
    case 'blockquote':
      return `<blockquote>${renderChildren(node)}</blockquote>`
    case 'codeBlock':
      return `<pre><code>${renderChildren(node)}</code></pre>`
    case 'horizontalRule':
      return '<hr>'
    case 'doc':
      return renderChildren(node)
    default:
      // 알 수 없는 래퍼 노드는 자식만 렌더 (텍스트 유실 방지)
      return renderChildren(node)
  }
}

// 유효한 리치 doc이면 HTML, 서식 없는 빈 문서/비정상 입력이면 null (호출부에서 plain_text fallback)
export function richToHtml(content: unknown): string | null {
  if (!content || typeof content !== 'object') return null
  const doc = content as Node
  if (doc.type !== 'doc' || !Array.isArray(doc.content) || doc.content.length === 0) return null
  const html = renderChildren(doc)
  // 빈 문단만 있는 경우 사실상 빈 내용
  return html.replace(/<p><br><\/p>/g, '').trim() ? html : null
}
