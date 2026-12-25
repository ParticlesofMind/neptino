"use client"

import { useId } from "react"
import { parseOptions } from "@/lib/student-work/card-content"
import { taskKind } from "@/lib/student-work/response"
import { Mark } from "./mark"
import type { ActivityProps } from "./activity-props"

/** Pick one answer: multiple choice, or true and false. */
export function Choice({ card, response, onChange, readOnly, marks }: ActivityProps) {
  const name = useId()
  const isTrueFalse = taskKind(card) === "true-false"
  const options = isTrueFalse
    ? [
        { text: "True", correct: card.content.tfCorrect === true, feedback: "" },
        { text: "False", correct: card.content.tfCorrect === false, feedback: "" },
      ]
    : parseOptions(card.content.options)
  const chosen = isTrueFalse ? (response.isTrue === undefined ? undefined : response.isTrue ? "True" : "False") : response.choice
  const picked = options.find((option) => option.text === chosen)

  return (
    <div className="space-y-2.5" role="radiogroup" aria-label="Answers">
      {options.map((option, index) => {
        const isChosen = option.text === chosen
        return (
          <label
            key={`${option.text}-${index}`}
            className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-base leading-snug transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
              isChosen ? "border-primary bg-accent" : "border-border bg-background"
            } ${readOnly ? "" : "cursor-pointer hover:border-foreground/25"}`}
          >
            <input
              type="radio"
              name={name}
              checked={isChosen}
              disabled={readOnly}
              onChange={() => onChange(isTrueFalse ? { isTrue: option.text === "True" } : { choice: option.text })}
              className="h-5 w-5 shrink-0 accent-primary"
            />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.text}</span>
            {marks && (isChosen || option.correct) && <Mark correct={Boolean(option.correct)} />}
          </label>
        )
      })}
      {marks && picked?.feedback && <p className="rounded-xl bg-muted px-4 py-3 text-[15px] leading-relaxed">{picked.feedback}</p>}
    </div>
  )
}
