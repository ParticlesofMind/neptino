"use client"

import { ArrowDown, ArrowUp } from "lucide-react"
import { Input, Select } from "@/components/ui/input"
import { move, parsePairs } from "@/lib/student-work/card-content"
import { blankParts, currentOrder, matchChoices, matchTerms, orderItems } from "@/lib/student-work/response"
import { Mark } from "./mark"
import type { ActivityProps } from "./activity-props"

const ARROW_CLASS =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-30"

/** Put items in order with up and down buttons, which work by touch, mouse and keyboard alike. */
export function Order({ card, response, onChange, readOnly, marks }: ActivityProps) {
  const order = currentOrder(card, response)
  const shift = (index: number, direction: -1 | 1) => onChange({ order: move(order, index, direction) })

  return (
    <>
      <ol className="space-y-2">
        {order.map((item, index) => (
          <li key={`${item}-${index}`} className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-background py-1 pl-3 pr-1 sm:gap-3 sm:pl-4">
            <span aria-hidden className="w-5 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{index + 1}</span>
            <span className="min-w-0 flex-1 py-2 text-base leading-snug [overflow-wrap:anywhere]">{item}</span>
            {readOnly ? (
              <span className="pr-3">{marks && <Mark correct={marks[index]} />}</span>
            ) : (
              <span className="flex">
                <button type="button" className={ARROW_CLASS} disabled={index === 0} aria-label={`Move ${item} up`} onClick={() => shift(index, -1)}>
                  <ArrowUp aria-hidden className="h-5 w-5" />
                </button>
                <button type="button" className={ARROW_CLASS} disabled={index === order.length - 1} aria-label={`Move ${item} down`} onClick={() => shift(index, 1)}>
                  <ArrowDown aria-hidden className="h-5 w-5" />
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {marks?.includes(false) && (
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">The right order: {orderItems(card).join(", ")}</p>
      )}
    </>
  )
}

export function Match({ card, response, onChange, readOnly, marks }: ActivityProps) {
  const choices = matchChoices(card.content)
  const answers = parsePairs(card.content.pairs)
  return (
    <div className="space-y-3">
      {matchTerms(card.content).map((term, index) => (
        <div key={`${term}-${index}`} className="grid gap-2 rounded-xl border border-border bg-background p-4 sm:grid-cols-2 sm:items-center sm:gap-4">
          <span className="text-base font-medium leading-snug [overflow-wrap:anywhere]">{term}</span>
          <span className="flex min-w-0 items-center gap-2">
            {readOnly ? (
              <span className="min-w-0 flex-1 text-base leading-snug [overflow-wrap:anywhere]">
                {response.matches?.[term] || "No answer"}
                {marks?.[index] === false && <span className="mt-1 block text-[15px] text-muted-foreground">Answer: {answers[index]?.match}</span>}
              </span>
            ) : (
              <span className="min-w-0 flex-1">
                <Select
                  aria-label={`Match for ${term}`}
                  value={response.matches?.[term] ?? ""}
                  onChange={(event) => onChange({ matches: { ...response.matches, [term]: event.target.value } })}
                >
                  <option value="">Choose a match</option>
                  {choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                </Select>
              </span>
            )}
            {marks && <Mark correct={marks[index]} />}
          </span>
        </div>
      ))}
    </div>
  )
}

export function Blanks({ card, response, onChange, readOnly, marks }: ActivityProps) {
  const parts = blankParts(card.content)
  const answers = [...String(card.content.fillText ?? "").matchAll(/\[([^\]]*)\]/g)].map((match) => match[1])
  const update = (index: number, value: string) =>
    onChange({ blanks: parts.slice(1).map((_, position) => (position === index ? value : response.blanks?.[position] ?? "")) })

  return (
    <div>
      <p className="text-base leading-[2.9rem]">
        {parts.map((part, index) => (
          <span key={index} className="whitespace-pre-wrap">
            {index > 0 && (
              readOnly ? (
                <span className="mx-1 inline-flex items-center gap-1.5 border-b-2 border-border px-1 font-medium leading-normal">
                  {response.blanks?.[index - 1] || "No answer"}
                  {marks && <Mark correct={marks[index - 1]} />}
                </span>
              ) : (
                <Input
                  aria-label={`Blank ${index}`}
                  value={response.blanks?.[index - 1] ?? ""}
                  onChange={(event) => update(index - 1, event.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  className="mx-1 inline-block w-36 max-w-full text-base"
                />
              )
            )}
            {part}
          </span>
        ))}
      </p>
      {marks?.includes(false) && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">Answers: {answers.join(", ")}</p>}
    </div>
  )
}
