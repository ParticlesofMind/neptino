/**
 * A second look at a drafted scene, for lines given to the wrong person.
 *
 * The AI points at a mistake, and the passage decides: a note is only dropped when
 * the words really belong to somebody else.
 */

import type { AiMessage } from "@/lib/ai/hosts"
import type { CardDraft } from "./draft"
import { readSpeeches, saidBy } from "./passage"
import { asRecords, asText, readJson, type Raw } from "./reply"

const CHECK_TASK = `You check notes about a dialogue. Each note may say who speaks, or who a feeling, a question or an order belongs to. "He" and "she" count: work out from the note who is meant. Compare every such claim with the dialogue, where the name stands in front of each speech.

List every claim in the notes about who said something, right or wrong. "note" is the id of the note. "saidByNote" is the person who says it according to the note. "words" are the exact words from the dialogue that the claim is about, three to twelve in a row, or a whole speech if it is shorter.

Reply with one JSON object and nothing else:
{"claims": [{"note": "2a", "saidByNote": "...", "words": "..."}]}`

interface Note { id: string; text: string }

const stepsOf = (draft: CardDraft) => asRecords(draft.content.script)
const optionId = (step: number, option: number) => `${step + 1}${String.fromCharCode(97 + option)}`

function notesOf(draft: CardDraft): Note[] {
  return [
    { id: "opening", text: asText(draft.content.opening) },
    ...stepsOf(draft).flatMap((step, index) => step.ask
      ? [
          { id: String(index + 1), text: asText(step.question) },
          ...asRecords(step.options).map((option, at) => ({ id: optionId(index, at), text: `${asText(option.label)}. ${asText(option.answer)}` })),
        ]
      : []),
    { id: "closing", text: asText(draft.content.closing) },
  ].filter(({ text }) => text)
}

export function buildSceneCheck(passage: string, draft: CardDraft): AiMessage[] {
  const dialogue = readSpeeches(passage).map(({ name, text }) => `${name}: ${text}`).join("\n")
  const notes = notesOf(draft).map(({ id, text }) => `[${id}] ${text}`).join("\n")
  return [
    { role: "system", content: CHECK_TASK },
    { role: "user", content: `The dialogue:\n${dialogue}\n\nThe notes:\n${notes}` },
  ]
}

/** The draft without the notes that give someone's words to the other person, or null when no decision is left. */
export function applySceneCheck(passage: string, draft: CardDraft, reply: string): CardDraft | null {
  const speeches = readSpeeches(passage)
  const names = new Set(speeches.map(({ name }) => name.toLowerCase()))
  const wrong = new Set(asRecords(readJson(reply)?.claims).filter((claim) => {
    const claimed = asText(claim.saidByNote).toLowerCase()
    const speakers = saidBy(speeches, asText(claim.words)).map((name) => name.toLowerCase())
    return names.has(claimed) && speakers.length > 0 && !speakers.includes(claimed)
  }).map((claim) => asText(claim.note)))
  if (wrong.size === 0) return draft

  let leftOut = draft.leftOut
  const script = stepsOf(draft).flatMap((step: Raw, index) => {
    if (!step.ask) return [step]
    const written = asRecords(step.options)
    const options = written.filter((_, at) => !wrong.has(optionId(index, at)))
    leftOut += written.length - options.length
    const isKept = options.length > 1 && !wrong.has(String(index + 1))
    if (!isKept) leftOut += 1
    return isKept ? [{ ...step, options }] : []
  })
  if (!script.some((step) => step.ask)) return null

  const text = (key: "opening" | "closing") => {
    if (!wrong.has(key)) return draft.content[key]
    leftOut += 1
    return ""
  }
  return { leftOut, content: { ...draft.content, opening: text("opening"), closing: text("closing"), script } }
}
