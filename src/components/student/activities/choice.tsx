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
    <div>
      <div className={isTrueFalse ? "grid grid-cols-2 gap-x-8 border-t border-border" : "grid border-t border-border"} role="radiogroup" aria-label="Answers">
        {options.map((option, index) => {
          const isChosen = option.text === chosen
          const look = marks
            ? option.correct ? "font-semibold" : isChosen ? "text-muted-foreground line-through decoration-1" : "text-muted-foreground"
            : isChosen ? "font-semibold" : ""
          return (
            <label
              key={`${option.text}-${index}`}
              className={`flex items-center gap-4 border-b border-border leading-snug transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
                isTrueFalse ? "min-h-16 py-3 text-[1.2em] pages:min-h-12!" : "min-h-14 py-3 pages:min-h-11! pages:py-2!"
              } ${look} ${readOnly ? "" : "cursor-pointer"}`}
            >
              <input
                type="radio"
                name={name}
                checked={isChosen}
                disabled={readOnly}
                onChange={() => onChange(isTrueFalse ? { isTrue: option.text === "True" } : { choice: option.text })}
                className="sr-only"
              />
              {marks && (isChosen || option.correct)
                ? <Mark correct={Boolean(option.correct)} />
                : <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${marks ? "border-border" : "border-foreground"}`}>{isChosen && <span className="h-2.5 w-2.5 rounded-full bg-foreground" />}</span>}
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.text}</span>
            </label>
          )
        })}
      </div>
      {marks && picked?.feedback && <p className="mt-5 max-w-[60ch] animate-fade-up border-l-2 border-foreground pl-4 leading-relaxed">{picked.feedback}</p>}
    </div>
  )
}
