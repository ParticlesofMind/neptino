"use client"

import { useEffect, useRef, useState } from "react"
import { readString } from "@/lib/student-work/card-content"
import { records, Stepper, type ViewerProps } from "./parts"

/** The first year in a date as someone would write it, such as "26 April 1564" or "300 BC". */
export function yearOf(date: string): number | null {
  const match = /(\d{1,4})\s*(bce?\b)/i.exec(date) ?? /\b(\d{3,4})\b/.exec(date)
  if (!match) return null
  return match[2] ? -Number(match[1]) : Number(match[1])
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

/** Where each event sits, from 0 to 1. True to the calendar when every date has a year, evenly spread when not. */
export function eventPositions(dates: string[]): number[] {
  const even = dates.map((_, index) => (dates.length > 1 ? index / (dates.length - 1) : 0))
  const times = dates.map((date) => {
    const year = yearOf(date)
    const month = MONTHS.findIndex((name) => new RegExp(`\\b${name}`, "i").test(date))
    return year === null ? null : year + (month < 0 ? 0 : month / 12)
  })
  if (times.some((time) => time === null)) return even
  const [first, last] = [Math.min(...(times as number[])), Math.max(...(times as number[]))]
  return last > first ? (times as number[]).map((time) => (time - first) / (last - first)) : even
}

/** One moment at a time, above a line where the gaps between events are as long as they really were. */
export function Timeline({ content }: ViewerProps) {
  const events = records(content.events).map((event) => ({
    date: readString(event.date),
    label: readString(event.label),
    description: readString(event.description),
    image: readString(event.image),
    alt: readString(event.alt),
  }))
  const [index, setIndex] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const event = events[index]
  const positions = eventPositions(events.map(({ date }) => date))

  useEffect(() => {
    const line = track.current
    const dot = line?.querySelector<HTMLElement>(`[data-event="${index}"]`)
    if (line && dot) line.scrollTo({ left: dot.offsetLeft - line.clientWidth / 2, behavior: "smooth" })
  }, [index])

  if (!event) return null
  const year = yearOf(event.date)
  /** Names of moments, such as "Before the war", need more room than a year does. One size for the whole line. */
  const isWords = events.some(({ date }) => yearOf(date) === null && date.length > 5)
  const passed = index > 0 && year !== null ? year - (yearOf(events[index - 1]!.date) ?? year) : 0
  // Wide enough that two dots can always be told apart, and close dates share a little of the space.
  const width = Math.max(100, events.length * 12)
  const spread = positions.map((at, order) => at * 0.7 + (events.length > 1 ? order / (events.length - 1) : 0) * 0.3)

  return (
    <div className="@container ink stage">
      <div className={event.image ? "@3xl:grid @3xl:grid-cols-2" : ""}>
        {event.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={event.image} src={event.image} alt={event.alt || event.label} className="aspect-[4/3] w-full animate-fade-in object-cover @3xl:aspect-auto @3xl:h-full @3xl:max-h-[34rem]" />
        )}
        <div className={`flex flex-col justify-end px-4 pb-6 pt-7 @2xl:px-8 @2xl:pt-10 ${event.image ? "min-h-64 @3xl:min-h-[28rem]" : "min-h-72 @3xl:min-h-80"}`}>
          <div key={index} aria-live="polite" className={`animate-fade-up ${event.image ? "" : "@3xl:grid @3xl:grid-cols-2 @3xl:items-end @3xl:gap-10"}`}>
            <div>
            <p className="font-sans text-sm font-medium text-muted-foreground">{passed > 1 ? `${passed} years later` : " "}</p>
            <p className={`mt-1 font-bold tracking-[-0.045em] tabular-nums ${isWords ? "text-[clamp(2.5rem,8cqi,5rem)] leading-[0.95] [overflow-wrap:anywhere]" : "text-[clamp(3.75rem,19cqi,12rem)] leading-[0.85]"}`}>{year === null ? event.date : year < 0 ? `${-year} BC` : year}</p>
            </div>
            <div>
            <p className="mt-4 max-w-[24ch] text-2xl font-semibold leading-tight [overflow-wrap:anywhere] @2xl:text-[1.75rem]">{event.label}</p>
            {year !== null && event.date.trim() !== String(year) && <p className="mt-1.5 font-sans text-[15px] text-primary">{event.date}</p>}
            {event.description && <p className="mt-3 max-w-[52ch] text-[17px] leading-relaxed text-muted-foreground">{event.description}</p>}
            </div>
          </div>
        </div>
      </div>
      <div ref={track} className="no-scrollbar relative overflow-x-auto border-t border-border">
        <div className="relative mx-8 h-20" style={{ width: `max(calc(100% - 4rem), ${width * 0.42}rem / 1.6)` }}>
          <span aria-hidden className="absolute left-0 right-0 top-1/2 h-px bg-border" />
          <span aria-hidden className="absolute left-0 top-1/2 h-0.5 -translate-y-1/2 bg-primary transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ width: `${spread[index]! * 100}%` }} />
          {events.map((entry, order) => (
            <button
              key={order}
              type="button"
              data-event={order}
              aria-label={`${entry.date}: ${entry.label}`}
              aria-current={order === index}
              onClick={() => setIndex(order)}
              className="absolute top-1/2 flex h-11 w-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
              style={{ left: `${spread[order]! * 100}%` }}
            >
              <span className={`rounded-full transition-all duration-300 ${order === index ? "h-5 w-5 bg-foreground" : order < index ? "h-3 w-3 bg-primary" : "h-3 w-3 border-2 border-muted-foreground bg-background"}`} />
            </button>
          ))}
        </div>
      </div>
      <div className="px-4 pb-5 @2xl:px-8"><Stepper index={index} count={events.length} onChange={setIndex} noun="event" /></div>
    </div>
  )
}
