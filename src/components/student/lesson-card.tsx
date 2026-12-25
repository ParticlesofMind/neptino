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
import { CardGuide } from "./card-guide"
import { innerCards } from "./lesson-steps"
import { isPanel, Material, materialTitle, showsTitle } from "./material"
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

/** Layouts that put cards beside each other when there is room. On a phone everything stacks. */
const SIDE_BY_SIDE = new Set(["layout-split", "layout-comparison", "layout-dialogue", "layout-quad", "layout-gallery"])

/** Tasks that need the whole screen of a phone, like the panels in ./material. */
const EDGE_TO_EDGE = new Set<string>(["scene"])

const EDGE_CLASS = "-mx-4 overflow-hidden sm:mx-0 sm:rounded-2xl pages:rounded-lg!"
const TITLE_CLASS = "text-xl font-bold leading-[1.15] tracking-[-0.02em] [text-wrap:balance] [overflow-wrap:anywhere] sm:text-3xl pages:text-xl!"

/** Cards rise into place the first time the student reaches them. */
function Arriving({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  const { ref, seen } = useInView<HTMLElement>("0px 0px -6% 0px")
  return (
    <section ref={ref} aria-label={label} className={`${seen ? "animate-[card-arrive_0.8s_cubic-bezier(0.22,1,0.36,1)_both]" : "opacity-0"} ${className}`}>
      {children}
    </section>
  )
}

export function LessonCard({ card }: { card: DroppedCard }) {
  if (card.cardType.startsWith("layout-")) {
    return (
      <div className={SIDE_BY_SIDE.has(card.cardType) ? "grid items-start gap-12 paper:block xl:grid-cols-2 xl:gap-8 [&>*]:min-w-0" : "space-y-16 paper:space-y-0"}>
        {innerCards(card).map((inner) => <LessonCard key={inner.id} card={inner} />)}
      </div>
    )
  }
  if (taskKind(card)) return <TaskCard card={card} />
  const title = showsTitle(card) && <h3 className={TITLE_CLASS}>{materialTitle(card)}</h3>
  if (card.cardType === "text") {
    return (
      <Arriving label={materialTitle(card)} className="take @container">
        <div className="grid gap-4 pages:gap-2 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @4xl:gap-10">
          <div>{title}</div>
          <div className="max-w-[62ch]"><Material card={card} /></div>
        </div>
      </Arriving>
    )
  }
  return (
    <Arriving label={materialTitle(card)} className="take">
      {title && <div className="mb-5 pages:mb-3">{title}</div>}
      {isPanel(card.cardType) ? <div className={EDGE_CLASS}><Material card={card} /></div> : <Material card={card} />}
    </Arriving>
  )
}

/** What the student sees the moment a task is handed in. */
function Outcome({ card, result, waiting }: { card: DroppedCard; result: Result | null; waiting: boolean }) {
  const all = result?.correct === result?.total
  const headline = !result ? "Handed in" : result.total === 1 ? (all ? "Correct" : "Not correct") : `${result.correct} of ${result.total} correct`
  return (
    <div role="status" className="animate-fade-up">
      <p className={`text-3xl font-bold tracking-[-0.02em] paper:text-xl pages:text-xl! ${result ? (all ? "text-[#2e6b4a] paper:text-foreground" : "text-foreground") : ""}`}>{headline}</p>
      {!waiting && !result && <p className="mt-1 text-base text-muted-foreground">Your teacher will read it.</p>}
      {result && !all && hasKey(card) && <p className="mt-1 text-base text-muted-foreground">You can try this one again at the end of the lesson.</p>}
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
    <Arriving label={materialTitle(card)} className={`put @container ${EDGE_CLASS} ${EDGE_TO_EDGE.has(card.cardType) ? "edge" : "bg-surface px-4 py-5 sm:px-10 sm:py-12 pages:bg-transparent pages:p-0!"}`}>
      <h3 className={EDGE_TO_EDGE.has(card.cardType) ? "sr-only" : prompt ? "text-base leading-snug text-muted-foreground sm:text-lg pages:text-base!" : TITLE_CLASS}>{materialTitle(card)}</h3>
      {prompt && !EDGE_TO_EDGE.has(card.cardType) && <p className={`mt-2 whitespace-pre-wrap [text-wrap:pretty] [overflow-wrap:anywhere] ${prompt.length > 170 ? "max-w-[56ch] text-lg leading-normal sm:text-xl pages:max-w-none! pages:text-[1.0625rem]!" : "max-w-[34ch] text-xl font-bold leading-[1.2] tracking-[-0.015em] sm:text-[2rem] pages:max-w-[52ch] pages:text-lg!"}`}>{prompt}</p>}
      <div className={EDGE_TO_EDGE.has(card.cardType) ? "" : "mt-4 sm:mt-7 pages:mt-4"}>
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
        <div className="mt-4 rounded-xl border border-border bg-background p-4 paper:mt-6 paper:rounded-none paper:border-0 paper:p-0">
          <p className="font-sans text-sm font-semibold paper:font-normal paper:text-muted-foreground">From your teacher</p>
          <p className="mt-1 whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere]">{work.feedback}</p>
        </div>
      )}

      <div className={EDGE_TO_EDGE.has(card.cardType) ? "px-4" : ""}>
        <CardGuide card={card} response={response} status={work.status} studentId={lesson.studentId} getContext={() => lesson.getContext(card.id)} />
      </div>

      {canHandIn(card) && !lesson.isPreview && (
        <div className={`mt-5 sm:mt-8 pages:mt-3 ${EDGE_TO_EDGE.has(card.cardType) ? "px-4 pb-6" : ""}`}>
          {handedIn ? <Outcome card={card} result={result} waiting={awaitsKey || Boolean(work.feedback)} /> : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Button size="lg" loading={sending} disabled={!complete || work.conflict} onClick={() => (hasKey(card) ? void confirmHandIn() : setConfirming(true))} className="h-12 px-6 text-base sm:h-14 sm:px-8 sm:text-lg pages:h-11! pages:px-5! pages:text-base!">
                {hasKey(card) ? "Check my answer" : "Hand in"}
              </Button>
              {hint && (
                <details className="min-w-0 flex-1 basis-40">
                  <summary className="flex min-h-11 cursor-pointer items-center font-sans text-base font-medium text-primary">Hint</summary>
                  <p className="pb-2 text-lg leading-relaxed">{hint}</p>
                </details>
              )}
            </div>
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
    </Arriving>
  )
}
