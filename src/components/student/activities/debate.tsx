"use client"

import { useId, useMemo } from "react"
import { Textarea } from "@/components/ui/input"
import { readString } from "@/lib/student-work/card-content"
import { quotedWords, readDebate } from "@/lib/student-work/debate"
import type { StudentResponse, Verdict } from "@/lib/student-work/response"
import type { ActivityProps } from "./activity-props"

const VERDICTS: Array<{ id: Verdict; label: string }> = [
  { id: "kept", label: "I still think so" },
  { id: "unsure", label: "I’m less sure" },
  { id: "changed", label: "I’ve changed my mind" },
]

const CHOICE = "min-h-12 rounded-xl border px-4 py-3 text-left text-[17px] leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
const choiceClass = (isChosen: boolean, readOnly: boolean) =>
  `${CHOICE} ${isChosen ? "border-primary bg-accent font-semibold" : `border-border bg-background ${readOnly ? "" : "cursor-pointer hover:border-foreground/25"}`}`

/** Take a position, meet the best evidence against it, and answer back. */
export function Debate({ card, response, onChange, readOnly }: ActivityProps) {
  const { positions, task } = useMemo(() => readDebate(card.content), [card.content])
  const position = positions.find(({ id }) => id === response.choice)
  const textId = useId()
  const save = (change: Partial<StudentResponse>) => onChange({ ...response, ...change })
  const passages = [...positions.map(({ quote }) => quote), readString(card.content.passage)]
  const quoted = quotedWords(response.text ?? "", passages)

  return (
    <div>
      <div role="group" aria-label="Your position" className="grid gap-2.5 sm:grid-cols-3">
        {positions.map(({ id, label }) => (
          <button key={id} type="button" disabled={readOnly} aria-pressed={id === response.choice} onClick={() => save({ choice: id })} className={choiceClass(id === response.choice, readOnly)}>
            {label}
          </button>
        ))}
      </div>

      {position && (
        <div key={position.id} className="mt-8 motion-safe:animate-fade-up">
          <p className="font-sans text-sm font-semibold text-muted-foreground">Against you</p>
          <blockquote className="mt-2 whitespace-pre-wrap text-2xl font-light leading-snug sm:text-3xl">{position.quote}</blockquote>
          {position.source && <p className="mt-2 text-[15px] text-muted-foreground">{position.source}</p>}
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">{position.challenge}</p>

          <label htmlFor={textId} className="mt-8 block text-lg font-semibold leading-snug">{task || "Answer back"}</label>
          <Textarea
            id={textId}
            rows={5}
            value={response.text ?? ""}
            readOnly={readOnly}
            onChange={(event) => save({ text: event.target.value })}
            className="mt-3 text-[17px] leading-relaxed"
          />
          {!readOnly && Boolean(response.text?.trim()) && (
            <p role="status" className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              {quoted ? `You use the text: ‘${quoted}’. Say what those words prove.` : "You haven’t used the text yet. Which words are on your side?"}
            </p>
          )}

          {Boolean(response.text?.trim()) && (
            <div className="mt-6">
              <p className="text-lg font-semibold leading-snug">And now?</p>
              <div role="group" aria-label="What you think now" className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {VERDICTS.map(({ id, label }) => (
                  <button key={id} type="button" disabled={readOnly} aria-pressed={id === response.verdict} onClick={() => save({ verdict: id })} className={choiceClass(id === response.verdict, readOnly)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
