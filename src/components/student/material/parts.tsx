"use client"

import type { ReactNode } from "react"
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react"
import { readString } from "@/lib/student-work/card-content"

/** What every viewer takes: the card's stored content, and nothing about who is looking. */
export type Content = Record<string, unknown>
export interface ViewerProps { content: Content }

/** The name of one thing inside a card, such as a place, a detail or a stop: always smaller than the card's own title. */
export const NAME_CLASS = "text-[1.05em] font-semibold leading-snug [overflow-wrap:anywhere]"
export const NOTE_CLASS = "font-sans text-[0.85em] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]"
export const TEXT_CLASS = "whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]"
/** Folio's caption: the words under a picture, in the serif. */
export const CAPTION_CLASS = "max-w-[60ch] text-[0.95em] leading-relaxed [overflow-wrap:anywhere]"
/** Who made it and where it comes from, in the sans, quiet. */
export const CREDIT_CLASS = "font-sans text-[0.8em] leading-snug text-muted-foreground [overflow-wrap:anywhere]"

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
    <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-1.5 font-sans text-[0.9em] underline decoration-border underline-offset-4 hover:decoration-foreground">
      {children} <ExternalLink aria-hidden className="h-4 w-4" />
    </a>
  )
}

export function Caption({ content }: ViewerProps) {
  const caption = readString(content.caption)
  const attribution = readString(content.attribution)
  if (!caption && !attribution) return null
  return (
    <figcaption className="grid gap-1 pt-3 pages:pt-2">
      {caption && <p className={CAPTION_CLASS}>{caption}</p>}
      {attribution && <p className={CREDIT_CLASS}>{attribution}</p>}
    </figcaption>
  )
}

const ROUND = "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-foreground bg-transparent text-foreground transition-[background-color,color,opacity] duration-150 hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground"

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
      <span className="font-sans text-[0.85em] tabular-nums text-muted-foreground">{index < 0 ? count : `${index + 1} of ${count}`}</span>
    </div>
  )
}
