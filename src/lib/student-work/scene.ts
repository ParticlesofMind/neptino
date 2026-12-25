import { readNumber, readString } from "./card-content"

type Content = Record<string, unknown>

/** What choosing an option does to the stage. */
export interface Direction {
  id: string
  label: string
  /** 0 is touching, 100 is as far apart as the stage allows. */
  distance: number | null
  /** Seconds of silence before the next line. */
  hold: number
  pace: "slow" | "even" | "quick"
  /** What the text says back to this choice, and the words that say it. */
  answer: string
  evidence: string
}

export interface Line {
  kind: "line"
  by: string
  text: string
}

export interface Ask {
  kind: "ask"
  id: string
  question: string
  options: Direction[]
  /** A choice from an earlier scene that this one looks back at. */
  recall: { ask: string; notes: Record<string, string> } | null
}

const STAGES = ["candle", "forest", "daylight"] as const
export type StageName = (typeof STAGES)[number]

const LOOKS = ["gallant", "man", "king", "woman", "queen"] as const
export type Look = (typeof LOOKS)[number]

export interface Character {
  id: string
  name: string
  look: Look
}

export interface SceneScript {
  stage: StageName
  /** Other people in the background of a hall. */
  hasGuests: boolean
  place: string
  opening: string
  closing: string
  distance: number
  cast: [Character, Character] | null
  /** Palms raised towards each other, or arms at their sides. */
  arms: "raised" | "down"
  steps: Array<Line | Ask>
  basedOn: string
}

const records = (value: unknown): Content[] =>
  Array.isArray(value) ? value.filter((entry): entry is Content => typeof entry === "object" && entry !== null) : []

const PACES = new Set(["slow", "even", "quick"])

function readDirection(entry: Content, index: number): Direction {
  const pace = readString(entry.pace)
  return {
    id: readString(entry.id) || String(index + 1),
    label: readString(entry.label),
    distance: typeof entry.distance === "number" ? Math.min(100, Math.max(0, entry.distance)) : null,
    hold: Math.min(6, Math.max(0, readNumber(entry.hold, 0))),
    pace: PACES.has(pace) ? (pace as Direction["pace"]) : "even",
    answer: readString(entry.answer),
    evidence: readString(entry.evidence),
  }
}

function readRecall(value: unknown): Ask["recall"] {
  if (typeof value !== "object" || value === null) return null
  const { ask, notes } = value as Content
  if (!readString(ask) || typeof notes !== "object" || notes === null) return null
  return {
    ask: readString(ask),
    notes: Object.fromEntries(Object.entries(notes).map(([id, note]) => [id, readString(note)])),
  }
}

export function readScene(content: Content): SceneScript {
  const cast = records(content.cast).map((entry, index) => ({
    id: readString(entry.id),
    name: readString(entry.name),
    look: LOOKS.find((look) => look === entry.look) ?? (index === 0 ? "gallant" : "woman"),
  }))
  const steps = records(content.script).flatMap((entry, index): Array<Line | Ask> => {
    const text = readString(entry.text)
    if (text) return [{ kind: "line", by: readString(entry.say), text }]
    const options = records(entry.options).map(readDirection).filter((option) => option.label)
    if (options.length === 0) return []
    return [{
      kind: "ask",
      id: readString(entry.ask) || `ask-${index + 1}`,
      question: readString(entry.question),
      options,
      recall: readRecall(entry.recall),
    }]
  })
  return {
    stage: STAGES.find((stage) => stage === content.stage) ?? "candle",
    hasGuests: content.guests !== false,
    place: readString(content.place),
    opening: readString(content.opening),
    closing: readString(content.closing),
    distance: Math.min(100, Math.max(0, readNumber(content.distance, 80))),
    cast: cast[0] && cast[1] ? [cast[0], cast[1]] : null,
    arms: content.arms === "down" ? "down" : "raised",
    steps,
    basedOn: readString(content.basedOn),
  }
}

export const sceneAsks = (script: SceneScript) => script.steps.filter((step): step is Ask => step.kind === "ask")

export const chosen = (ask: Ask, directions: Record<string, string>) =>
  ask.options.find((option) => option.id === directions[ask.id])

/** How the stage stands at one step: the latest choice before it decides. */
export function stageAt(script: SceneScript, directions: Record<string, string>, index: number) {
  let distance = script.distance
  let pace: Direction["pace"] = "even"
  for (const step of script.steps.slice(0, index + 1)) {
    if (step.kind !== "ask") continue
    const option = chosen(step, directions)
    if (!option) continue
    if (option.distance !== null) distance = option.distance
    pace = option.pace
  }
  return { distance, pace }
}

export const isDirected = (script: SceneScript, directions: Record<string, string>) =>
  sceneAsks(script).every((ask) => chosen(ask, directions))
