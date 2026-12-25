"use client"

import { useState, useEffect } from "react"

const MOBILE_BREAKPOINT = 768

const queryBelow = (width: number) => `(max-width: ${width - 1}px)`

function matchesBelow(width: number): boolean {
  return typeof window !== "undefined" && window.matchMedia(queryBelow(width)).matches
}

/**
 * Returns true when the viewport is narrower than `breakpoint` (768px unless given).
 * Updates reactively on window resize using matchMedia.
 * Safe for SSR — returns false on first render.
 */
export function useIsMobile(breakpoint = MOBILE_BREAKPOINT): boolean {
  const [isMobile, setIsMobile] = useState(() => matchesBelow(breakpoint))

  useEffect(() => {
    const mql = window.matchMedia(queryBelow(breakpoint))
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mql.addEventListener("change", handler)
    return () => mql.removeEventListener("change", handler)
  }, [breakpoint])

  return isMobile
}
