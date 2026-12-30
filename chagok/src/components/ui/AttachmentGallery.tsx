'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils/cn'
import PhotoViewer from './PhotoViewer'
import type { AttachmentWithUrl } from '@/types'

interface Props {
  attachments: AttachmentWithUrl[]
  className?: string
}

// 타임라인 등에서 쓰는 사진 미리보기.
// - 단일: 원본 종횡비 유지, 본문 폭의 ~70%·최대높이 176px 상한(작은 원본은 확대 안 함).
// - 다중: 작은 썸네일 그리드(정사각 cover)로 타임라인이 과하게 길어지지 않게.
// - 클릭 시 공통 PhotoViewer로 확대.
export default function AttachmentGallery({ attachments, className }: Props) {
  const [viewer, setViewer] = useState<number | null>(null)
  if (!attachments || attachments.length === 0) return null

  const images = attachments.map(a => ({ url: a.url, width: a.width ?? undefined, height: a.height ?? undefined }))
  const single = attachments.length === 1

  return (
    <>
      <div className={cn('mt-2', className)}>
        {single ? (
          <button
            type="button"
            onClick={() => setViewer(0)}
            className="group relative block cursor-zoom-in"
            aria-label="사진 확대"
          >
            {/* 원본비 유지 · 상한(최대높이 176, 최대폭 70%) · 작은 원본 확대 금지(width:auto) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={attachments[0].url}
              width={attachments[0].width || undefined}
              height={attachments[0].height || undefined}
              alt=""
              loading="lazy"
              className="rounded-xl object-contain border border-paper-edge/60 bg-paper-cream/40"
              style={{ maxHeight: 176, maxWidth: '70%', width: 'auto', height: 'auto' }}
            />
            {/* 확대 가능 인지용 아이콘 */}
            <span className="absolute bottom-1.5 right-1.5 rounded-md bg-ink-brown/55 text-soft-white text-[10px] px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              확대
            </span>
          </button>
        ) : (
          <div className={cn('grid gap-1.5', attachments.length === 2 ? 'grid-cols-2' : 'grid-cols-3', 'max-w-[85%]')}>
            {attachments.map((a, idx) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setViewer(idx)}
                className="relative cursor-zoom-in aspect-square overflow-hidden rounded-lg border border-paper-edge/60"
                aria-label={`사진 ${idx + 1} 확대`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={a.url}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {viewer !== null && (
        <PhotoViewer images={images} index={viewer} onClose={() => setViewer(null)} />
      )}
    </>
  )
}
