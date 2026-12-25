import { useEffect, useRef, useState } from "react"
import { inApp } from "@/lib/app/host"
import { readSelection, selectWordAt, type Pointed } from "./selection"

const HOLD_MS = 500
const SETTLE_MS = 350
const MOVE_LIMIT = 6

const same = (one: Pointed | null, two: Pointed | null) => one?.text === two?.text && one?.sentence === two?.sentence

/**
 * Follows what the student points at. Holding a word calls `onHold` at once; highlighted text is returned,
 * for the student to decide. In the iPhone app both belong to the phone's own menu, which calls Atlas itself.
 */
export function usePointing(isOn: boolean, onHold: (pointed: Pointed) => void): { pointed: Pointed | null; isTouch: boolean } {
  const [state, setState] = useState<{ pointed: Pointed | null; isTouch: boolean }>({ pointed: null, isTouch: false })
  const latest = useRef(onHold)
  useEffect(() => { latest.current = onHold })

  useEffect(() => {
    if (!isOn || inApp()) return
    let settle: ReturnType<typeof setTimeout> | undefined
    let hold: ReturnType<typeof setTimeout> | undefined
    let start = { x: 0, y: 0 }
    let isTouch = false
    let isDown = false
    let last: Pointed | null = null

    const read = () => {
      // With a mouse the highlight is finished when the button comes up.
      if (isDown && !isTouch) return
      const pointed = readSelection()
      if (same(pointed, last)) return
      last = pointed
      setState({ pointed, isTouch })
      // A finger can only select a single word by holding it.
      if (pointed && isTouch && !pointed.isMine && !/\s/.test(pointed.text)) latest.current(pointed)
    }
    const changed = () => {
      clearTimeout(settle)
      settle = setTimeout(read, SETTLE_MS)
    }
    const swallowClick = (event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
    }
    const down = (event: PointerEvent) => {
      isTouch = event.pointerType === "touch"
      isDown = true
      clearTimeout(hold)
      const target = event.target as Element
      if (isTouch || event.button !== 0 || !target.closest("main") || target.closest("[data-atlas], input, textarea, select, canvas, [contenteditable=true]")) return
      start = { x: event.clientX, y: event.clientY }
      hold = setTimeout(() => {
        if (!selectWordAt(start.x, start.y)) return
        const pointed = readSelection()
        if (!pointed) return
        last = pointed
        setState({ pointed, isTouch: false })
        latest.current(pointed)
        // A held word on a button is a question about it, not a press.
        window.addEventListener("click", swallowClick, { capture: true, once: true })
        window.addEventListener("pointerup", () => setTimeout(() => window.removeEventListener("click", swallowClick, { capture: true }), 50), { once: true })
      }, HOLD_MS)
    }
    const move = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_LIMIT) clearTimeout(hold)
    }
    const up = () => {
      isDown = false
      clearTimeout(hold)
      changed()
    }
    document.addEventListener("selectionchange", changed)
    window.addEventListener("pointerdown", down)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    return () => {
      clearTimeout(settle)
      clearTimeout(hold)
      document.removeEventListener("selectionchange", changed)
      window.removeEventListener("pointerdown", down)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
    }
  }, [isOn])

  return state
}
