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
      <div className={isTrueFalse ? "grid grid-cols-2 gap-2.5" : `grid gap-2.5 pages:gap-2! ${options.length % 2 === 0 && options.every(({ text }) => text.length < 60) ? "@3xl:grid-cols-2 pages:grid-cols-2!" : ""}`} role="radiogroup" aria-label="Answers">
        {options.map((option, index) => {
          const isChosen = option.text === chosen
          const look = marks
            ? option.correct ? "border-[#2e6b4a] bg-[#e4f2e9] text-[#173d29]" : isChosen ? "border-[#8a3030] bg-[#faeaea] text-[#5c1f1f]" : "border-transparent text-muted-foreground"
            : isChosen ? "border-foreground bg-foreground text-background" : "border-border bg-background"
          return (
            <label
              key={`${option.text}-${index}`}
              className={`flex items-center gap-4 rounded-xl border-2 px-4 leading-snug transition-[background-color,border-color,color,transform] duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary @2xl:px-6 ${
                isTrueFalse ? "min-h-28 justify-center text-2xl font-semibold pages:min-h-14! pages:text-lg!" : "min-h-16 py-4 text-lg @2xl:text-xl pages:min-h-11! pages:py-2! pages:text-base!"
              } ${look} ${readOnly ? "" : `cursor-pointer active:scale-[0.99] ${isChosen ? "" : "hover:border-foreground/40"}`}`}
            >
              <input
                type="radio"
                name={name}
                checked={isChosen}
                disabled={readOnly}
                onChange={() => onChange(isTrueFalse ? { isTrue: option.text === "True" } : { choice: option.text })}
                className="sr-only"
              />
              <span className={`min-w-0 [overflow-wrap:anywhere] ${isTrueFalse ? "" : "flex-1"}`}>{option.text}</span>
              {marks && (isChosen || option.correct) && <Mark correct={Boolean(option.correct)} />}
            </label>
          )
        })}
      </div>
      {marks && picked?.feedback && <p className="mt-5 max-w-[60ch] animate-fade-up text-lg leading-relaxed">{picked.feedback}</p>}
    </div>
  )
}
