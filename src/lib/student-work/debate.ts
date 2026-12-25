import { readString } from "./card-content"

type Content = Record<string, unknown>

export interface Position {
  id: string
  label: string
  /** The strongest evidence against this position. */
  quote: string
  source: string
  challenge: string
}

export interface DebateCard {
  positions: Position[]
  task: string
}

const records = (value: unknown): Content[] =>
  Array.isArray(value) ? value.filter((entry): entry is Content => typeof entry === "object" && entry !== null) : []

export function readDebate(content: Content): DebateCard {
  return {
    task: readString(content.task),
    positions: records(content.positions).map((entry, index) => ({
      id: readString(entry.id) || String(index + 1),
      label: readString(entry.label),
      quote: readString(entry.quote),
      source: readString(entry.source),
      challenge: readString(entry.challenge),
    })).filter(({ label }) => label),
  }
}

const words = (text: string) => text.toLowerCase().replace(/[’']/g, "").match(/[\p{L}\p{N}]+/gu) ?? []

/** The longest run of words, three or more, that an answer takes from the passages. */
export function quotedWords(answer: string, passages: string[]): string {
  const given = words(answer)
  let best: string[] = []
  for (const passage of passages) {
    const source = ` ${words(passage).join(" ")} `
    for (let start = 0; start < given.length; start += 1) {
      let end = start + Math.max(3, best.length + 1)
      while (end <= given.length && source.includes(` ${given.slice(start, end).join(" ")} `)) {
        best = given.slice(start, end)
        end += 1
      }
    }
  }
  return best.join(" ")
}
