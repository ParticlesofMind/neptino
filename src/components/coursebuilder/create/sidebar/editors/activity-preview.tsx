"use client"

import { useMemo, useState, type ComponentType } from "react"
import { Button } from "@/components/ui/button"
import type { ActivityProps } from "@/components/student/activities/activity-props"
import type { StudentResponse } from "@/lib/student-work/response"
import type { CardId, CardType, DroppedCard, DroppedCardId, TaskId } from "../../types"
import { LivePreview } from "./live-preview"

/** The card as students get it, to try out. Answers given here are not kept. */
export function ActivityPreview({ Component, cardType, content, placeholder, onTitleChange, isReady, empty, solved }: {
  Component: ComponentType<ActivityProps>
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
  const card = useMemo<DroppedCard>(() => ({
    id: "preview" as DroppedCardId,
    cardId: "preview" as CardId,
    taskId: "preview" as TaskId,
    cardType,
    content,
    areaKind: "practice",
    position: { x: 0, y: 0 },
    dimensions: { width: 0, height: 0 },
    order: 0,
  }), [cardType, content])
  const prompt = typeof content.prompt === "string" ? content.prompt : ""
  const restart = (next: StudentResponse) => { setResponse(next); setRound(round + 1) }

  return (
    <LivePreview title={typeof content.title === "string" ? content.title : ""} placeholder={placeholder} onTitleChange={onTitleChange}>
      {isReady ? (
        <>
          {prompt && <p className="whitespace-pre-wrap text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{prompt}</p>}
          <Component key={round} courseId="" card={card} response={response} onChange={setResponse} readOnly={false} marks={null} />
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button variant="outline" onClick={() => restart({})}>Start again</Button>
            {solved && <Button variant="outline" onClick={() => restart(solved.response)}>{solved.label}</Button>}
          </div>
        </>
      ) : (
        <p className="rounded-2xl bg-surface px-5 py-12 text-center text-base text-muted-foreground">{empty}</p>
      )}
    </LivePreview>
  )
}
