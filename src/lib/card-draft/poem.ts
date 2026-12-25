/** Reads the poem a teacher pastes: its lines, its stanzas, and a first guess at its rhymes. */

import { lastWord, type VerseLine } from "@/lib/student-work/verse"
import { readSpeeches } from "./passage"

/** How the last word of a line sounds, guessed from its spelling. */
export function ending(text: string) {
  const word = text.toLowerCase().replace(/[’']/g, "").match(/\p{L}+/gu)?.at(-1) ?? ""
  const match = /[aeiouy]+[^aeiouy]+e$|[aeiouy]+[^aeiouy]*$/.exec(word)
  return (match?.[0] ?? word).replace(/(.)\1+/g, "$1")
}

/** A letter for every line that seems to rhyme with another, and none for the rest. */
export function suggestRhymes(lines: string[]): string[] {
  const endings = lines.map(ending)
  return lettersFor(endings.map((sound, index) => (sound && endings.some((other, at) => at !== index && other === sound) ? sound : "")))
}

/** Turns names for sounds into A, B, C, in the order they are first heard. */
export function lettersFor(sounds: string[]): string[] {
  const letters = new Map<string, string>()
  return sounds.map((sound) => {
    if (!sound) return ""
    if (!letters.has(sound)) letters.set(sound, String.fromCharCode(65 + (letters.size % 26)))
    return letters.get(sound)!
  })
}

/** The lines without their rhymes, and how many lines each stanza has when there is more than one. */
export function readPoem(poem: string): { lines: Array<Omit<VerseLine, "rhyme">>; stanzas: number[] } {
  const speeches = readSpeeches(poem)
  if (speeches.length > 0) {
    return { lines: speeches.flatMap(({ name, text }) => text.split("\n").map((row) => ({ by: name, text: row.trim() }))), stanzas: [] }
  }
  const stanzas = poem.trim().split(/\n\s*\n/).map((stanza) => stanza.split("\n").map((row) => row.trim()).filter(Boolean)).filter((rows) => rows.length > 0)
  return { lines: stanzas.flat().map((text) => ({ by: "", text })), stanzas: stanzas.length > 1 ? stanzas.map((rows) => rows.length) : [] }
}

export const endWord = (line: string) => lastWord(line).word.toLowerCase()
