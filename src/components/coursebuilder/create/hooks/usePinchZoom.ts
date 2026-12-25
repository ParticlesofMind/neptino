"use client"

import { useEffect, type RefObject } from "react"
import { useCanvasStore } from "../store/canvasStore"

const spread = (touches: TouchList) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY)

/** Two fingers zoom the canvas and keep the point between them in place. One finger still scrolls. */
export function usePinchZoom(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    let start: { distance: number; zoom: number } | null = null

    const onStart = (event: TouchEvent) => {
      start = event.touches.length === 2
        ? { distance: spread(event.touches), zoom: useCanvasStore.getState().zoomLevel }
        : null
    }
    const onMove = (event: TouchEvent) => {
      if (!start || event.touches.length !== 2) return
      event.preventDefault()
      const { zoomLevel, setZoom } = useCanvasStore.getState()
      const box = el.getBoundingClientRect()
      const x = (event.touches[0].clientX + event.touches[1].clientX) / 2 - box.left
      const y = (event.touches[0].clientY + event.touches[1].clientY) / 2 - box.top
      setZoom(Math.max(100, start.zoom * (spread(event.touches) / start.distance)))
      const ratio = useCanvasStore.getState().zoomLevel / zoomLevel
      const left = (el.scrollLeft + x) * ratio - x
      const top = (el.scrollTop + y) * ratio - y
      requestAnimationFrame(() => el.scrollTo({ left, top }))
    }
    const onEnd = () => { start = null }

    el.addEventListener("touchstart", onStart, { passive: true })
    el.addEventListener("touchmove", onMove, { passive: false })
    el.addEventListener("touchend", onEnd)
    el.addEventListener("touchcancel", onEnd)
    return () => {
      el.removeEventListener("touchstart", onStart)
      el.removeEventListener("touchmove", onMove)
      el.removeEventListener("touchend", onEnd)
      el.removeEventListener("touchcancel", onEnd)
    }
  }, [enabled, ref])
}
