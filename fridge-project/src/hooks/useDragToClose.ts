import { useRef, useCallback, useEffect } from 'react'

const CLOSE_THRESHOLD = 80
const DAMPING = 0.5

export function useDragToClose(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const state = useRef({ startY: 0, dragging: false })
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // Native (non-passive) listeners so preventDefault() actually works
  useEffect(() => {
    const handle = handleRef.current
    const panel = panelRef.current
    if (!handle || !panel) return
    // panel is guaranteed non-null from here — cast to avoid TS closure narrowing failure
    const p = panel as HTMLDivElement

    function onTouchStart(e: TouchEvent) {
      state.current = { startY: e.touches[0].clientY, dragging: true }
    }
    function onTouchMove(e: TouchEvent) {
      if (!state.current.dragging) return
      const dy = (e.touches[0].clientY - state.current.startY) * DAMPING
      if (dy > 0) {
        e.preventDefault()   // block pull-to-refresh / overscroll
        p.style.transform = `translateY(${dy}px)`
        p.style.transition = 'none'
      }
    }
    function onTouchEnd(e: TouchEvent) {
      if (!state.current.dragging) return
      state.current.dragging = false
      const dy = e.changedTouches[0].clientY - state.current.startY
      if (dy > CLOSE_THRESHOLD) {
        p.style.transform = ''
        p.style.transition = ''
        onCloseRef.current()
      } else {
        p.style.transform = ''
        p.style.transition = 'transform 0.25s ease'
        setTimeout(() => { p.style.transition = '' }, 260)
      }
    }

    handle.addEventListener('touchstart', onTouchStart, { passive: true })
    handle.addEventListener('touchmove', onTouchMove, { passive: false })  // must be non-passive for preventDefault
    handle.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      handle.removeEventListener('touchstart', onTouchStart)
      handle.removeEventListener('touchmove', onTouchMove)
      handle.removeEventListener('touchend', onTouchEnd)
    }
  }, [])  // stable refs — no deps needed

  const handleClick = useCallback(() => onCloseRef.current(), [])

  return { panelRef, handleRef, handleClick }
}
