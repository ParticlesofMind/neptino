import { useEffect, useLayoutEffect, useRef } from "react"

/**
 * Autosave: runs `callback` once it has stopped changing for `delayMs`.
 *
 * `callback` must be memoised on the data it saves. If the component unmounts
 * with a save still waiting, the save runs immediately instead of being lost.
 */
export function useDebouncedChangeSave(
  callback: () => void | Promise<void>,
  delayMs = 800,
  enabled = true,
) {
  const isFirstRun = useRef(true)
  const pendingRef = useRef<(() => void | Promise<void>) | null>(null)

  useEffect(() => {
    if (!enabled) return
    if (isFirstRun.current) {
      isFirstRun.current = false
      return
    }
    pendingRef.current = callback
    const timer = setTimeout(() => {
      if (pendingRef.current !== callback) return
      pendingRef.current = null
      void callback()
    }, delayMs)
    return () => clearTimeout(timer)
  }, [callback, delayMs, enabled])

  // A layout effect, so its cleanup runs before the next section reads the cache.
  // The app closes the page without unmounting it, so a hidden page saves at once too.
  useLayoutEffect(() => {
    const flush = () => {
      const pending = pendingRef.current
      pendingRef.current = null
      if (pending) void pending()
    }
    const onHide = () => { if (document.visibilityState === "hidden") flush() }
    document.addEventListener("visibilitychange", onHide)
    return () => {
      document.removeEventListener("visibilitychange", onHide)
      flush()
    }
  }, [])
}
