/**
 * Drafts a poem to take apart. The lines are always the teacher's own text.
 *
 * The AI groups the lines that rhyme and names the last word of each, so a group
 * that was miscounted shows up and is left without a letter for the teacher to fill in.
 */

import { isQuotedFrom } from "./passage"
import { ending, endWord, lettersFor, readPoem } from "./poem"
import { asRecord, asRecords, asText, type Raw } from "./reply"

export const VERSE_TASK = `You help a teacher turn a poem into a card that students take apart. First the student finds the lines that rhyme, by ear. Then the poem opens into its parts, and the card says what the student has just found. Then the student changes one line and sees what holds and what breaks.

"rhymes": every group of lines whose last words rhyme when read aloud in the poet's time. A group has the line numbers and the last word of each of those lines, in the same order. Leave out lines that rhyme with nothing.
"parts": the parts the poem falls into, in order, from the first line to the last with none left out. "label" says what happens in that part, in two to six words, not "Quatrain 1". If the poem is shown with stanzas, use those.
"foundTitle": the discovery in a few words, like "You've found a sonnet." Name a form only if the line count and the rhymes really fit it.
"foundText": two or three short sentences. Say what the shape is, then point to one thing in the words that is easy to miss, and leave the student with it. Use only what is in the poem: no dates, no facts about the poet.
"swap": one line to change, where a change matters most. It must be a line that rhymes. Write two new versions in the poem's own style and rhythm, about as long as the original. Version one says something different and ends on a new word that still rhymes with its partner. Version two says something different and ends on a word that does not rhyme. "endsOn" is the last word of the new version. "note" is one or two sentences on what that change does to the poem: its sound, and what the speaker now means. "original" is the same kind of note about the line as the poet wrote it.
"prompt" for the swap is one short sentence that invites the change, and does not say which version is better.

JSON shape:
{"title": "...", "prompt": "one sentence: what to listen for, without naming a rhyme", "rhymes": [{"lines": [1, 3], "words": ["hand", "stand"]}], "parts": [{"from": 1, "to": 4, "label": "..."}], "foundTitle": "...", "foundText": "...",
"swap": {"line": 10, "prompt": "...", "original": "...", "rhyming": {"text": "...", "endsOn": "...", "note": "..."}, "breaking": {"text": "...", "endsOn": "...", "note": "..."}}}`

/** The poem as the AI sees it, with a number for every line. */
export function versePrompt(poem: string): string {
  const { lines, stanzas } = readPoem(poem)
  const starts = new Set<number>()
  stanzas.reduce((start, count) => { starts.add(start); return start + count }, 0)
  return lines.map(({ by, text }, index) => {
    const newSpeaker = by && by !== lines[index - 1]?.by ? `${by}:\n` : ""
    return `${index > 0 && starts.has(index) ? "\n" : ""}${newSpeaker}[${index + 1}] ${text}`
  }).join("\n")
}

/** The rhyme letters, or null when no group has the words the poem really ends on. */
function readRhymes(raw: Raw, lines: string[]): string[] | null {
  const sounds = lines.map(() => "")
  asRecords(raw.rhymes).forEach((group, at) => {
    const numbers = Array.isArray(group.lines) ? group.lines.map(Number) : []
    const words = Array.isArray(group.words) ? group.words.map(asText) : []
    const real = numbers.filter((number, place) => {
      const line = lines[number - 1]
      return line !== undefined && sounds[number - 1] === "" && endWord(words[place] ?? "") === endWord(line)
    })
    if (real.length > 1) for (const number of real) sounds[number - 1] = `group ${at}`
  })
  return sounds.some(Boolean) ? lettersFor(sounds) : null
}

/** The parts, only when they cover the whole poem in order. */
function readParts(raw: Raw, count: number, stanzas: number[]) {
  const written = asRecords(raw.parts).map((part) => ({ from: Number(part.from), to: Number(part.to), label: asText(part.label) }))
  if (stanzas.length > 0) return stanzas.map((lines, index) => ({ lines, label: written.length === stanzas.length ? written[index]!.label : "" }))
  const isWhole = written.length > 1 && written.at(-1)!.to === count && written.every(({ from, to }, index) => from === (written[index - 1]?.to ?? 0) + 1 && to >= from)
  return isWhole ? written.map(({ from, to, label }) => ({ lines: to - from + 1, label })) : []
}

/** Words between quotation marks that are not in the poem. Apostrophes are left alone. */
const misquotes = (text: string, poem: string) =>
  [...text.matchAll(/["“]([^"“”]+)["”]|(?<!\p{L})[‘']([^‘’'"“”]+)[’'](?!\p{L})/gu)].some((match) => !isQuotedFrom(poem, match[1] ?? match[2]!))

export function verseContent(raw: Raw, poem: string): { content: Record<string, unknown>; leftOut: number } | null {
  const { lines, stanzas } = readPoem(poem)
  const texts = lines.map(({ text }) => text)
  const rhymes = readRhymes(raw, texts)
  if (!rhymes) return null
  let leftOut = 0

  const swap = asRecord(raw.swap)
  const at = Number(swap.line) - 1
  const partners = texts.filter((_, index) => index !== at && rhymes[at] && rhymes[index] === rhymes[at])
  const versions = [
    { ...asRecord(swap.rhyming), keepsRhyme: true },
    { ...asRecord(swap.breaking), keepsRhyme: false },
  ].flatMap((version: Raw & { keepsRhyme: boolean }) => {
    const text = asText(version.text)
    if (!text) return []
    // The spelling settles the clear cases: a version that says it breaks the rhyme can't end like its partner.
    const soundsAlike = partners.some((partner) => ending(partner) === ending(text))
    const isHonest = endWord(asText(version.endsOn)) === endWord(text) && (version.keepsRhyme || !soundsAlike) && endWord(text) !== endWord(texts[at] ?? "")
    if (!isHonest) leftOut += 1
    return isHonest ? [{ text, keepsRhyme: version.keepsRhyme, note: asText(version.note) }] : []
  })
  const options = [...versions, { text: texts[at] ?? "", keepsRhyme: true, note: asText(swap.original) }]

  const foundText = asText(raw.foundText)
  const isMisquoted = misquotes(foundText, poem)
  if (isMisquoted) leftOut += 1

  return {
    leftOut,
    content: {
      title: asText(raw.title) || "Listen to the endings",
      prompt: asText(raw.prompt),
      lines: lines.map((line, index) => ({ ...line, rhyme: rhymes[index] || "" })),
      parts: readParts(raw, lines.length, stanzas),
      foundTitle: asText(raw.foundTitle),
      foundText: isMisquoted ? "" : foundText,
      swap: partners.length > 0 && versions.length > 0
        ? { line: at, prompt: asText(swap.prompt), options: options.map((option, index) => ({ id: String(index + 1), ...option })) }
        : null,
    },
  }
}
