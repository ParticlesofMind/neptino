/**
 * What a student is asked to do on a card, what they answered, and how the
 * answer compares with the teacher's key.
 *
 * Until a task is handed in, the database sends the card without its key, with
 * matching choices under `choices` and ordered items shuffled.
 */

import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { htmlToPlainText } from "@/lib/lesson-chat/card-material"
import type { WhiteboardScene } from "@/components/coursebuilder/create/cards/card-types/whiteboard-card-inner"
import { readDebate } from "./debate"
import { chosen, readScene } from "./scene"
import { describeVerse, readVerse } from "./verse"
import { parseFields, parseItems, parseOptions, parsePairs, readString } from "./card-content"

export type TaskKind =
  | "choice" | "true-false" | "short-answer" | "order" | "match" | "blanks"
  | "form" | "writing" | "code" | "voice" | "whiteboard" | "chat"
  | "scene" | "verse" | "debate"

export interface ChatTurn {
  role: "assistant" | "user"
  content: string
}

/** One answer. Each task kind uses the field that fits it. */
export interface StudentResponse {
  choice?: string
  isTrue?: boolean
  text?: string
  html?: string
  order?: string[]
  matches?: Record<string, string>
  blanks?: string[]
  fields?: Record<string, string>
  recording?: { path: string; seconds: number; recordedAt: string }
  scene?: WhiteboardScene
  messages?: ChatTurn[]
  /** What the student chose each time a scene stopped. */
  directions?: Record<string, string>
  /** Lines of verse whose rhyme the student has found. */
  found?: number[]
  swap?: string
  /** Whether the student still holds the position they took in a debate. */
  verdict?: Verdict
}

export type Verdict = "kept" | "changed" | "unsure"

type Card = Pick<DroppedCard, "cardType" | "content">

export function taskKind({ cardType, content }: Card): TaskKind | null {
  switch (cardType) {
    case "interactive":
      switch (content.interactionType) {
        case "true-false": return "true-false"
        case "short-answer": return "short-answer"
        case "ranking": return "order"
        default: return "choice"
      }
    case "sorter":
      return readString(content.mode, parsePairs(content.pairs).length > 0 ? "match" : "order") === "match" ? "match" : "order"
    case "games":
      if (content.gameType === "fill-blank") return "blanks"
      return content.gameType === "drag-order" ? "order" : "match"
    case "form": return "form"
    case "text-editor": return "writing"
    case "code-editor": return "code"
    case "voice-recorder": return "voice"
    case "whiteboard": return "whiteboard"
    case "chat": return "chat"
    case "scene": return "scene"
    case "verse": return "verse"
    case "debate": return "debate"
    default: return null
  }
}

/** Things to try out, over and over. They are saved but never handed in. */
const EXPLORED = new Set<TaskKind>(["chat", "scene", "verse"])

const SELF_MARKING = new Set<TaskKind>(["choice", "true-false", "order", "match", "blanks"])
/** Tasks that show the result straight away. */
export const marksItself = (card: Card) => SELF_MARKING.has(taskKind(card) ?? "chat")

export const canHandIn = (card: Card) => {
  const kind = taskKind(card)
  return kind !== null && !EXPLORED.has(kind)
}

export function orderItems({ cardType, content }: Card): string[] {
  if (cardType === "interactive") return parseOptions(content.options).map((option) => option.text)
  const items = parseItems(content.items)
  return items.length > 0 ? items : parsePairs(content.pairs).map((pair) => pair.term)
}

/** Splits the items into those the student has put in place, in order, and those still waiting. */
function splitOrder(card: Card, response: StudentResponse): { placed: string[]; waiting: string[] } {
  const waiting = [...orderItems(card)]
  const placed = (response.order ?? []).filter((item) => {
    const index = waiting.indexOf(item)
    if (index === -1) return false
    waiting.splice(index, 1)
    return true
  })
  return { placed, waiting }
}

export const placedOrder = (card: Card, response: StudentResponse) => splitOrder(card, response).placed

/** The student's order, keeping up with items the teacher has since added or removed. */
export function currentOrder(card: Card, response: StudentResponse): string[] {
  const { placed, waiting } = splitOrder(card, response)
  return [...placed, ...waiting]
}

/** What gets handed in. An order is written out in full, so it still reads the same if the items change. */
export const finalResponse = (card: Card, response: StudentResponse): StudentResponse =>
  taskKind(card) === "order" ? { ...response, order: currentOrder(card, response) } : response

export function matchTerms(content: Record<string, unknown>): string[] {
  return parsePairs(content.pairs).map((pair) => pair.term)
}

export function matchChoices(content: Record<string, unknown>): string[] {
  const choices = Array.isArray(content.choices) ? parseItems(content.choices) : parsePairs(content.pairs).map((pair) => pair.match)
  return [...new Set(choices)].sort((a, b) => a.localeCompare(b))
}

const BLANK = /\[([^\]]*)\]/g

/** The sentence cut at its blanks: one more part than there are blanks. */
export const blankParts = (content: Record<string, unknown>) => readString(content.fillText).split(/\[[^\]]*\]/)
const blankAnswers = (content: Record<string, unknown>) =>
  [...readString(content.fillText).matchAll(BLANK)].map((match) => match[1] ?? "")

/** Tasks marked against a key. Text answers and recordings are for the teacher to judge. */
const KEYED_KINDS = new Set<TaskKind | null>(["choice", "true-false", "order", "match", "blanks"])
export const hasKey = (card: Card) => KEYED_KINDS.has(taskKind(card))

export const emptyResponse: StudentResponse = {}

export function isComplete(card: Card, response: StudentResponse): boolean {
  const { content } = card
  switch (taskKind(card)) {
    case "choice": return Boolean(response.choice)
    case "true-false": return typeof response.isTrue === "boolean"
    case "short-answer": return Boolean(response.text?.trim())
    case "code": return (response.text ?? readString(content.code)).trim() !== readString(content.code).trim()
    case "writing": return htmlToPlainText(response.html ?? "") !== ""
    case "order": return splitOrder(card, response).waiting.length === 0
    case "match": return matchTerms(content).every((term) => response.matches?.[term])
    case "blanks": return blankParts(content).slice(1).every((_, index) => response.blanks?.[index]?.trim())
    case "form": return parseFields(content.fields).every((field) => !field.required || response.fields?.[field.id]?.trim())
    case "voice": return Boolean(response.recording)
    case "debate": return Boolean(response.choice && response.text?.trim() && response.verdict)
    case "whiteboard": return (response.scene?.elements.length ?? 0) > 0
    default: return false
  }
}

export interface Result {
  correct: number
  total: number
}

const sameText = (a = "", b = "") => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The database left the answer key out of this card, because the task was not handed in when it was loaded. */
export const isKeyHidden = ({ content }: Card) => content.keyHidden === true

/** Per-part correctness, or null for work only a teacher can judge and while the key is hidden. */
export function checkParts(card: Card, response: StudentResponse): boolean[] | null {
  if (isKeyHidden(card)) return null
  const { content } = card
  switch (taskKind(card)) {
    case "choice": {
      const options = parseOptions(content.options)
      if (!options.some((option) => option.correct)) return null
      return [options.some((option) => option.correct && option.text === response.choice)]
    }
    case "true-false":
      return typeof content.tfCorrect === "boolean" ? [response.isTrue === content.tfCorrect] : null
    case "order": {
      const given = response.order ?? []
      return orderItems(card).map((item, index) => given[index] === item)
    }
    case "match":
      return parsePairs(content.pairs).map((pair) => response.matches?.[pair.term] === pair.match)
    case "blanks":
      return blankAnswers(content).map((answer, index) => sameText(response.blanks?.[index], answer))
    default:
      return null
  }
}

export function checkResponse(card: Card, response: StudentResponse): Result | null {
  const parts = checkParts(card, response)
  return parts && parts.length > 0 ? { correct: parts.filter(Boolean).length, total: parts.length } : null
}

/** The answer as plain text, for the lesson chat. */
export function describeResponse(card: Card, response: StudentResponse): string {
  switch (taskKind(card)) {
    case "choice": return response.choice ?? ""
    case "true-false": return response.isTrue === undefined ? "" : response.isTrue ? "True" : "False"
    case "short-answer":
    case "code": return response.text ?? ""
    case "writing": return htmlToPlainText(response.html ?? "")
    case "order": return (response.order ?? []).map((item, index) => `${index + 1}. ${item}`).join("; ")
    case "match": return Object.entries(response.matches ?? {}).filter(([, match]) => match).map(([term, match]) => `${term} = ${match}`).join("; ")
    case "blanks": return (response.blanks ?? []).filter(Boolean).join("; ")
    case "form": return parseFields(card.content.fields)
      .filter((field) => response.fields?.[field.id])
      .map((field) => `${field.label}: ${response.fields?.[field.id]}`).join("\n")
    case "scene":
      return readScene(card.content).steps.flatMap((step) => {
        if (step.kind !== "ask") return []
        const option = chosen(step, response.directions ?? {})
        return option ? [`${step.question} ${option.label}`] : []
      }).join("\n")
    case "verse": return describeVerse(readVerse(card.content), response)
    case "debate": {
      const position = readDebate(card.content).positions.find(({ id }) => id === response.choice)
      return position ? [`Position: ${position.label}`, response.text ?? ""].filter(Boolean).join("\n") : ""
    }
    default: return ""
  }
}
