"use client"

import type { ReactNode } from "react"
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react"
import { readString } from "@/lib/student-work/card-content"

/** What every viewer takes: the card's stored content, and nothing about who is looking. */
export type Content = Record<string, unknown>
export interface ViewerProps { content: Content }

/** The name of one thing inside a card, such as a place, a detail or a stop: always smaller than the card's own title. */
export const NAME_CLASS = "text-xl font-semibold leading-snug [overflow-wrap:anywhere] pages:text-[1.0625rem]!"
export const NOTE_CLASS = "text-[15px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]"
export const TEXT_CLASS = "whitespace-pre-wrap text-[17px] leading-relaxed [overflow-wrap:anywhere]"

export function records(value: unknown): Content[] {
  let list = value
  if (typeof list === "string") {
    try { list = JSON.parse(list) } catch { return [] }
  }
  return Array.isArray(list) ? list.filter((entry): entry is Content => typeof entry === "object" && entry !== null) : []
}

export function SafeLink({ url, children }: { url: string; children: string }) {
  if (!/^https?:/i.test(url)) return null
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-primary underline-offset-4 hover:underline">
      {children} <ExternalLink aria-hidden className="h-4 w-4" />
    </a>
  )
}

export function Caption({ content }: ViewerProps) {
  const caption = readString(content.caption)
  const attribution = readString(content.attribution)
  if (!caption && !attribution) return null
  return (
    <figcaption className="px-4 py-3.5 @2xl:flex @2xl:items-baseline @2xl:justify-between @2xl:gap-8 @2xl:px-6">
      {caption && <p className="max-w-[60ch] text-[15px] leading-relaxed [overflow-wrap:anywhere]">{caption}</p>}
      {attribution && <p className="mt-1 text-[13px] leading-snug text-muted-foreground [overflow-wrap:anywhere] @2xl:mt-0 @2xl:shrink-0">{attribution}</p>}
    </figcaption>
  )
}

const ROUND = "flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-foreground transition-[background-color,opacity] duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-35"

export function RoundButton({ label, ...props }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} className={ROUND} {...props} />
}

/** Back and forward through the parts of one card. */
export function Stepper({ index, count, onChange, noun }: { index: number; count: number; onChange: (index: number) => void; noun: string }) {
  if (count < 2) return null
  return (
    <div className="flex items-center gap-3">
      <RoundButton label={`Previous ${noun}`} disabled={index <= 0} onClick={() => onChange(index - 1)}><ArrowLeft aria-hidden className="h-5 w-5" /></RoundButton>
      <RoundButton label={`Next ${noun}`} disabled={index >= count - 1} onClick={() => onChange(index + 1)}><ArrowRight aria-hidden className="h-5 w-5" /></RoundButton>
      <span className="font-sans text-sm tabular-nums text-muted-foreground">{index < 0 ? count : `${index + 1} of ${count}`}</span>
    </div>
  )
}
