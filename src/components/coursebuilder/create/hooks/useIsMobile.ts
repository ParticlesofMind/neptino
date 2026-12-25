"use client"

import { useCallback, useSyncExternalStore } from "react"

const MOBILE_BREAKPOINT = 768

/**
 * True while the window is narrower than `breakpoint` (768px unless given).
 * The server can't know the width and says false, which React corrects as soon as the page loads.
 */
export function useIsMobile(breakpoint = MOBILE_BREAKPOINT): boolean {
  const query = `(max-width: ${breakpoint - 1}px)`
  const subscribe = useCallback((onChange: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener("change", onChange)
    return () => list.removeEventListener("change", onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}
