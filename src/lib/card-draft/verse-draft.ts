/**
 * Drafts what goes around a poem: its parts, what students find out, and a line to change.
 *
 * The lines and their rhymes come from the teacher and are never the AI's to change.
 * Models are poor at rhyme, so checkSwap holds their new lines against a rhyme list.
 */

import type { AiMessage } from "@/lib/ai/hosts"
import type { VerseLine } from "@/lib/student-work/verse"
import { VOICE, type CardDraft } from "./draft"
import { isQuotedFrom } from "./passage"
import { asRecord, asRecords, asText, readJson } from "./reply"
import { doRhyme, endWord, type RhymeBook } from "./rhymes"

type RhymedLine = Pick<VerseLine, "by" | "text" | "rhyme">

export interface Poem {
  lines: RhymedLine[]
  /** How many lines each part has, when the teacher has already divided the poem. */
  parts: number[]
}

export const LINE_LIMIT = 32
const LINE_LENGTH_LIMIT = 300

const TASK = `You help a teacher turn a poem into a card that students take apart. First the student finds the lines that rhyme, by ear. Then the poem opens into its parts, and the card says what the student has just found. Then the student changes one line and sees what holds and what breaks.

Every line of the poem has a number and a rhyme letter. Lines with the same letter rhyme, and "-" means the line rhymes with nothing. The teacher has checked the letters. Rely on them, also where you would hear it differently.

"parts": the parts the poem falls into, in order, from the first line to the last with none left out. "label" says what happens in that part, in two to six words, not "Quatrain 1". If the poem is shown with stanzas, use those.
"foundTitle": the discovery in a few words, like "You've found a sonnet." Name a form only if the line count and the letters really fit it.
"foundText": two or three short sentences. Say what the shape is, then point to one exact word or pair of words that is easy to miss, say what is odd or clever about it, and end on a question about it. Never just say "look closely at". Use only what is in the poem: no dates, no facts about the poet.
"swap": one line to change, where a change matters most. It must have a letter. "partner" is the last word of the line it rhymes with.
"rhyming": two new versions of that line. Each says something different from the original, in the poem's own style and rhythm, and ends on a common word that rhymes perfectly with "partner". Choose the last word first, and say it aloud next to "partner".
"breaking": two new versions that also say something different and end on a word that clearly does not rhyme.
A new version never ends on the original's last word. "note" is one or two sentences to the student on what this change does: what the speaker now means, and what the ear hears. "poetNote" is the same kind of note about the poet's own line: what would be lost without it. Don't copy the line into it.
"prompt" inside "swap" is one short sentence that invites the change, and does not say which version is better.

JSON shape:
{"title": "...", "prompt": "one sentence: what to listen for, without naming a rhyme", "parts": [{"from": 1, "to": 4, "label": "..."}], "foundTitle": "...", "foundText": "...",
"swap": {"line": 10, "partner": "...", "prompt": "...", "poetNote": "...", "rhyming": [{"text": "...", "note": "..."}, {"text": "...", "note": "..."}], "breaking": [{"text": "...", "note": "..."}, {"text": "...", "note": "..."}]}}`

/** The poem in a request, or null when it isn't one. */
export function readPoemRequest(body: Record<string, unknown> | null): Poem | null {
  const lines = asRecords(body?.lines).map((line) => ({ by: asText(line.by), text: asText(line.text).slice(0, LINE_LENGTH_LIMIT), rhyme: asText(line.rhyme).slice(0, 1) }))
  const parts = Array.isArray(body?.parts) ? body.parts.map(Number) : []
  const isWhole = parts.every((count) => Number.isInteger(count) && count > 0) && parts.reduce((sum, count) => sum + count, 0) === lines.length
  return lines.length > 0 ? { lines, parts: isWhole ? parts : [] } : null
}

/** Why this poem can't be drafted yet, in words for the teacher. Empty when it can. */
export function poemProblem({ lines }: Poem): string {
  if (lines.length < 4) return "This needs at least four lines."
  if (lines.length > LINE_LIMIT) return `This has ${lines.length} lines. Use up to ${LINE_LIMIT}, so students can hear all the rhymes.`
  const hasRhyme = lines.some(({ rhyme }, index) => rhyme && lines.some((line, at) => at !== index && line.rhyme === rhyme))
  return hasRhyme ? "" : "Give at least two lines the same rhyme letter first."
}

export function buildVerseMessages({ lines, parts }: Poem, wish: string): AiMessage[] {
  const starts = new Set<number>()
  parts.reduce((start, count) => { starts.add(start); return start + count }, 0)
  const poem = lines.map(({ by, text, rhyme }, index) => {
    const speaker = by && by !== lines[index - 1]?.by ? `${by}:\n` : ""
    return `${index > 0 && starts.has(index) ? "\n" : ""}${speaker}[${index + 1}] (${rhyme || "-"}) ${text}`
  }).join("\n")
  return [
    { role: "system", content: `${TASK}\n\n${VOICE}` },
    { role: "user", content: `What the teacher wants:\n${wish.trim() || "Choose what is most worth hearing."}\n\nThe poem, ${lines.length} lines:\n${poem}` },
  ]
}

/** The parts, only when they cover the whole poem in order. */
function readParts(written: unknown, { lines, parts }: Poem) {
  const drafted = asRecords(written).map((part) => ({ from: Number(part.from), to: Number(part.to), label: asText(part.label) }))
  if (parts.length > 0) return parts.map((count, index) => ({ lines: count, label: drafted.length === parts.length ? drafted[index]!.label : "" }))
  const isWhole = drafted.length > 1 && drafted.at(-1)!.to === lines.length
    && drafted.every(({ from, to }, index) => from === (drafted[index - 1]?.to ?? 0) + 1 && to >= from)
  return isWhole ? drafted.map(({ from, to, label }) => ({ lines: to - from + 1, label })) : []
}

/** Whether a text puts words between quotation marks that are not in the poem. Apostrophes don't count. */
const isMisquoted = (text: string, poem: string) =>
  [...text.matchAll(/["“]([^"“”]+)["”]|(?<!\p{L})[‘']([^‘’'"“”]+)[’'](?!\p{L})/gu)].some((match) => !isQuotedFrom(poem, match[1] ?? match[2]!))

/** Null when the reply holds nothing usable. The new lines still have to pass checkSwap. */
export function readVerseDraft(poem: Poem, reply: string): CardDraft | null {
  const raw = readJson(reply)
  if (!raw) return null
  const swap = asRecord(raw.swap)
  const at = Number(swap.line) - 1
  const changed = poem.lines[at]
  const hasPartner = Boolean(changed?.rhyme) && poem.lines.some((line, index) => index !== at && line.rhyme === changed!.rhyme)
  const versions = (written: unknown, keepsRhyme: boolean) =>
    asRecords(written).map((version) => ({ text: asText(version.text), keepsRhyme, note: asText(version.note) })).filter(({ text }) => text)
  const options = [...versions(swap.rhyming, true), ...versions(swap.breaking, false)]
  const foundText = asText(raw.foundText)
  const poetNote = asText(swap.poetNote)
  if (!changed || !hasPartner || options.length === 0 || !foundText) return null

  const isWrong = isMisquoted(foundText, poem.lines.map(({ text }) => text).join("\n"))
  return {
    leftOut: isWrong ? 1 : 0,
    content: {
      title: asText(raw.title) || "Listen to the endings",
      prompt: asText(raw.prompt),
      parts: readParts(raw.parts, poem),
      foundTitle: asText(raw.foundTitle),
      foundText: isWrong ? "" : foundText,
      swap: {
        line: at,
        prompt: asText(swap.prompt),
        options: [...options, { text: changed.text, keepsRhyme: true, note: isQuotedFrom(poetNote, changed.text) ? "" : poetNote }]
          .map((option, index) => ({ id: String(index + 1), ...option })),
      },
    },
  }
}

/** Keeps one new line that rhymes and one that doesn't, each only when the rhyme list agrees. */
export function checkSwap(draft: CardDraft, lines: RhymedLine[], book: RhymeBook | null): CardDraft {
  const swap = asRecord(draft.content.swap)
  const at = Number(swap.line)
  const original = lines[at]
  if (!original) return draft
  const partners = lines.filter((line, index) => index !== at && line.rhyme === original.rhyme)
  const isTrue = (text: string, keepsRhyme: boolean) => {
    // Ending on a word that is already there is an echo, not a rhyme.
    if ([original, ...partners].some((line) => endWord(line.text) === endWord(text))) return false
    const heard = partners.map((partner) => (book ? doRhyme(book, partner.text, text) : null))
    return keepsRhyme ? heard.includes(true) : heard.every((rhymes) => rhymes === false)
  }
  const options = asRecords(swap.options)
  const kept = [true, false].flatMap((keepsRhyme) => {
    const version = options.find((option) => option.text !== original.text && option.keepsRhyme === keepsRhyme && isTrue(asText(option.text), keepsRhyme))
    return version ? [version] : []
  })
  const poet = options.filter((option) => option.text === original.text)
  return {
    leftOut: draft.leftOut + (2 - kept.length),
    content: { ...draft.content, swap: kept.length > 0 ? { ...swap, options: [...kept, ...poet] } : null },
  }
}
