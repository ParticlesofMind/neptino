/** What the AI guide inside a task card is looking at: the card, and the student's work on it. */

import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { currentOrder, describeResponse, hasKey, taskKind, type Result, type StudentResponse } from "@/lib/student-work/response"
import { describeBeatProgress, hasBeats, readVerse } from "@/lib/student-work/verse"
import { describeCard } from "./card-material"

export interface CardFocus {
  title: string
  task: string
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

/** The student's work in words. An AI that knows which beats they marked hints which are right, so it only hears how far they are. */
export function describeForAi(card: Card, response: StudentResponse): string {
  const verse = card.cardType === "verse" ? readVerse(card.content) : null
  return verse && hasBeats(verse) ? describeBeatProgress(verse, response) : describeResponse(card, response)
}

/** Every task card has a guide unless the teacher turned it off. A chat already is one. */
export function hasGuide(card: Card): boolean {
  const kind = taskKind(card)
  return kind !== null && kind !== "chat" && card.content.aiGuide !== false
}

export function buildCardFocus(card: Card, response: StudentResponse, handedIn: boolean, result: Result | null): CardFocus {
  const title = typeof card.content.title === "string" ? card.content.title : ""
  // An order the student has not touched is still what the card shows them.
  const seen = taskKind(card) === "order" ? { ...response, order: currentOrder(card, response) } : response
  const answer = describeForAi(card, seen)
  const answerWithheld = !handedIn && hasKey(card) && describeResponse(card, response) !== ""
  return {
    title,
    task: describeCard(card.cardType, card.content).text,
    answer: !handedIn && hasKey(card) ? "" : answer,
    answerWithheld,
    handedIn,
    result: handedIn && result ? `${result.correct} of ${result.total} correct` : "",
  }
}

/** The student's side of the conversation, written for them from the card. */
export function describeWork({ answer, answerWithheld, handedIn }: CardFocus): string {
  if (answerWithheld) return "I have put an answer on this card. You can't see which one. Help me test my own reasoning."
  if (!answer) return "I have not put anything on this card that you can see. Help me take the next step."
  return `${handedIn ? "This is what I handed in" : "This is my work so far"}:\n"""\n${answer}\n"""`
}

const SETTLED_WORDS = 12
const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length

/**
 * Whether there is enough new work for the guide to speak without being asked.
 * Written work needs a real addition; other tasks need a different answer.
 */
export function isWorthNoticing(card: Card, response: StudentResponse, lastSeen: string): boolean {
  const answer = describeResponse(card, response)
  if (!answer || answer === lastSeen) return false
  switch (taskKind(card)) {
    case "short-answer":
    case "writing":
    case "form":
      return wordCount(answer) - wordCount(lastSeen) >= SETTLED_WORDS
    case "choice":
    case "true-false":
      return true
    default:
      // Moving pieces around or filling gaps is thinking in progress; the student asks when ready.
      return false
  }
}
