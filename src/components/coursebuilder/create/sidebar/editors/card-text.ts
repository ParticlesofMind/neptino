import { readSpeeches } from "@/lib/card-draft/passage"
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

/** How the last word of a line sounds, guessed from its spelling. */
function ending(text: string) {
  const word = text.toLowerCase().replace(/[’']/g, "").match(/\p{L}+/gu)?.at(-1) ?? ""
  const match = /[aeiouy]+[^aeiouy]+e$|[aeiouy]+[^aeiouy]*$/.exec(word)
  return (match?.[0] ?? word).replace(/(.)\1+/g, "$1")
}

/** A letter for every line that seems to rhyme with another, and none for the rest. */
export function suggestRhymes(lines: string[]): string[] {
  const endings = lines.map(ending)
  const letters = new Map<string, string>()
  return endings.map((sound, index) => {
    if (!sound || !endings.some((other, at) => at !== index && other === sound)) return ""
    if (!letters.has(sound)) letters.set(sound, String.fromCharCode(65 + (letters.size % 26)))
    return letters.get(sound)!
  })
}

/** Turns a pasted poem into lines with suggested rhymes. Empty rows between stanzas become its parts. */
export function verseFromPoem(poem: string): { lines: Item[]; parts: Item[] } {
  const speeches = readSpeeches(poem)
  const rows = speeches.length > 0
    ? speeches.flatMap(({ name, text }) => text.split("\n").map((row) => ({ by: name, text: row.trim() })))
    : poem.split("\n").map((row) => ({ by: "", text: row.trim() })).filter(({ text }) => text)
  const rhymes = suggestRhymes(rows.map(({ text }) => text))
  const stanzas = speeches.length > 0 ? [] : poem.trim().split(/\n\s*\n/).map((stanza) => stanza.split("\n").filter((row) => row.trim()).length)
  return {
    lines: rows.map((row, index) => ({ ...row, rhyme: rhymes[index] })),
    parts: stanzas.length > 1 ? stanzas.map((lines) => ({ lines, label: "" })) : [],
  }
}
