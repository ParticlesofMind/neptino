"use client"

import { useMemo, useState, type CSSProperties } from "react"
import { useStore, type StoreApi } from "zustand"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { parsePairs } from "@/lib/student-work/card-content"
import { checkParts, checkResponse, hasKey, isComplete, orderItems, taskKind, type StudentResponse } from "@/lib/student-work/response"
import type { WorkStore } from "@/lib/student-work/work-store"
import { Activity, taskPrompt } from "./activities"
import { materialTitle } from "./material"

const wasMissed = (card: DroppedCard, response: StudentResponse) => {
  const result = checkResponse(card, response)
  return result !== null && result.correct < result.total
}

/** An answered card holds its items in the right order, so they are put in alphabetical order to try again. */
function unsolved(card: DroppedCard): DroppedCard {
  if (taskKind(card) !== "order") return card
  const items = orderItems(card).sort((a, b) => a.localeCompare(b))
  const key = card.cardType === "interactive" ? "options" : parsePairs(card.content.pairs).length > 0 && !Array.isArray(card.content.items) ? "pairs" : "items"
  const list = key === "options" ? items.map((text) => ({ text })) : key === "pairs" ? items.map((term) => ({ term, match: "" })) : items
  return { ...card, content: { ...card.content, [key]: list } }
}

/** The self-marked questions a student has handed in with a mistake. */
export function useMissed(cards: DroppedCard[], store: StoreApi<WorkStore>) {
  const work = useStore(store, (state) => state.cards)
  return useMemo(() => cards.filter((card) => hasKey(card) && work[card.id]?.status === "handed_in" && wasMissed(card, work[card.id]!.response)), [cards, work])
}

/** What the student got wrong in this lesson, one question at a time, until each has been right once. Nothing here is saved or marked. */
export function PracticeAgain({ courseId, cards, store }: { courseId: string; cards: DroppedCard[]; store: StoreApi<WorkStore> }) {
  const [solved, setSolved] = useState<string[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const missed = useMissed(cards, store)
  const left = missed.filter(({ id }) => !solved.includes(id)).sort((a, b) => skipped.lastIndexOf(a.id) - skipped.lastIndexOf(b.id))
  const card = left[0]

  if (missed.length === 0) return null
  return (
    <section aria-label="Try again" className="put @container ink stage -mx-4 overflow-hidden px-4 py-6 sm:mx-0 sm:rounded-2xl sm:px-10 sm:py-14 pages:rounded-lg! pages:px-6!">
      <h2 className="text-xl font-bold tracking-[-0.03em] sm:text-5xl">{card ? "Once more" : "Now you have them all"}</h2>
      <p className="mt-2 max-w-[50ch] text-base sm:mt-3 sm:text-lg leading-relaxed text-muted-foreground">
        {card
          ? `${missed.length === 1 ? "One question" : `${missed.length} questions`} from this lesson didn't go right the first time. This is practice: nothing here is marked, and your teacher doesn't see it.`
          : `You got ${missed.length === 1 ? "the question" : `all ${missed.length} questions`} you missed right.`}
      </p>
      {card && (
        <Attempt
          key={`${card.id}-${skipped.length}`}
          courseId={courseId}
          card={card}
          isLast={left.length === 1}
          onDone={(correct) => (correct ? setSolved([...solved, card.id]) : setSkipped([...skipped, card.id]))}
        />
      )}
    </section>
  )
}

function Attempt({ courseId, card, isLast, onDone }: { courseId: string; card: DroppedCard; isLast: boolean; onDone: (correct: boolean) => void }) {
  const [response, setResponse] = useState<StudentResponse>({})
  const [checked, setChecked] = useState(false)
  const question = useMemo(() => unsolved(card), [card])
  const result = checked ? checkResponse(card, response) : null
  const correct = result !== null && result.correct === result.total
  const prompt = taskPrompt(card.content)
  return (
    <div className="mt-8 animate-fade-up rounded-2xl bg-white px-4 py-7 text-[#171717] sm:px-8 sm:py-9" style={LIGHT}>
      <h3 className="text-2xl font-bold tracking-[-0.02em]">{materialTitle(card)}</h3>
      {prompt && <p className="mt-2 max-w-[60ch] whitespace-pre-wrap text-lg leading-relaxed">{prompt}</p>}
      <div className="mt-6">
        <Activity courseId={courseId} card={checked ? card : question} response={response} readOnly={checked} marks={checked ? checkParts(card, response) : null} onChange={setResponse} />
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-5" aria-live="polite">
        {result
          ? <><Button size="lg" className="h-14 px-8 text-lg" onClick={() => onDone(correct)}>{correct ? (isLast ? "Finish" : "Next one") : isLast ? "Try again" : "Come back to it"}</Button><p className="text-xl font-bold">{correct ? "Yes, that's it" : `${result.correct} of ${result.total} correct`}</p></>
          : <Button size="lg" className="h-14 px-8 text-lg" disabled={!isComplete(card, response)} onClick={() => setChecked(true)}>Check</Button>}
      </div>
    </div>
  )
}

/** The question itself stays on paper, inside the dark panel. */
const LIGHT = {
  colorScheme: "light",
  "--color-background": "#ffffff",
  "--color-foreground": "#171717",
  "--color-surface": "#f3f5f8",
  "--color-muted": "#f0f1f3",
  "--color-muted-foreground": "#62666d",
  "--color-border": "#e2e4e8",
  "--color-input": "#cfd3d9",
  "--color-primary": "#2467d4",
  "--color-primary-foreground": "#ffffff",
} as CSSProperties
