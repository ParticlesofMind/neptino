"use client"

import { useEffect, useRef, useState } from "react"
import { formatAmount } from "./model"

const HEIGHT = 220
const EDGE = { top: 16, right: 16, bottom: 30, left: 12 }

type Axis = { label: string; unit: string; decimals: number }

/** How one result changes with one slider, and where the student is now. */
export function ModelGraph({ points, current, x, y }: { points: { x: number; y: number }[]; current: { x: number; y: number }; x: Axis; y: Axis }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const drawable = points.filter((point) => Number.isFinite(point.y))
  const heights = [...drawable.map((point) => point.y), 0, ...(Number.isFinite(current.y) ? [current.y] : [])]
  const low = Math.min(...heights)
  const high = Math.max(...heights, low + 1e-9)
  const [first, last] = [points[0]?.x ?? 0, points.at(-1)?.x ?? 1]
  const toX = (value: number) => EDGE.left + ((value - first) / (last - first || 1)) * (width - EDGE.left - EDGE.right)
  const toY = (value: number) => EDGE.top + (1 - (value - low) / (high - low)) * (HEIGHT - EDGE.top - EDGE.bottom)
  const line = drawable.map((point, index) => `${index ? "L" : "M"}${toX(point.x).toFixed(1)} ${toY(point.y).toFixed(1)}`).join("")
  const here = formatAmount(current.y, y.unit, y.decimals)
  const labelRight = toX(current.x) > width / 2

  return (
    <figure>
      <figcaption className="font-sans text-sm font-medium">{y.label}, by {x.label.charAt(0).toLowerCase() + x.label.slice(1)}</figcaption>
      <div ref={ref} className="mt-2" style={{ height: HEIGHT }}>
        {width > 0 && drawable.length > 1 && (
          <svg width={width} height={HEIGHT} role="img" aria-label={`${y.label} is ${here} when ${x.label} is ${formatAmount(current.x, x.unit, x.decimals)}`} className="block font-sans">
            <line x1={EDGE.left} x2={width - EDGE.right} y1={toY(0)} y2={toY(0)} className="stroke-foreground/25" />
            <path d={line} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-primary" />
            {Number.isFinite(current.y) && (
              <>
                <line x1={toX(current.x)} x2={toX(current.x)} y1={toY(current.y)} y2={toY(0)} strokeDasharray="3 4" className="stroke-primary/60" />
                <circle cx={toX(current.x)} cy={toY(current.y)} r={7} strokeWidth={3} className="fill-primary stroke-background" />
                <text
                  x={toX(current.x) + (labelRight ? -12 : 12)}
                  y={Math.max(14, toY(current.y) - 10)}
                  textAnchor={labelRight ? "end" : "start"}
                  strokeWidth={4}
                  paintOrder="stroke"
                  className="fill-foreground stroke-background text-sm font-semibold"
                >
                  {here}
                </text>
              </>
            )}
            <text x={EDGE.left} y={HEIGHT - 6} className="fill-muted-foreground text-[13px]">{formatAmount(first, x.unit, x.decimals)}</text>
            <text x={width - EDGE.right} y={HEIGHT - 6} textAnchor="end" className="fill-muted-foreground text-[13px]">{formatAmount(last, x.unit, x.decimals)}</text>
          </svg>
        )}
      </div>
    </figure>
  )
}
