import { cn } from '@/lib/utils/cn'
import { richToHtml } from '@/lib/tiptap/richText'

interface Props {
  content: unknown
  plainText: string
  className?: string
}

// 기록 본문 표시. content(Tiptap JSON)에 서식이 있으면 리치 렌더, 아니면 plain_text fallback.
// hook 미사용 → 서버/클라이언트 컴포넌트 양쪽에서 사용 가능.
export default function RichText({ content, plainText, className }: Props) {
  const html = richToHtml(content)
  if (html) {
    return (
      <div
        className={cn('rich-text break-words', className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }
  return <p className={cn('whitespace-pre-wrap break-words', className)}>{plainText}</p>
}
