import { useCallback, useRef } from 'react'

/**
 * 가로 스크롤 컨테이너를 PC(마우스)에서 드래그로 스크롤.
 * - 터치는 네이티브 스크롤 유지(pointerType === 'mouse'만 개입).
 * - 드래그로 인식된 경우 뒤따르는 click을 차단(칩 오작동 방지).
 * - 콜백 ref 방식: 조건부 렌더(로딩 후 등장)되는 요소에도 마운트 시점에 리스너 부착.
 *
 * 사용: const ref = useDragScroll(); <div ref={ref}> ... </div>
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const cleanupRef = useRef<(() => void) | null>(null)

  return useCallback((el: T | null) => {
    // 이전 노드 정리
    if (cleanupRef.current) { cleanupRef.current(); cleanupRef.current = null }
    if (!el) return

    let down = false
    let startX = 0
    let startLeft = 0
    let moved = false

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (el.scrollWidth <= el.clientWidth) return
      down = true
      moved = false
      startX = e.clientX
      startLeft = el.scrollLeft
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      const dx = e.clientX - startX
      if (!moved && Math.abs(dx) > 4) {
        moved = true
        el.style.cursor = 'grabbing'
        el.style.userSelect = 'none'
      }
      if (moved) el.scrollLeft = startLeft - dx
    }
    const onUp = () => {
      if (!down) return
      down = false
      el.style.cursor = ''
      el.style.userSelect = ''
    }
    const onClick = (e: MouseEvent) => {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false }
    }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    el.addEventListener('click', onClick, true)

    cleanupRef.current = () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.removeEventListener('click', onClick, true)
    }
  }, [])
}
