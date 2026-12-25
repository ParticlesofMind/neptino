/** Reads the poem a teacher pastes: who says each line, and how many lines each stanza has. */

import type { VerseLine } from "@/lib/student-work/verse"
import { readSpeeches } from "./passage"

export function readPoem(poem: string): { lines: Array<Pick<VerseLine, "by" | "text">>; stanzas: number[] } {
  const speeches = readSpeeches(poem)
  if (speeches.length > 0) {
    return { lines: speeches.flatMap(({ name, text }) => text.split("\n").map((row) => ({ by: name, text: row.trim() }))), stanzas: [] }
  }
  const stanzas = poem.trim().split(/\n\s*\n/).map((stanza) => stanza.split("\n").map((row) => row.trim()).filter(Boolean)).filter((rows) => rows.length > 0)
  return { lines: stanzas.flat().map((text) => ({ by: "", text })), stanzas: stanzas.length > 1 ? stanzas.map((rows) => rows.length) : [] }
}
