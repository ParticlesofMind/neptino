import { readNumber, readString } from "@/lib/student-work/card-content"
import { compileFormula, type Formula, type Scope } from "./formula"

export type ModelVariable = { id: string; label: string; unit: string; min: number; max: number; step: number; value: number }
export type ModelResult = { id: string; label: string; unit: string; decimals: number; formula: string }
export type ModelChallenge = { text: string; formula: string }
export type Model = {
  variables: ModelVariable[]
  results: ModelResult[]
  graph: { x: string; y: string } | null
  challenges: ModelChallenge[]
}

type Fields = Record<string, unknown>

export function readRecords(value: unknown): Fields[] {
  return Array.isArray(value) ? value.filter((entry): entry is Fields => typeof entry === "object" && entry !== null && !Array.isArray(entry)) : []
}

export function readModel(content: Fields): Model {
  const graph = readRecords([content.graph])[0]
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
      decimals: Math.min(6, Math.max(0, Math.round(readNumber(entry.decimals, 0)))),
      formula: readString(entry.formula),
    })),
    graph: graph && readString(graph.x) && readString(graph.y) ? { x: readString(graph.x), y: readString(graph.y) } : null,
    challenges: readRecords(content.challenges).map((entry) => ({ text: readString(entry.text), formula: readString(entry.formula) })),
  }
}

export type CompiledModel = {
  /** Every name with its number. A result whose formula is wrong is NaN. */
  evaluate: (values: Scope) => Scope
  isMet: (challenge: number, scope: Scope) => boolean
  /** What is wrong with each formula, or null. In the order of the lists. */
  resultErrors: (string | null)[]
  challengeErrors: (string | null)[]
}

function compileOrExplain(text: string, names: string[]): { formula: Formula | null; error: string | null } {
  if (!text.trim()) return { formula: null, error: "Write a formula" }
  try {
    return { formula: compileFormula(text, names), error: null }
  } catch (error) {
    return { formula: null, error: error instanceof Error ? error.message : "This formula can't be read" }
  }
}

/** A result may use the variables and the results above it. */
export function compileModel(model: Model): CompiledModel {
  const names = model.variables.map((variable) => variable.id)
  const results = model.results.map((result) => {
    const compiled = compileOrExplain(result.formula, names)
    names.push(result.id)
    return { id: result.id, ...compiled }
  })
  const challenges = model.challenges.map((challenge) => compileOrExplain(challenge.formula, names))
  return {
    evaluate(values) {
      const scope: Scope = { ...values }
      for (const { id, formula } of results) scope[id] = formula ? formula(scope) : Number.NaN
      return scope
    },
    isMet: (index, scope) => Boolean(challenges[index]?.formula?.(scope)),
    resultErrors: results.map((result) => result.error),
    challengeErrors: challenges.map((challenge) => challenge.error),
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
