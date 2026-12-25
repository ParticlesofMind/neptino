import { readNumber, readString } from "./card-content"

type Content = Record<string, unknown>

export interface VerseLine {
  by: string
  text: string
  /** Lines with the same letter rhyme. */
  rhyme: string
  /** The syllables, for a line whose beat students listen for. Empty for other lines. */
  beat: Syllable[]
  /** What the student learns once this line's beat is right. */
  note: string
}

export interface Syllable {
  text: string
  isStrong: boolean
  endsWord: boolean
}

export interface VerseSwap {
  line: number
  prompt: string
  options: Array<{ id: string; text: string; keepsRhyme: boolean; note: string }>
}

export interface VersePattern {
  lines: VerseLine[]
  /** How many lines each part of the poem has, for example 4, 4, 4 and 2. */
  parts: Array<{ lines: number; label: string }>
  foundTitle: string
  foundText: string
  swap: VerseSwap | null
}

interface VerseResponse {
  found?: number[]
  swap?: string
  beats?: Record<string, string>
}

const records = (value: unknown): Content[] =>
  Array.isArray(value) ? value.filter((entry): entry is Content => typeof entry === "object" && entry !== null) : []

/** Reads a line written the way a teacher would mark it: "but SOFT what LIGHT through YON-der". Capitals are strong. */
export const readBeat = (pattern: string): Syllable[] =>
  pattern.split(/\s+/).filter(Boolean).flatMap((word) => {
    const parts = word.split("-").filter(Boolean)
    return parts.map((part, index) => {
      const isStrong = part !== part.toLowerCase()
      const text = part.toLowerCase()
      return { text: text === "i" && parts.length === 1 ? "I" : text, isStrong, endsWord: index === parts.length - 1 }
    })
  })

/** The strong beats as a string of 1 and 0, the form an answer is kept in. */
export const beatKey = (beat: Syllable[]) => beat.map(({ isStrong }) => (isStrong ? "1" : "0")).join("")

export const hasBeats = ({ lines }: VersePattern) => lines.some(({ beat }) => beat.length > 0)

export function readVerse(content: Content): VersePattern {
  const swap = (content.swap ?? null) as Content | null
  const options = records(swap?.options).map((entry, index) => ({
    id: readString(entry.id) || String(index + 1),
    text: readString(entry.text),
    keepsRhyme: entry.keepsRhyme === true,
    note: readString(entry.note),
  })).filter(({ text }) => text)
  return {
    lines: records(content.lines).map((entry) => ({ by: readString(entry.by), text: readString(entry.text), rhyme: readString(entry.rhyme), beat: readBeat(readString(entry.beat)), note: readString(entry.note) })),
    parts: records(content.parts).map((entry) => ({ lines: readNumber(entry.lines, 0), label: readString(entry.label) })),
    foundTitle: readString(content.foundTitle),
    foundText: readString(content.foundText),
    swap: options.length > 0 ? { line: readNumber(swap?.line, 0), prompt: readString(swap?.prompt), options } : null,
  }
}

/** The word that carries the rhyme, apart from the punctuation after it. */
export function lastWord(text: string) {
  const match = /^(.*?)([\p{L}’'-]+)([^\p{L}]*)$/u.exec(text)
  return match ? { before: match[1]!, word: match[2]!, after: match[3]! } : { before: "", word: text, after: "" }
}

const rhymes = ({ lines }: VersePattern) =>
  lines.flatMap(({ rhyme }, index) => (rhyme && lines.some((line, other) => other !== index && line.rhyme === rhyme) ? [index] : []))

export const allFound = (verse: VersePattern, response: VerseResponse) =>
  rhymes(verse).every((index) => response.found?.includes(index))

export function describeVerse(verse: VersePattern, response: VerseResponse) {
  const swap = verse.swap?.options.find(({ id }) => id === response.swap)
  const beats = verse.lines.flatMap(({ text, beat }, index) => {
    const given = response.beats?.[index]
    return given?.includes("1") && beat.length > 0 ? [`${text} Strong beats marked on: ${beat.filter((_, place) => given[place] === "1").map((syllable) => syllable.text).join(", ")}.`] : []
  })
  return [
    ...beats,
    response.found?.length ? `Rhymes found in ${response.found.length} of ${rhymes(verse).length} lines.` : "",
    swap ? `Line ${verse.swap!.line + 1} changed to: ${swap.text}` : "",
  ].filter(Boolean).join("\n")
}

/** How far the student is with the beats, without which syllables they marked. */
export const describeBeatProgress = ({ lines }: VersePattern, { found = [], beats = {} }: VerseResponse) =>
  lines.flatMap(({ text, beat }, index) => {
    if (beat.length === 0) return []
    if (found.includes(index)) return [`The beat of "${text}" is right.`]
    return beats[index]?.includes("1") ? [`I am still working out the beat of "${text}".`] : []
  }).join("\n")

/** Two lines that rhyme and are not found yet, for a student who is stuck. */
export function nextPair(verse: VersePattern, found: number[]): [number, number] | null {
  for (const index of rhymes(verse)) {
    if (found.includes(index)) continue
    const partner = verse.lines.findIndex((line, other) => other !== index && line.rhyme === verse.lines[index]!.rhyme)
    if (partner !== -1) return [index, partner]
  }
  return null
}
