import { useRef, useCallback } from 'react'

const CLOSE_THRESHOLD = 80  // px drag-down to trigger close
const DAMPING = 0.5         // resistance factor while dragging

export function useDragToClose(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null)
  const state = useRef({ startY: 0, dragging: false })

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    state.current = { startY: e.touches[0].clientY, dragging: true }
  }, [])

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (!state.current.dragging || !panelRef.current) return
    const dy = (e.touches[0].clientY - state.current.startY) * DAMPING
    if (dy > 0) {
      panelRef.current.style.transform = `translateY(${dy}px)`
      panelRef.current.style.transition = 'none'
    }
  }, [])

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!state.current.dragging || !panelRef.current) return
    state.current.dragging = false
    const dy = e.changedTouches[0].clientY - state.current.startY
    if (dy > CLOSE_THRESHOLD) {
      onClose()
    } else {
      panelRef.current.style.transform = ''
      panelRef.current.style.transition = 'transform 0.25s ease'
      setTimeout(() => { if (panelRef.current) panelRef.current.style.transition = '' }, 260)
    }
  }, [onClose])

  return { panelRef, handleProps: { onTouchStart, onTouchMove, onTouchEnd } }
}
