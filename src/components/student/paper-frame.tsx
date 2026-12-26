"use client"

import { useEffect, useRef } from "react"

/** How far a box runs above the top of the screen, as a share of its height. */
interface Place { box: Element; share: number }

/**
 * Two things a sheet of paper needs on an iPhone. Text that scrolls on never shows around the camera:
 * the strip there takes the colour of the box behind it. And a phone that is turned stays at the same box.
 */
export function PaperFrame() {
  const strip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let place: Place | null = null
    let width = window.innerWidth
    let frame = 0

    const boxes = () => [...document.querySelectorAll(".boxes :is(.take, .put)")]

    const paint = () => {
      frame = 0
      const cover = strip.current
      if (!cover) return
      const height = cover.offsetHeight
      // From top to bottom: the sheet itself, and each box that reaches the strip.
      const stops = ["var(--color-background) 0px"]
      let colour = "var(--color-background)"
      for (const box of boxes()) {
        const { top, bottom } = box.getBoundingClientRect()
        if (bottom <= 0 || top >= height) continue
        const from = Math.max(0, top)
        const next = box.classList.contains("edge") ? "transparent" : getComputedStyle(box).backgroundColor
        stops.push(`${colour} ${from}px`, `${next} ${from}px`)
        colour = next
      }
      cover.style.background = `linear-gradient(to bottom, ${[...stops, `${colour} 100%`].join(", ")})`
    }

    const remember = () => {
      // While the phone turns, the page moves by itself. That is not where the student went.
      if (window.innerWidth !== width) return
      const line = window.innerHeight * 0.4
      const box = boxes().findLast((entry) => entry.getBoundingClientRect().top <= line)
      const rect = box?.getBoundingClientRect()
      place = box && rect ? { box, share: Math.max(0, -rect.top / rect.height) } : null
    }

    const onScroll = () => {
      remember()
      frame ||= requestAnimationFrame(paint)
    }

    const onResize = () => {
      if (window.innerWidth !== width) {
        width = window.innerWidth
        if (place?.box.isConnected) {
          const { top, height } = place.box.getBoundingClientRect()
          window.scrollTo({ top: window.scrollY + top + height * place.share, behavior: "instant" })
        } else window.scrollTo({ top: 0, behavior: "instant" })
      }
      frame ||= requestAnimationFrame(paint)
    }

    paint()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    // The strip copies the boxes' colours, so it has to be painted again when day turns to night.
    const night = window.matchMedia("(prefers-color-scheme: dark)")
    const onNight = () => { frame ||= requestAnimationFrame(paint) }
    night.addEventListener("change", onNight)
    return () => {
      night.removeEventListener("change", onNight)
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
    }
  }, [])

  return <div ref={strip} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-20 h-[env(safe-area-inset-top,0px)]" />
}
