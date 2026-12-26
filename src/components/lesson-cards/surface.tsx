"use client"

import { useEffect, useRef } from "react"
import { useNight } from "@/lib/use-night"

export type Pen = { context: CanvasRenderingContext2D; width: number; height: number; ink: string; soft: string; paper: string; font: string }
export type Painters = Set<() => void>

/** A sheet to draw on, as wide as its place. It draws when it appears or changes size, and whenever its painter is called. */
export function Surface({ draw, painters, height, label }: {
  draw: (pen: Pen) => void
  painters?: Painters
  /** From the width it gets. */
  height: (width: number) => number
  label: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const isNight = useNight()
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return
    const style = getComputedStyle(canvas)
    const [ink, soft, paper] = [style.color, style.getPropertyValue("--color-muted-foreground") || style.color, style.getPropertyValue("--color-background") || "#fff"]
    const font = style.fontFamily
    let [width, tall] = [0, 0]
    const paint = () => {
      if (width === 0) return
      context.clearRect(0, 0, width, tall)
      draw({ context, width, height: tall, ink, soft, paper, font })
    }
    const observer = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      tall = height(width)
      const sharpness = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * sharpness)
      canvas.height = Math.round(tall * sharpness)
      canvas.style.height = `${tall}px`
      context.setTransform(sharpness, 0, 0, sharpness, 0, 0)
      paint()
    })
    observer.observe(canvas)
    painters?.add(paint)
    return () => {
      observer.disconnect()
      painters?.delete(paint)
    }
  }, [draw, painters, height, isNight])
  return <canvas ref={ref} role="img" aria-label={label} className="block w-full font-sans text-foreground" />
}
