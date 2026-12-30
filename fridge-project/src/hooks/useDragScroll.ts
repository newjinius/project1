import { useEffect, useRef } from 'react'

/**
 * 가로 스크롤 컨테이너를 PC(마우스)에서 드래그로 스크롤.
 * - 터치는 네이티브 스크롤 유지(pointerType === 'mouse'만 개입).
 * - 드래그로 인식된 경우 뒤따르는 click을 차단(칩 오작동 방지).
 * - 세로 스크롤/다른 포인터 제스처와 충돌하지 않음.
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let down = false
    let startX = 0
    let startLeft = 0
    let moved = false

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return // 터치는 네이티브 스크롤
      // 스크롤할 내용이 없으면 무시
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
    // 드래그였으면 click(칩 선택 등) 1회 차단
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.stopPropagation()
        e.preventDefault()
        moved = false
      }
    }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    el.addEventListener('click', onClick, true)

    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.removeEventListener('click', onClick, true)
    }
  }, [])

  return ref
}
