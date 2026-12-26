import { readNumber, readString } from "@/lib/student-work/card-content"
import { isFigure, type FigureName } from "./figures"
import { compileFormula, type Formula, type Scope } from "./formula"

export type ModelVariable = { id: string; label: string; unit: string; min: number; max: number; step: number; value: number }
export type ModelResult = { id: string; label: string; unit: string; decimals: number; formula: string }
export type ModelChallenge = { text: string; formula: string }
/** Something that changes while time passes: where it starts, and how much it changes in one unit of time. */
export type ModelChange = { id: string; label: string; unit: string; decimals: number; start: string; rate: string }
/** speed is how much time passes in one real second. The run ends at `end`, or as soon as the stop formula is true. */
export type ModelTime = { unit: string; speed: number; end: number; stop: string }

/** What each kind of shape needs. Every field is a formula. */
export const SHAPE_FIELDS = {
  dot: ["x", "y", "size"],
  line: ["x", "y", "x2", "y2"],
  box: ["x", "y", "width", "height"],
  label: ["x", "y"],
  crowd: ["count", "skip", "x", "y", "width", "height"],
} as const
export type ShapeKind = keyof typeof SHAPE_FIELDS
export type ShapeLook = "ink" | "soft" | "outline"
/** figure is what a dot, or each one in a crowd, is drawn as. Null for a plain dot. */
export type ModelShape = { kind: ShapeKind; look: ShapeLook; figure: FigureName | null; trail: boolean; text: string; formulas: Record<string, string> }
/** The edges are in the units of the formulas. */
export type ModelPicture = { left: number; right: number; bottom: number; top: number; shapes: ModelShape[] }

export type Model = {
  variables: ModelVariable[]
  results: ModelResult[]
  /** x is a slider, or "time". also is a second line, only drawn over time. */
  graph: { x: string; y: string; also: string } | null
  challenges: ModelChallenge[]
  /** Null when the simulation stands still. */
  time: ModelTime | null
  changes: ModelChange[]
  picture: ModelPicture | null
}

type Fields = Record<string, unknown>

export function readRecords(value: unknown): Fields[] {
  return Array.isArray(value) ? value.filter((entry): entry is Fields => typeof entry === "object" && entry !== null && !Array.isArray(entry)) : []
}

const readDecimals = (value: unknown) => Math.min(6, Math.max(0, Math.round(readNumber(value, 0))))

function readPicture(value: unknown): ModelPicture | null {
  const picture = readRecords([value])[0]
  const shapes = readRecords(picture?.shapes).flatMap((entry): ModelShape[] => {
    const kind = readString(entry.kind)
    if (!Object.hasOwn(SHAPE_FIELDS, kind)) return []
    const look = readString(entry.look)
    const figure = readString(entry.figure)
    return [{
      kind: kind as ShapeKind,
      look: look === "soft" || look === "outline" ? look : "ink",
      figure: isFigure(figure) ? figure : null,
      trail: entry.trail === true,
      text: readString(entry.text),
      formulas: Object.fromEntries(SHAPE_FIELDS[kind as ShapeKind].map((field) => [field, readString(entry[field])])),
    }]
  })
  if (shapes.length === 0) return null
  const [left, bottom] = [readNumber(picture.left, 0), readNumber(picture.bottom, 0)]
  const [right, top] = [readNumber(picture.right, 10), readNumber(picture.top, 6)]
  return { left, bottom, right: right > left ? right : left + 1, top: top > bottom ? top : bottom + 1, shapes }
}

export function readModel(content: Fields): Model {
  const graph = readRecords([content.graph])[0]
  const time = readRecords([content.time])[0]
  return {
    variables: readRecords(content.variables).map((entry) => {
      const min = readNumber(entry.min, 0)
      const max = Math.max(min, readNumber(entry.max, 100))
      return {
        id: readString(entry.id),
        label: readString(entry.label),
        unit: readString(entry.unit),
        min,
        max,
        step: Math.abs(readNumber(entry.step, 1)) || 1,
        value: Math.min(max, Math.max(min, readNumber(entry.value, min))),
      }
    }),
    results: readRecords(content.results).map((entry) => ({
      id: readString(entry.id),
      label: readString(entry.label),
      unit: readString(entry.unit),
      decimals: readDecimals(entry.decimals),
      formula: readString(entry.formula),
    })),
    graph: graph && readString(graph.x) && readString(graph.y) ? { x: readString(graph.x), y: readString(graph.y), also: readString(graph.also) } : null,
    challenges: readRecords(content.challenges).map((entry) => ({ text: readString(entry.text), formula: readString(entry.formula) })),
    time: time ? {
      unit: readString(time.unit),
      speed: Math.abs(readNumber(time.speed, 1)) || 1,
      end: Math.abs(readNumber(time.end, 20)) || 20,
      stop: readString(time.stop),
    } : null,
    changes: time ? readRecords(content.changes).map((entry) => ({
      id: readString(entry.id),
      label: readString(entry.label),
      unit: readString(entry.unit),
      decimals: readDecimals(entry.decimals),
      start: readString(entry.start),
      rate: readString(entry.rate),
    })) : [],
    picture: time ? readPicture(content.picture) : null,
  }
}

export type CompiledModel = {
  /** Every name with its number, at the start. A result whose formula is wrong is NaN. */
  evaluate: (values: Scope) => Scope
  /** Works out the results again, in place. */
  settle: (scope: Scope) => void
  /** What each change starts at and changes by, and what each shape looks like. A wrong formula counts as 0. */
  changes: { id: string; start: Formula; rate: Formula }[]
  shapes: Record<string, Formula>[]
  isStopped: (scope: Scope) => boolean
  isMet: (challenge: number, scope: Scope) => boolean
  /** What is wrong with each formula, or null. In the order of the lists. */
  resultErrors: (string | null)[]
  challengeErrors: (string | null)[]
  changeErrors: { start: string | null; rate: string | null }[]
  shapeErrors: Record<string, string | null>[]
  stopError: string | null
}

const nothing: Formula = () => 0

function compileOrExplain(text: string, names: string[]): { formula: Formula | null; error: string | null } {
  if (!text.trim()) return { formula: null, error: "Write a formula" }
  try {
    return { formula: compileFormula(text, names), error: null }
  } catch (error) {
    return { formula: null, error: error instanceof Error ? error.message : "This formula can't be read" }
  }
}

/**
 * What a change starts at may use the sliders. A result may also use time, the changes and the results above it.
 * How fast something changes, the picture, the stop and the challenges may use everything.
 */
export function compileModel(model: Model): CompiledModel {
  const names = model.variables.map((variable) => variable.id)
  const starts = model.changes.map((change) => compileOrExplain(change.start, [...names]))
  if (model.time) names.push("time")
  names.push(...model.changes.map((change) => change.id))
  const results = model.results.map((result) => {
    const compiled = compileOrExplain(result.formula, names)
    names.push(result.id)
    return { id: result.id, ...compiled }
  })
  const challenges = model.challenges.map((challenge) => compileOrExplain(challenge.formula, names))
  const rates = model.changes.map((change) => compileOrExplain(change.rate, names))
  const stop = model.time?.stop.trim() ? compileOrExplain(model.time.stop, names) : null
  const shapes = (model.picture?.shapes ?? []).map((shape) =>
    Object.entries(shape.formulas).map(([field, formula]) => [field, field === "skip" && !formula.trim() ? { formula: nothing, error: null } : compileOrExplain(formula, names)] as const))

  const settle = (scope: Scope) => {
    for (const { id, formula } of results) scope[id] = formula ? formula(scope) : Number.NaN
  }
  const changes = model.changes.map(({ id }, index) => ({ id, start: starts[index].formula ?? nothing, rate: rates[index].formula ?? nothing }))
  return {
    evaluate(values) {
      const scope: Scope = { ...values }
      const from = changes.map(({ start }) => start(scope))
      if (model.time) scope.time = 0
      changes.forEach(({ id }, index) => { scope[id] = from[index] })
      settle(scope)
      return scope
    },
    settle,
    changes,
    shapes: shapes.map((fields) => Object.fromEntries(fields.map(([field, { formula }]) => [field, formula ?? nothing]))),
    isStopped: (scope) => Boolean(stop?.formula?.(scope)),
    isMet: (index, scope) => Boolean(challenges[index]?.formula?.(scope)),
    resultErrors: results.map((result) => result.error),
    challengeErrors: challenges.map((challenge) => challenge.error),
    changeErrors: model.changes.map((_, index) => ({ start: starts[index].error, rate: rates[index].error })),
    shapeErrors: shapes.map((fields) => Object.fromEntries(fields.map(([field, { error }]) => [field, error]))),
    stopError: stop?.error ?? null,
  }
}

/** "£1,200", "35%", "3,000 people". */
export function formatAmount(value: number, unit: string, decimals = 0): string {
  if (!Number.isFinite(value)) return "–"
  const number = new Intl.NumberFormat("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Math.abs(value))
  const sign = value < 0 && /[1-9]/.test(number) ? "−" : ""
  if (/^[£$€¥]$/.test(unit)) return `${sign}${unit}${number}`
  if (/^[%°]/.test(unit)) return `${sign}${number}${unit}`
  return `${sign}${number}${unit ? ` ${unit}` : ""}`
}

export const stepDecimals = (step: number) => (String(step).split(".")[1] ?? "").length
