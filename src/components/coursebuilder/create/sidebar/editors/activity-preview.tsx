"use client"

import { useMemo, useState, type ComponentType } from "react"
import { Button } from "@/components/ui/button"
import { Activity } from "@/components/student/activities"
import type { ActivityProps } from "@/components/student/activities/activity-props"
import { checkParts, checkResponse, hasKey, isComplete, type StudentResponse } from "@/lib/student-work/response"
import type { CardType } from "../../types"
import { LivePreview } from "./live-preview"
import { previewCard } from "./preview-card"

/** The task as students get it, to try out. Answers given here are not kept. */
export function ActivityPreview({ Component = Activity, cardType, content, placeholder, onTitleChange, isReady, empty, solved }: {
  Component?: ComponentType<ActivityProps>
  cardType: CardType
  content: Record<string, unknown>
  placeholder: string
  onTitleChange: (title: string) => void
  isReady: boolean
  /** What to do first, while there is nothing to show. */
  empty: string
  /** Skips to the end of the task, so the teacher can read what comes after it. */
  solved?: { label: string; response: StudentResponse }
}) {
  const [response, setResponse] = useState<StudentResponse>({})
  const [round, setRound] = useState(0)
  const [checked, setChecked] = useState(false)
  const card = useMemo(() => previewCard(cardType, content), [cardType, content])
  const instruction = content.prompt ?? content.instructions
  const prompt = typeof instruction === "string" ? instruction : ""
  const result = checked ? checkResponse(card, response) : null

  function restart(next: StudentResponse) {
    setResponse(next)
    setChecked(false)
    setRound(round + 1)
  }

  return (
    <LivePreview title={typeof content.title === "string" ? content.title : ""} placeholder={placeholder} onTitleChange={onTitleChange}>
      {isReady ? (
        <>
          {prompt && <p className="whitespace-pre-wrap text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{prompt}</p>}
          <Component key={round} courseId="" card={card} response={response} onChange={setResponse} readOnly={checked} marks={checked ? checkParts(card, response) : null} />
          {result && <p role="status" className="text-lg font-semibold">{result.correct} of {result.total} correct</p>}
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            {hasKey(card) && !checked && <Button disabled={!isComplete(card, response)} onClick={() => setChecked(true)}>Check my answer</Button>}
            <Button variant="outline" onClick={() => restart({})}>Start again</Button>
            {solved && <Button variant="outline" onClick={() => restart(solved.response)}>{solved.label}</Button>}
          </div>
        </>
      ) : <p className={EMPTY_CLASS}>{empty}</p>}
    </LivePreview>
  )
}

export const EMPTY_CLASS = "rounded-2xl bg-surface px-5 py-12 text-center text-base text-muted-foreground"
