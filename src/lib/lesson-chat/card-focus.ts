/** What Atlas sees of the card a student is on: its content, and the student's work on it. */

import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { currentOrder, describeResponse, hasKey, taskKind, type Result, type StudentResponse } from "@/lib/student-work/response"
import { describeBeatProgress, hasBeats, readVerse } from "@/lib/student-work/verse"
import { describeCard } from "./card-material"

export interface CardFocus {
  title: string
  text: string
  /** The card asks the student for work, instead of giving them something to take in. */
  isTask: boolean
  /** The teacher wants this task done without help, for example as a test. */
  isClosed: boolean
  answer: string
  /**
   * The student has answered a task that has a key, and has not handed it in. The AI
   * is not told what they chose: when it knew, it hinted whether the choice was right.
   */
  answerWithheld: boolean
  handedIn: boolean
  /** How the work was marked, once it is handed in. Empty when only a teacher can judge it. */
  result: string
}

type Card = Pick<DroppedCard, "cardType" | "content">

/** Whether the teacher has kept Atlas out of this task. */
export const isClosedToAtlas = (card: Card) => card.content.aiGuide === false

/** The student's work in words. An AI that knows which beats they marked hints which are right, so it only hears how far they are. */
export function describeForAi(card: Card, response: StudentResponse): string {
  const verse = card.cardType === "verse" ? readVerse(card.content) : null
  return verse && hasBeats(verse) ? describeBeatProgress(verse, response) : describeResponse(card, response)
}

export function buildCardFocus(card: Card, response: StudentResponse, handedIn: boolean, result: Result | null): CardFocus {
  const title = typeof card.content.title === "string" ? card.content.title : ""
  const kind = taskKind(card)
  const isClosed = isClosedToAtlas(card) && !handedIn
  // An order the student has not touched is still what the card shows them.
  const seen = kind === "order" ? { ...response, order: currentOrder(card, response) } : response
  const isHidden = !handedIn && (hasKey(card) || isClosed)
  return {
    title,
    text: describeCard(card.cardType, card.content).text,
    isTask: kind !== null,
    isClosed,
    answer: kind === null || isHidden ? "" : describeForAi(card, seen),
    answerWithheld: isHidden && describeResponse(card, response) !== "",
    handedIn,
    result: handedIn && result ? `${result.correct} of ${result.total} correct` : "",
  }
}
