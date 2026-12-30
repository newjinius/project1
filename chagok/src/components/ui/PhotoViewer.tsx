'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

export interface ViewerImage {
  url: string
  width?: number
  height?: number
}

interface Props {
  images: ViewerImage[]
  index: number
  onClose: () => void
}

const MAX_SCALE = 4
const DOUBLE_TAP_SCALE = 2.5

// 전체화면 사진 뷰어 — 원본비 유지 + 확대/축소(핀치·더블탭·휠) + 이동(팬) + 다중 스와이프.
// 페이지 핀치줌이 비활성(viewport userScalable=false)이라 자체 제스처로 처리한다.
// 타임라인/지난날/모아보기/검색 등에서 공통 사용.
export default function PhotoViewer({ images, index, onClose }: Props) {
  const [i, setI] = useState(index)
  const [scale, setScale] = useState(1)
  const [tx, setTx] = useState(0)
  const [ty, setTy] = useState(0)
  const [mounted, setMounted] = useState(false)

  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map())
  const gesture = useRef<{
    startDist?: number; startScale?: number
    startTx?: number; startTy?: number
    startX?: number; startY?: number
    panStartX?: number; panStartY?: number
    moved?: boolean; swipeDX?: number
  }>({})
  const lastTap = useRef(0)

  useEffect(() => setMounted(true), [])

  const reset = useCallback(() => { setScale(1); setTx(0); setTy(0) }, [])

  const go = useCallback((dir: -1 | 1) => {
    setI(prev => {
      const n = prev + dir
      if (n < 0 || n >= images.length) return prev
      return n
    })
    reset()
  }, [images.length, reset])

  // 배경 스크롤 잠금 + 복원(스크롤 위치 보존)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prevOverflow }
  }, [])

  // 키보드: ESC 닫기, ←/→ 이동
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose, go])

  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y)

  const clampPan = useCallback((nx: number, ny: number, s: number) => {
    // 확대 비율에 따라 이동 범위 제한(이미지가 화면 밖으로 과하게 나가지 않게)
    const maxX = (window.innerWidth * (s - 1)) / 2
    const maxY = (window.innerHeight * (s - 1)) / 2
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    }
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    if (pts.length === 2) {
      gesture.current = {
        startDist: dist(pts[0], pts[1]),
        startScale: scale, startTx: tx, startTy: ty,
      }
    } else if (pts.length === 1) {
      gesture.current = {
        startX: e.clientX, startY: e.clientY,
        panStartX: tx, panStartY: ty, moved: false, swipeDX: 0,
      }
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    const g = gesture.current

    if (pts.length === 2 && g.startDist) {
      // 핀치 줌
      const d = dist(pts[0], pts[1])
      const s = Math.max(1, Math.min(MAX_SCALE, (g.startScale ?? 1) * (d / g.startDist)))
      setScale(s)
      const p = clampPan(g.startTx ?? 0, g.startTy ?? 0, s)
      setTx(p.x); setTy(p.y)
    } else if (pts.length === 1 && g.startX != null) {
      const dx = e.clientX - g.startX
      const dy = e.clientY - (g.startY ?? 0)
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) g.moved = true
      if (scale > 1) {
        // 확대 상태 → 이미지 이동(팬)
        const p = clampPan((g.panStartX ?? 0) + dx, (g.panStartY ?? 0) + dy, scale)
        setTx(p.x); setTy(p.y)
      } else {
        // 기본 배율 → 좌우 스와이프로 사진 전환 추적
        g.swipeDX = dx
        setTx(dx)
      }
    }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    const remaining = pointers.current.size

    if (remaining === 0 && scale <= 1) {
      const dx = g.swipeDX ?? 0
      if (dx <= -60 && i < images.length - 1) { go(1); return }
      if (dx >= 60 && i > 0) { go(-1); return }
      setTx(0); setTy(0) // 스와이프 취소 복귀
    }
    if (remaining < 2 && scale > 1) {
      // 핀치 종료 후 남은 한 손가락을 팬 시작점으로 재설정
      const pt = [...pointers.current.values()][0]
      if (pt) gesture.current = { startX: pt.x, startY: pt.y, panStartX: tx, panStartY: ty, moved: true }
    }
  }

  const handleTap = () => {
    const now = Date.now()
    if (now - lastTap.current < 300) {
      // 더블탭 → 줌 토글
      if (scale > 1) reset()
      else setScale(DOUBLE_TAP_SCALE)
    }
    lastTap.current = now
  }

  const onWheel = (e: React.WheelEvent) => {
    const s = Math.max(1, Math.min(MAX_SCALE, scale - e.deltaY * 0.002))
    setScale(s)
    if (s === 1) { setTx(0); setTy(0) }
  }

  if (!mounted) return null
  const img = images[i]

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-ink-brown/95 flex items-center justify-center select-none"
      style={{ touchAction: 'none' }}
      role="dialog"
      aria-modal="true"
      aria-label="사진 보기"
    >
      {/* 닫기 영역(이미지 밖 클릭) */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* 상단 바: 순번 + 닫기 */}
      <div className="absolute top-0 inset-x-0 z-10 flex items-center justify-between px-4 h-14"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <span className="text-soft-white/90 text-sm font-medium tabular-nums">
          {images.length > 1 ? `${i + 1} / ${images.length}` : ''}
        </span>
        <button
          onClick={onClose}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-soft-white/10 text-soft-white hover:bg-soft-white/20 transition-colors"
          aria-label="닫기"
        >
          <X size={20} strokeWidth={1.75} />
        </button>
      </div>

      {/* 이미지 */}
      <div
        className="relative w-full h-full flex items-center justify-center overflow-hidden"
        onPointerDown={e => { onPointerDown(e); handleTap() }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onClick={e => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img.url}
          alt=""
          draggable={false}
          className="max-w-full max-h-full object-contain"
          style={{
            transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
            transition: pointers.current.size ? 'none' : 'transform 0.18s ease-out',
          }}
        />
      </div>

      {/* 이전/다음 (다중, 데스크톱 편의) */}
      {images.length > 1 && (
        <>
          {i > 0 && (
            <button
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-11 h-11 flex items-center justify-center rounded-full bg-soft-white/10 text-soft-white hover:bg-soft-white/20 transition-colors"
              aria-label="이전 사진"
            >
              <ChevronLeft size={24} strokeWidth={1.75} />
            </button>
          )}
          {i < images.length - 1 && (
            <button
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-11 h-11 flex items-center justify-center rounded-full bg-soft-white/10 text-soft-white hover:bg-soft-white/20 transition-colors"
              aria-label="다음 사진"
            >
              <ChevronRight size={24} strokeWidth={1.75} />
            </button>
          )}
        </>
      )}
    </div>,
    document.body,
  )
}
