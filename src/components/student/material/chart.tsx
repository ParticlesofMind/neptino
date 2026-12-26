"use client"

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react"
import { readString } from "@/lib/student-work/card-content"
import { chartData, formatNumber, niceScale, type ChartData } from "./chart-data"
import { type ViewerProps } from "./parts"
import { useInView } from "./use-in-view"

/** Checked for colour blindness and contrast on a light card. Always used in this order. */
const SERIES = ["var(--color-foreground)", "#b5542e", "#5a7d6e", "#8a7a9e"]
const GROW = "transition-[width] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"

function Legend({ names }: { names: string[] }) {
  if (names.length < 2) return null
  return (
    <ul className="mb-5 flex flex-wrap gap-x-5 gap-y-1.5">
      {names.map((name, index) => (
        <li key={name} className="flex items-center gap-2 font-sans text-[0.85em]"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES[index] }} />{name}</li>
      ))}
    </ul>
  )
}

/** Bars side by side. With `predict`, the reader guesses the longest one before any bar shows. */
function Bars({ data, drawn, predict, guess, onGuess }: { data: ChartData; drawn: boolean; predict: boolean; guess: number | null; onGuess: (row: number) => void }) {
  const { labels, series } = data
  const all = series.flatMap(({ values }) => values)
  const top = Math.max(...all, 0)
  const bottom = Math.min(...all, 0)
  const span = top - bottom || 1
  const hidden = predict && guess === null
  const best = series[0]!.values.indexOf(Math.max(...series[0]!.values))

  return (
    <>
      {predict && (
        <p aria-live="polite" className="mb-5 italic leading-snug">
          {guess === null ? "Which one do you think is the largest? Tap your guess." : guess === best ? `You guessed it: ${labels[best]}.` : `You guessed ${labels[guess]}. It is ${labels[best]}.`}
        </p>
      )}
      <ul className="space-y-3.5">
        {labels.map((label, row) => {
          const bars = series.map(({ name, values }, index) => {
            const value = values[row] ?? 0
            return (
              <span key={name} className="flex h-7 items-center gap-2.5">
                <span className="relative h-full min-w-0 flex-1">
                  <span
                    className={`absolute inset-y-0 rounded-r-[4px] ${GROW}`}
                    style={{ left: `${((Math.min(value, 0) - bottom) / span) * 100}%`, width: drawn && !hidden ? `${(Math.abs(value) / span) * 100}%` : 0, background: SERIES[index], transitionDelay: `${row * 60}ms` }}
                  />
                </span>
                <span className={`w-14 shrink-0 text-right font-sans text-[0.85em] tabular-nums transition-opacity duration-500 ${hidden ? "opacity-0" : ""}`} aria-hidden={hidden}>{hidden ? "" : formatNumber(value)}</span>
              </span>
            )
          })
          const name = (
            <span className="block pb-1 text-base leading-snug [overflow-wrap:anywhere] @2xl:pb-0 @2xl:text-right">
              {label}{guess === row && <span className="text-muted-foreground"> (your guess)</span>}
            </span>
          )
          const className = "block w-full text-left @2xl:grid @2xl:grid-cols-[minmax(6rem,14rem)_1fr] @2xl:items-center @2xl:gap-5"
          return (
            <li key={`${label}-${row}`}>
              {hidden ? (
                <button type="button" onClick={() => onGuess(row)} className={`${className} -mx-3 min-h-14 w-[calc(100%+1.5rem)] cursor-pointer rounded-[4px] px-3 hover:bg-surface focus-visible:outline-2 focus-visible:outline-primary`}>
                  {name}<span className="block h-7 rounded-[2px] border border-dashed border-muted-foreground" />
                </button>
              ) : <div className={className}>{name}<span className="block space-y-0.5">{bars}</span></div>}
            </li>
          )
        })}
      </ul>
    </>
  )
}

const KINDS = new Set(["bar", "line", "area", "scatter", "pie"])
const VIEW = { width: 760, height: 360, left: 54, right: 14, top: 14, bottom: 34 }

/** Lines, areas or points, with a guide that follows the finger, the mouse or the arrow keys. */
function Plot({ data, kind, drawn, yLabel }: { data: ChartData; kind: "line" | "area" | "scatter"; drawn: boolean; yLabel: string }) {
  const clip = useId()
  const [at, setAt] = useState<number | null>(null)
  const { labels, series } = data
  const { ticks, low, high } = niceScale(series.flatMap(({ values }) => values))
  const numeric = labels.map(Number)
  const isScale = labels.length > 1 && labels.every((label) => label.trim() !== "" && Number.isFinite(Number(label)))
  const [first, last] = [Math.min(...numeric), Math.max(...numeric)]
  const share = (index: number) => (isScale && last > first ? (numeric[index]! - first) / (last - first) : labels.length > 1 ? index / (labels.length - 1) : 0.5)
  const x = (index: number) => VIEW.left + share(index) * (VIEW.width - VIEW.left - VIEW.right)
  const y = (value: number) => VIEW.top + (1 - (value - low) / (high - low)) * (VIEW.height - VIEW.top - VIEW.bottom)
  const every = Math.ceil(labels.length / 7)

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const target = ((event.clientX - box.left) / box.width) * VIEW.width
    setAt(labels.reduce((near, _, index) => (Math.abs(x(index) - target) < Math.abs(x(near) - target) ? index : near), 0))
  }
  const step = (event: KeyboardEvent) => {
    const change = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    if (!change) return
    event.preventDefault()
    setAt((now) => Math.min(labels.length - 1, Math.max(0, (now ?? (change > 0 ? -1 : labels.length)) + change)))
  }

  return (
    <div>
      <p aria-live="polite" className="mb-2 min-h-12 font-sans text-[0.9em] leading-snug">
        {at === null ? <span className="text-muted-foreground">{yLabel || "Touch the chart to read a value."}</span> : (
          <>
            <span className="font-semibold">{labels[at]}</span>
            {series.map(({ name, values }, index) => (
              <span key={name} className="ml-4 inline-flex items-center gap-1.5 tabular-nums">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES[index] }} />{series.length > 1 ? `${name} ` : ""}{formatNumber(values[at] ?? 0)}
              </span>
            ))}
          </>
        )}
      </p>
      <svg
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        role="img"
        aria-label={`Chart of ${series.map(({ name }) => name).join(", ")}. Use the left and right arrow keys to read values.`}
        tabIndex={0}
        className="block w-full touch-pan-y select-none overflow-visible focus-visible:outline-2 focus-visible:outline-primary"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={(event) => { if (event.pointerType === "mouse") setAt(null) }}
        onKeyDown={step}
      >
        <clipPath id={clip}><rect x={0} y={0} height={VIEW.height} width={VIEW.width} className="origin-left transition-transform duration-1500 ease-out" style={{ transform: drawn ? "none" : "scaleX(0)" }} /></clipPath>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={VIEW.left} x2={VIEW.width - VIEW.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-border)" />
            <text x={VIEW.left - 10} y={y(tick) + 5} textAnchor="end" className="fill-muted-foreground text-[15px] tabular-nums @max-xl:text-[22px] @max-md:text-[27px]">{formatNumber(tick)}</text>
          </g>
        ))}
        {labels.map((label, index) => (index % every === 0 ? (
          <text key={index} x={x(index)} y={VIEW.height - 6} textAnchor={index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle"} className={`fill-muted-foreground text-[15px] tabular-nums @max-xl:text-[22px] @max-md:text-[27px] ${index % (every * 2) ? "@max-xl:hidden" : ""}`}>{label}</text>
        ) : null))}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={VIEW.top} y2={VIEW.height - VIEW.bottom} stroke="var(--color-muted-foreground)" />}
        <g clipPath={`url(#${clip})`}>
          {series.map(({ name, values }, index) => {
            const path = values.map((value, order) => `${order ? "L" : "M"}${x(order)},${y(value)}`).join("")
            return (
              <g key={name}>
                {kind === "area" && <path d={`${path}L${x(values.length - 1)},${y(Math.max(low, 0))}L${x(0)},${y(Math.max(low, 0))}Z`} fill={SERIES[index]} opacity={0.14} />}
                {kind !== "scatter" && <path d={path} fill="none" stroke={SERIES[index]} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />}
                {values.map((value, order) => (kind === "scatter" || order === at ? (
                  <circle key={order} cx={x(order)} cy={y(value)} r={order === at ? 7 : 5.5} fill={SERIES[index]} stroke="var(--color-surface)" strokeWidth={2} />
                ) : null))}
              </g>
            )
          })}
        </g>
      </svg>
    </div>
  )
}

/** Parts of a whole: one bar cut into its shares, and a list that names them. */
function Shares({ data, drawn }: { data: ChartData; drawn: boolean }) {
  const parts = data.labels.map((label, index) => ({ label, value: Math.max(0, data.series[0]!.values[index] ?? 0) })).sort((a, b) => b.value - a.value)
  const total = parts.reduce((sum, { value }) => sum + value, 0) || 1
  return (
    <ol className="space-y-4">
      {parts.map(({ label, value }, index) => (
        <li key={`${label}-${index}`}>
          <span className="flex items-baseline justify-between gap-4">
            <span className="text-base [overflow-wrap:anywhere]">{label}</span>
            <span className="text-2xl font-semibold tabular-nums">{Math.round((value / total) * 100)}%</span>
          </span>
          <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-[4px] bg-border">
            <span className={`block h-full rounded-[4px] ${GROW}`} style={{ width: drawn ? `${(value / total) * 100}%` : 0, background: SERIES[0], transitionDelay: `${index * 80}ms` }} />
          </span>
        </li>
      ))}
    </ol>
  )
}

export function Chart({ content }: ViewerProps) {
  const { ref, seen } = useInView<HTMLElement>("0px 0px -25% 0px")
  const [guess, setGuess] = useState<number | null>(null)
  const data = chartData(content)
  const kind = readString(content.chartType, "bar")
  const source = readString(content.source)
  const takeaway = readString(content.caption)
  if (!data) return null
  const asks = content.predict === true && (kind === "bar" || !KINDS.has(kind))
  const guessing = asks && guess === null
  return (
    <figure ref={ref} className="@container border-t border-foreground pt-4">
      {kind !== "pie" && <Legend names={data.series.map(({ name }) => name)} />}
      {kind === "pie" ? <Shares data={data} drawn={seen} />
        : kind === "line" || kind === "area" || kind === "scatter" ? <Plot data={data} kind={kind} drawn={seen} yLabel={readString(content.yLabel)} />
          : <Bars data={data} drawn={seen} predict={asks} guess={guess} onGuess={setGuess} />}
      {!guessing && (takeaway || source) && (
        <figcaption className="mt-6 border-t border-border pt-4">
          {takeaway && <p className="max-w-[60ch] text-[0.95em] leading-relaxed">{takeaway}</p>}
          {source && <p className="mt-1 font-sans text-[0.8em] text-muted-foreground">Source: {source}</p>}
        </figcaption>
      )}
      {!guessing && <details className="mt-3">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center font-sans text-[0.85em] underline decoration-border underline-offset-4 hover:decoration-foreground">Show the numbers</summary>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="The numbers in this chart">
          <table className="text-left font-sans text-[0.85em] tabular-nums">
            <thead><tr><th scope="col" className="py-1.5 pr-6 font-medium text-muted-foreground">{data.labelName || "Label"}</th>{data.series.map(({ name }) => <th key={name} scope="col" className="py-1.5 pr-6 font-medium text-muted-foreground">{name}</th>)}</tr></thead>
            <tbody>{data.labels.map((label, row) => <tr key={row} className="border-t border-border"><th scope="row" className="py-1.5 pr-6 font-normal">{label}</th>{data.series.map(({ name, values }) => <td key={name} className="py-1.5 pr-6">{formatNumber(values[row] ?? 0)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>}
    </figure>
  )
}
