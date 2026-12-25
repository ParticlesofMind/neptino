"use client"

import { useEffect, useRef, useState } from "react"

/** True from the first time the element comes into view. */
export function useInView<T extends Element>(margin = "0px 0px -12% 0px") {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!ref.current || seen) return
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) setSeen(true) }, { rootMargin: margin })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [margin, seen])
  return { ref, seen }
}
