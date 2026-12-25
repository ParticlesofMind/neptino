import { readSpeeches } from "@/lib/card-draft/passage"
import { readPoem } from "@/lib/card-draft/poem"
import { suggestRhymes, type RhymeBook } from "@/lib/card-draft/rhymes"
import { readString } from "@/lib/student-work/card-content"

export type Item = Record<string, unknown>

export const readItems = (value: unknown): Item[] =>
  Array.isArray(value) ? value.filter((entry): entry is Item => typeof entry === "object" && entry !== null) : []

export const newId = () => crypto.randomUUID().slice(0, 8)

export const isLine = (step: Item) => "say" in step || "text" in step

export const newChoice = (): Item => ({ id: newId(), label: "", distance: null, hold: 0, pace: "even", evidence: "", answer: "" })
export const newDecision = (): Item => ({ ask: newId(), question: "", options: [newChoice(), newChoice(), newChoice()] })

/** Turns a pasted passage into the lines of a scene. A stage holds two people, so anyone else is left out. */
export function sceneFromPassage(passage: string, cast: Item[]): { cast: Item[]; script: Item[]; leftOut: number } {
  const ids = [0, 1].map((index) => readString(cast[index]?.id) || newId())
  const speeches = readSpeeches(passage)
  if (speeches.length === 0) {
    const parts = passage.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    return {
      cast: ids.map((id, index) => ({ name: "", ...cast[index], id })),
      script: parts.map((text, index) => ({ say: ids[index % 2], text })),
      leftOut: 0,
    }
  }
  const names = [...new Set(speeches.map(({ name }) => name))].slice(0, 2)
  const kept = speeches.filter(({ name }) => names.includes(name))
  return {
    cast: ids.map((id, index) => ({ ...cast[index], id, name: names[index] ?? readString(cast[index]?.name) })),
    script: kept.map(({ name, text }) => ({ say: ids[names.indexOf(name)], text })),
    leftOut: speeches.length - kept.length,
  }
}

/** Turns a pasted poem into lines with suggested rhymes. Empty rows between stanzas become its parts. */
export function verseFromPoem(poem: string, book: RhymeBook | null = null): { lines: Item[]; parts: Item[] } {
  const { lines, stanzas } = readPoem(poem)
  const rhymes = suggestRhymes(lines.map(({ text }) => text), book)
  return {
    lines: lines.map((line, index) => ({ ...line, rhyme: rhymes[index] })),
    parts: stanzas.map((count) => ({ lines: count, label: "" })),
  }
}
