"use client"

import { useState } from "react"
import { Undo2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { parsePairs } from "@/lib/student-work/card-content"
import { blankParts, currentOrder, matchChoices, matchTerms, orderItems, placedOrder } from "@/lib/student-work/response"
import { Mark } from "./mark"
import type { ActivityProps } from "./activity-props"

const TILE = "w-full cursor-pointer rounded-xl border-2 border-border bg-background px-4 py-3.5 text-left text-lg leading-snug [overflow-wrap:anywhere] transition-[border-color,transform] duration-150 hover:border-foreground/40 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
const NUMBER = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-sans text-base font-semibold tabular-nums"

/** Build a sequence by tapping what comes next. Tap something already placed to take it back. */
export function Order({ card, response, onChange, readOnly, marks }: ActivityProps) {
  if (readOnly) {
    return (
      <>
        <ol className="space-y-2">
          {currentOrder(card, response).map((item, index) => (
            <li key={`${item}-${index}`} className="flex min-h-14 items-center gap-3.5 rounded-xl bg-background px-3.5 py-2.5">
              <span aria-hidden className={`${NUMBER} bg-muted`}>{index + 1}</span>
              <span className="min-w-0 flex-1 text-lg leading-snug [overflow-wrap:anywhere]">{item}</span>
              {marks && <Mark correct={marks[index] ?? false} />}
            </li>
          ))}
        </ol>
        {marks?.includes(false) && (
          <div className="mt-6">
            <p className="font-sans text-[15px] text-muted-foreground">The right order</p>
            <ol className="mt-2 list-decimal space-y-1 pl-6 text-lg leading-snug">{orderItems(card).map((item, index) => <li key={index}>{item}</li>)}</ol>
          </div>
        )}
      </>
    )
  }

  const placed = placedOrder(card, response)
  const waiting = currentOrder(card, response).slice(placed.length)
  return (
    <div className="grid gap-6 @3xl:grid-cols-2 @3xl:gap-10">
      <ol aria-label="Your order" className="space-y-2">
        {[...placed, ...waiting.map(() => null)].map((item, index) => (
          <li key={index} className={`min-h-14 items-center gap-3 ${index > placed.length ? "hidden @3xl:flex" : "flex"}`}>
            <span aria-hidden className={`${NUMBER} transition-colors ${item !== null ? "bg-foreground text-background" : index === placed.length ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{index + 1}</span>
            {item !== null ? (
              <button type="button" aria-label={`Take back ${item}`} onClick={() => onChange({ order: placed.filter((_, at) => at !== index) })} className={`${TILE} flex animate-fade-up items-center justify-between gap-3`}>
                <span className="min-w-0">{item}</span><Undo2 aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            ) : (
              <span className={`min-h-14 flex-1 rounded-xl border-2 border-dashed ${index === placed.length ? "border-primary" : "border-border"}`} />
            )}
          </li>
        ))}
      </ol>
      {waiting.length > 0 && (
        <div>
          <p aria-live="polite" className="mb-2.5 font-sans text-[15px] text-muted-foreground">{placed.length === 0 ? "Tap what comes first." : "And then?"}</p>
          <div className="space-y-2">
            {waiting.map((item, index) => <button key={`${item}-${index}`} type="button" onClick={() => onChange({ order: [...placed, item] })} className={TILE}>{item}</button>)}
          </div>
        </div>
      )}
    </div>
  )
}

/** One statement at a time: read it, tap where it belongs, and the next one comes up. */
export function Match({ card, response, onChange, readOnly, marks }: ActivityProps) {
  const choices = matchChoices(card.content)
  const terms = matchTerms(card.content)
  const answers = parsePairs(card.content.pairs)
  const given = (term: string) => response.matches?.[term] ?? ""
  const [opened, setOpened] = useState<number | null>(null)
  const nextOpen = terms.findIndex((term) => !given(term))
  const current = opened ?? nextOpen
  const term = terms[current]

  if (readOnly) {
    return (
      <ul className="divide-y divide-border">
        {terms.map((entry, index) => (
          <li key={`${entry}-${index}`} className="grid gap-1 py-4 @2xl:grid-cols-2 @2xl:gap-8">
            <span className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{entry}</span>
            <span className="flex items-start justify-between gap-3 text-lg leading-snug">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {given(entry) || "No answer"}
                {marks?.[index] === false && <span className="mt-1 block text-base text-[#2e6b4a] paper:text-foreground">Answer: {answers[index]?.match}</span>}
              </span>
              {marks && <Mark correct={marks[index] ?? false} />}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  // A few groups to sort into can be used again and again. Otherwise each match belongs to one term.
  const isSorting = choices.length < terms.length
  const taken = new Set(isSorting ? [] : terms.filter((entry) => entry !== term).map(given))
  const place = (choice: string) => {
    if (term === undefined) return
    onChange({ matches: { ...response.matches, [term]: choice } })
    setOpened(null)
  }
  return (
    <div>
      {term !== undefined && (
        <div>
          <p className="font-sans text-[15px] tabular-nums text-muted-foreground">{current + 1} of {terms.length}</p>
          <p key={term} aria-live="polite" className="mt-1.5 flex min-h-24 pages:min-h-0! pages:py-3! pages:text-2xl! max-w-[26ch] animate-fade-up items-center text-[clamp(1.5rem,5.4cqi,2.25rem)] font-bold leading-[1.15] tracking-[-0.02em] [overflow-wrap:anywhere]">{term}</p>
          <div role="group" aria-label={`Where does "${term}" belong?`} className={`mt-4 grid gap-2.5 ${isSorting && choices.length <= 3 ? choices.length === 2 ? "grid-cols-2" : "@2xl:grid-cols-3" : "@2xl:grid-cols-2"}`}>
            {choices.map((choice) => (
              <button key={choice} type="button" aria-pressed={given(term) === choice} onClick={() => place(choice)} className={`${TILE} ${isSorting && choices.length <= 3 ? "min-h-20 text-center font-semibold" : ""} ${given(term) === choice ? "border-foreground" : ""} ${taken.has(choice) ? "text-muted-foreground opacity-55" : ""}`}>{choice}</button>
            ))}
          </div>
        </div>
      )}
      {terms.some(given) && (
        <ul aria-label="Your answers so far" className="mt-7 divide-y divide-border border-t border-border">
          {terms.map((entry, index) => given(entry) && index !== opened ? (
            <li key={`${entry}-${index}`}>
              <button type="button" onClick={() => setOpened(index)} aria-label={`${entry}: ${given(entry)}. Change`} className="flex min-h-12 w-full cursor-pointer items-baseline justify-between gap-5 rounded-lg py-3 text-left text-base leading-snug hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                <span className="min-w-0 [overflow-wrap:anywhere]">{entry}</span><span className="max-w-[50%] shrink-0 text-right font-semibold [overflow-wrap:anywhere]">{given(entry)}</span>
              </button>
            </li>
          ) : null)}
        </ul>
      )}
    </div>
  )
}

/** Gaps to fill inside a passage that still reads as a passage. */
export function Blanks({ card, response, onChange, readOnly, marks }: ActivityProps) {
  const parts = blankParts(card.content)
  const answers = [...String(card.content.fillText ?? "").matchAll(/\[([^\]]*)\]/g)].map((match) => match[1])
  const update = (index: number, value: string) =>
    onChange({ blanks: parts.slice(1).map((_, position) => (position === index ? value : response.blanks?.[position] ?? "")) })

  return (
    <p className="max-w-[46ch] text-[clamp(1.25rem,4.4cqi,1.75rem)] leading-[1.95] pages:text-lg!">
      {parts.map((part, index) => (
        <span key={index} className="whitespace-pre-wrap">
          {index > 0 && (
            readOnly ? (
              <span className={`mx-1 inline-flex items-center gap-2 rounded-md px-2 font-semibold leading-snug ${marks ? marks[index - 1] ? "bg-[#e4f2e9] text-[#173d29]" : "bg-[#faeaea] text-[#5c1f1f]" : "bg-background"}`}>
                {marks?.[index - 1] === false ? <><s className="font-normal">{response.blanks?.[index - 1] || "nothing"}</s> {answers[index - 1]}</> : response.blanks?.[index - 1] || "No answer"}
              </span>
            ) : (
              <Input
                aria-label={`Blank ${index}`}
                value={response.blanks?.[index - 1] ?? ""}
                onChange={(event) => update(index - 1, event.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                className="mx-1 inline-block h-12 w-[7.5em] max-w-full rounded-none border-0 border-b-2 border-foreground/40 bg-transparent px-1 text-[1em] font-semibold focus-visible:border-primary"
              />
            )
          )}
          {part}
        </span>
      ))}
    </p>
  )
}
