"use client"

import { useEffect, useRef, useState } from "react"

/** True while the element is on screen or close to it, so heavy cards only run when someone can see them. */
export function useNearScreen<T extends Element>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "300px" })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, near] as const
}
