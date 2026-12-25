"use client"

import { useCallback, useSyncExternalStore } from "react"

const MOBILE_BREAKPOINT = 768

function useMedia(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener("change", onChange)
    return () => list.removeEventListener("change", onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

/**
 * True while the window is narrower than `breakpoint` (768px unless given).
 * The server can't know the width and says false, which React corrects as soon as the page loads.
 */
export function useIsMobile(breakpoint = MOBILE_BREAKPOINT): boolean {
  return useMedia(`(max-width: ${breakpoint - 1}px)`)
}

/** True where a finger does the pointing, also on a wide tablet: dragging cards between panels needs a mouse. */
export function useIsTouch(): boolean {
  return useMedia("(pointer: coarse)")
}
