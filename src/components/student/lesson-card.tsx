"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { useStore, type StoreApi } from "zustand"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import type { LessonContext } from "@/lib/lesson-chat/lesson-context"
import { listWork } from "@/lib/student-work/api"
import { canHandIn, checkParts, checkResponse, finalResponse, hasKey, isComplete, isKeyHidden, taskKind, type Result, type StudentResponse } from "@/lib/student-work/response"
import { newCardWork, type WorkStore } from "@/lib/student-work/work-store"
import { Activity, taskPrompt } from "./activities"
import { innerCards } from "./lesson-steps"
import { Material, materialTitle, showsTitle } from "./material"
import { useInView } from "./material/use-in-view"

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

/** Layouts that put cards beside each other when the lesson's column has room. On a phone everything stacks. */
const SIDE_BY_SIDE = new Set(["layout-split", "layout-comparison", "layout-dialogue", "layout-quad", "layout-gallery"])

/** Tasks that need the whole screen of a phone, like the panels in ./material. */
const EDGE_TO_EDGE = new Set<string>(["scene"])

/** Folio: a card's name is a small running label, never a heading. The instruction, in italic, is what leads. */
export const LABEL_CLASS = "font-sans text-[0.72em] font-normal uppercase leading-snug tracking-[0.08em] text-muted-foreground [overflow-wrap:anywhere]"
export const LEAD_CLASS = "max-w-[34em] whitespace-pre-wrap text-[1.2em] font-normal italic leading-[1.35] [text-wrap:pretty] [overflow-wrap:anywhere] pages:text-[0.95em]! pages:leading-[1.4]!"
/** On a page the label and the instruction sit in a margin column beside the material, like notes in a book. On a phone they stack. */
const MARGIN_GRID = "pages:grid-cols-[8.5rem_minmax(0,1fr)] pages:gap-x-6 pages:gap-y-2.5"
const MARGIN_CLASS = "grid gap-2 pages:pt-1"
const MAIN_CLASS = "grid min-w-0 gap-3 pages:col-start-2 pages:gap-2.5"
/** A scene runs to the edges of a phone. */
const EDGE_CLASS = "-mx-4 overflow-hidden sm:mx-0"

/** Cards rise into place the first time the student reaches them. */
function Arriving({ card, label, className = "", children }: { card: DroppedCard; label: string; className?: string; children: ReactNode }) {
  const { ref, seen } = useInView<HTMLElement>("0px 0px -6% 0px")
  return (
    <section ref={ref} data-card={card.id} aria-label={label} className={`${seen ? "animate-[card-arrive_0.8s_cubic-bezier(0.22,1,0.36,1)_both]" : "opacity-0"} ${className}`}>
      {children}
    </section>
  )
}

export function LessonCard({ card }: { card: DroppedCard }) {
  if (card.cardType.startsWith("layout-")) {
    return (
      <div className={SIDE_BY_SIDE.has(card.cardType) ? "grid items-start gap-12 paper:block paper:space-y-6 @4xl/lesson:grid-cols-2 @4xl/lesson:gap-8 [&>*]:min-w-0" : "space-y-16 paper:space-y-6"}>
        {innerCards(card).map((inner) => <LessonCard key={inner.id} card={inner} />)}
      </div>
    )
  }
  if (taskKind(card)) return <TaskCard card={card} />
  const title = showsTitle(card) && <h3 className={LABEL_CLASS}>{materialTitle(card)}</h3>
  return (
    <Arriving card={card} label={materialTitle(card)} className={`take @container grid gap-3 ${MARGIN_GRID}`}>
      {title && <div className={MARGIN_CLASS}>{title}</div>}
      <div className={MAIN_CLASS}>{card.cardType === "text" ? <div className="max-w-[62ch]"><Material card={card} /></div> : <Material card={card} />}</div>
    </Arriving>
  )
}

/** What the student sees the moment a task is handed in. */
function Outcome({ card, result, waiting }: { card: DroppedCard; result: Result | null; waiting: boolean }) {
  const all = result?.correct === result?.total
  const headline = !result ? "Handed in" : result.total === 1 ? (all ? "Correct" : "Not correct") : `${result.correct} of ${result.total} correct`
  return (
    <div role="status" className="animate-fade-up">
      <p className="text-[1.35em] font-semibold leading-tight tracking-[-0.01em]">{headline}</p>
      {!waiting && !result && <p className="mt-1 text-muted-foreground">Your teacher will read it.</p>}
      {result && !all && hasKey(card) && <p className="mt-1 text-muted-foreground">You can try this one again at the end of the lesson.</p>}
    </div>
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
    <Arriving card={card} label={materialTitle(card)} className={`put @container grid gap-3 ${EDGE_TO_EDGE.has(card.cardType) ? `edge ${EDGE_CLASS}` : MARGIN_GRID}`}>
      <div className={EDGE_TO_EDGE.has(card.cardType) ? "sr-only" : MARGIN_CLASS}>
        <h3 className={LABEL_CLASS}>{materialTitle(card)}</h3>
        {prompt && <p className={`${LEAD_CLASS} ${prompt.length > 220 ? "text-[1.05em]! not-italic pages:text-[0.9em]!" : ""}`}>{prompt}</p>}
      </div>
      <div className={EDGE_TO_EDGE.has(card.cardType) ? "grid gap-3" : MAIN_CLASS}>
      <div className={EDGE_TO_EDGE.has(card.cardType) ? "" : "mt-2 pages:mt-0"}>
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
        <div role="alert" className="mt-2 border-l border-foreground pl-4">
          <p className="leading-relaxed">You also changed this answer on another device. Which one do you want to keep?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => void settleConflict(true)}>Keep this one</Button>
            <Button variant="outline" onClick={() => void settleConflict(false)}>Use the other one</Button>
          </div>
        </div>
      )}
      {work.problem && <p role="alert" className="mt-2 leading-relaxed text-destructive">{work.problem}</p>}
      {work.feedback && (
        <div className="mt-2 border-l border-border pl-4">
          <p className={LABEL_CLASS}>From your teacher</p>
          <p className="mt-1 whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{work.feedback}</p>
        </div>
      )}

      {canHandIn(card) && !lesson.isPreview && (
        <div className={`mt-3 pages:mt-2 ${EDGE_TO_EDGE.has(card.cardType) ? "px-4 pb-6" : ""}`}>
          {handedIn ? <Outcome card={card} result={result} waiting={awaitsKey || Boolean(work.feedback)} /> : (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Button variant="outline" size="lg" loading={sending} disabled={!complete || work.conflict} onClick={() => (hasKey(card) ? void confirmHandIn() : setConfirming(true))}>
                {hasKey(card) ? "Check my answer" : "Hand in"}
              </Button>
              {hint && (
                <details className="min-w-0 flex-1 basis-40">
                  <summary className="flex min-h-11 w-fit cursor-pointer items-center font-sans text-base underline underline-offset-4 decoration-border hover:decoration-foreground">Hint</summary>
                  <p className="max-w-[34em] border-l border-border pb-2 pl-4 leading-relaxed text-muted-foreground">{hint}</p>
                </details>
              )}
            </div>
          )}
        </div>
      )}

      </div>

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
        <p className="leading-relaxed">Your teacher will see this answer. You can&apos;t change it afterwards unless your teacher gives it back.</p>
      </Dialog>
    </Arriving>
  )
}
