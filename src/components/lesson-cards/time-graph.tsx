"use client"

import { useCallback } from "react"
import { formatAmount, type Model } from "./model"
import { linesOverTime, type Run } from "./run"
import { Surface, type Painters, type Pen } from "./surface"

const HEIGHT = 200
const EDGE = { top: 14, right: 14, bottom: 26, left: 12 }
const height = () => HEIGHT

/** One or two results drawn while time passes. */
export function TimeGraph({ model, run, painters }: { model: Model; run: Run; painters: Painters }) {
  const named = linesOverTime(model).flatMap((name) => [...model.results, ...model.changes].filter((entry) => entry.id === name))
  const { end, unit } = model.time ?? { end: 1, unit: "" }

  const draw = useCallback(({ context, width, ink, soft, font }: Pen) => {
    const { time, lines } = run.history
    let [low, high] = [0, 0]
    for (const line of lines) {
      for (const value of line) {
        if (value < low) low = value
        if (value > high) high = value
      }
    }
    high = Math.max(high, low + 1e-9)
    const toX = (value: number) => EDGE.left + (value / end) * (width - EDGE.left - EDGE.right)
    const toY = (value: number) => EDGE.top + (1 - (value - low) / (high - low)) * (HEIGHT - EDGE.top - EDGE.bottom)
    context.lineJoin = "round"
    context.lineCap = "round"
    context.strokeStyle = soft
    context.globalAlpha = 0.4
    context.lineWidth = 1
    context.beginPath()
    context.moveTo(EDGE.left, toY(0))
    context.lineTo(width - EDGE.right, toY(0))
    context.stroke()
    context.globalAlpha = 1
    lines.forEach((line, index) => {
      context.strokeStyle = index === 0 ? ink : soft
      context.fillStyle = context.strokeStyle
      context.lineWidth = 2.5
      context.setLineDash(index === 0 ? [] : [2, 6])
      context.beginPath()
      line.forEach((value, moment) => context.lineTo(toX(time[moment]), toY(value)))
      context.stroke()
      context.setLineDash([])
      context.beginPath()
      context.arc(toX(time[time.length - 1]), toY(line[line.length - 1]), 5, 0, Math.PI * 2)
      context.fill()
    })
    context.font = `13px ${font}`
    context.fillStyle = soft
    context.textAlign = "left"
    context.fillText("0", EDGE.left, HEIGHT - 6)
    context.textAlign = "right"
    context.fillText(formatAmount(end, unit), width - EDGE.right, HEIGHT - 6)
  }, [run, end, unit])

  if (named.length === 0) return null
  return (
    <figure>
      <figcaption className="flex flex-wrap gap-x-5 font-sans text-sm font-medium">
        {named.map(({ id, label }, index) => (
          <span key={id} className="inline-flex items-center gap-2">
            {named.length > 1 && <span aria-hidden className={index === 0 ? "w-5 border-t-2 border-foreground" : "w-5 border-t-2 border-dotted border-muted-foreground"} />}
            {label}
          </span>
        ))}
      </figcaption>
      <div className="mt-2"><Surface draw={draw} painters={painters} height={height} label={`${named.map(({ label }) => label).join(" and ")}, over time`} /></div>
    </figure>
  )
}
