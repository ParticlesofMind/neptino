"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { useStore, type StoreApi } from "zustand"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import type { LessonContext } from "@/lib/lesson-chat/lesson-context"
import { listWork } from "@/lib/student-work/api"
import { canHandIn, checkParts, checkResponse, finalResponse, isComplete, isKeyHidden, taskKind, type StudentResponse } from "@/lib/student-work/response"
import { newCardWork, type WorkStore } from "@/lib/student-work/work-store"
import { Activity, taskPrompt } from "./activities"
import { innerCards } from "./lesson-steps"
import { Material, materialTitle, showsTitle } from "./material"

export interface LessonWork {
  courseId: string
  studentId: string
  store: StoreApi<WorkStore>
  /** The course's teacher is looking. Answers work but are not saved. */
  isPreview: boolean
  getContext: (cardId: string) => LessonContext | null
  /** Loads the course again: handing in unlocks a task's answers. */
  refresh: () => void
}

const LessonWorkContext = createContext<LessonWork | null>(null)
export const LessonWorkProvider = LessonWorkContext.Provider

/** Layouts that put cards beside each other when there is room. On a phone everything stacks. */
const SIDE_BY_SIDE = new Set(["layout-split", "layout-comparison", "layout-dialogue", "layout-quad", "layout-gallery"])

export function LessonCard({ card }: { card: DroppedCard }) {
  if (card.cardType.startsWith("layout-")) {
    return (
      <div className={SIDE_BY_SIDE.has(card.cardType) ? "grid items-start gap-8 xl:grid-cols-2 [&>*]:min-w-0" : "space-y-8"}>
        {innerCards(card).map((inner) => <LessonCard key={inner.id} card={inner} />)}
      </div>
    )
  }
  if (taskKind(card)) return <TaskCard card={card} />
  return (
    <section aria-label={materialTitle(card)}>
      {showsTitle(card) && <h3 className="mb-3 text-lg leading-snug">{materialTitle(card)}</h3>}
      <Material card={card} />
    </section>
  )
}

function TaskCard({ card }: { card: DroppedCard }) {
  const lesson = useContext(LessonWorkContext)
  if (!lesson) throw new Error("TaskCard needs a LessonWorkProvider")
  const work = useStore(lesson.store, (state) => state.cards[card.id]) ?? newCardWork
  const { change, handIn, settle } = lesson.store.getState()
  const [trial, setTrial] = useState<StudentResponse>({})
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)

  const response = lesson.isPreview ? trial : work.response
  const handedIn = work.status === "handed_in"
  const marks = handedIn ? checkParts(card, response) : null
  const result = handedIn ? checkResponse(card, response) : null
  // Handed in here or on another device, but this page still holds the card without its answers.
  const awaitsKey = handedIn && isKeyHidden(card)
  const { refresh } = lesson
  useEffect(() => {
    if (awaitsKey) refresh()
  }, [awaitsKey, refresh])
  const complete = isComplete(card, response)
  const prompt = taskPrompt(card.content)
  const hint = typeof card.content.hint === "string" ? card.content.hint.trim() : ""

  async function confirmHandIn() {
    setSending(true)
    change(card.id, finalResponse(card, response))
    const done = await handIn(card.id)
    setSending(false)
    setConfirming(false)
    if (done && !isKeyHidden(card)) refresh()
  }

  async function settleConflict(keepMine: boolean) {
    const rows = await listWork(lesson!.courseId, lesson!.studentId).catch(() => null)
    if (rows) settle(card.id, rows.find((row) => row.card_id === card.id), keepMine)
  }

  return (
    <section aria-label={materialTitle(card)} className="rounded-2xl bg-surface p-4 sm:p-6">
      <h3 className="text-lg leading-snug">{materialTitle(card)}</h3>
      {prompt && <p className="mt-2 whitespace-pre-wrap text-[17px] leading-relaxed">{prompt}</p>}
      <div className="mt-4">
        <Activity
          courseId={lesson.courseId}
          card={card}
          response={response}
          readOnly={handedIn}
          marks={marks}
          onChange={(next) => (lesson.isPreview ? setTrial(next) : change(card.id, next))}
          getContext={() => lesson.getContext(card.id)}
          responseOf={(cardId) => lesson.store.getState().cards[cardId]?.response}
        />
      </div>

      {work.conflict && (
        <div role="alert" className="mt-4 rounded-xl border border-border bg-background p-4">
          <p className="text-base leading-relaxed">You also changed this answer on another device. Which one do you want to keep?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => void settleConflict(true)}>Keep this one</Button>
            <Button variant="outline" onClick={() => void settleConflict(false)}>Use the other one</Button>
          </div>
        </div>
      )}
      {work.problem && <p role="alert" className="mt-4 text-[15px] leading-relaxed text-destructive">{work.problem}</p>}
      {work.feedback && (
        <div className="mt-4 rounded-xl border border-border bg-background p-4">
          <p className="font-sans text-sm font-semibold">From your teacher</p>
          <p className="mt-1 whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere]">{work.feedback}</p>
        </div>
      )}

      {canHandIn(card) && !lesson.isPreview && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {handedIn ? (
            <p className="font-sans text-base font-medium" role="status">
              Handed in{awaitsKey ? "." : result ? `. ${result.total === 1 ? (result.correct ? "Correct" : "Not correct") : `${result.correct} of ${result.total} correct`}.` : ". Your teacher will look at it."}
            </p>
          ) : (
            <>
              <Button size="lg" disabled={!complete || work.conflict} onClick={() => setConfirming(true)}>Hand in</Button>
              {hint && (
                <details className="min-w-0 flex-1 basis-40">
                  <summary className="flex min-h-11 cursor-pointer items-center font-sans text-base font-medium text-primary">Hint</summary>
                  <p className="pb-2 text-base leading-relaxed">{hint}</p>
                </details>
              )}
            </>
          )}
        </div>
      )}

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Hand this in?"
        footer={(
          <>
            <Button variant="outline" onClick={() => setConfirming(false)}>Keep working</Button>
            <Button loading={sending} onClick={() => void confirmHandIn()}>Hand in</Button>
          </>
        )}
      >
        <p className="text-base leading-relaxed">Your teacher will see this answer. You can&apos;t change it afterwards unless your teacher gives it back.</p>
      </Dialog>
    </section>
  )
}
