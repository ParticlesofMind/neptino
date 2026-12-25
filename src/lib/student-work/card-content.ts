/** Reads the content of activity cards, which is loosely shaped JSON written by the card editors. */

export type AssessmentOption = {
  text: string
  correct?: boolean
  feedback?: string
}

export type FormField = {
  id: string
  label: string
  type: "text" | "textarea" | "number" | "select"
  required?: boolean
  options?: string[]
}

export type Pair = {
  term: string
  match: string
}

export function readString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback
}

export function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

export function parseOptions(raw: unknown): AssessmentOption[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry): AssessmentOption | null => {
      if (!entry || typeof entry !== "object") return null
      const data = entry as Record<string, unknown>
      const text = readString(data.text).trim()
      if (!text) return null
      return {
        text,
        correct: typeof data.correct === "boolean" ? data.correct : false,
        feedback: readString(data.feedback),
      }
    })
    .filter((entry): entry is AssessmentOption => entry !== null)
}

export function parsePairs(raw: unknown): Pair[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry): Pair | null => {
      if (!entry || typeof entry !== "object") return null
      const data = entry as Record<string, unknown>
      const term = readString(data.term).trim()
      const match = readString(data.match).trim()
      if (!term && !match) return null
      return { term: term || "Term", match: match || "Match" }
    })
    .filter((entry): entry is Pair => entry !== null)
}

export function parseItems(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw.map(String).map((item) => item.trim()).filter(Boolean)
}

export function parseFields(raw: unknown): FormField[] {
  if (!Array.isArray(raw)) {
    return [{ id: "response", label: "Response", type: "textarea", required: true }]
  }

  const fields = raw
    .map((entry, index): FormField | null => {
      if (!entry || typeof entry !== "object") return null
      const data = entry as Record<string, unknown>
      const label = readString(data.label).trim()
      if (!label) return null
      const rawType = readString(data.type, "text")
      const type = rawType === "textarea" || rawType === "number" || rawType === "select" ? rawType : "text"
      return {
        id: readString(data.id, `field-${index + 1}`),
        label,
        type,
        required: Boolean(data.required),
        options: parseItems(data.options),
      }
    })
    .filter((entry): entry is FormField => entry !== null)

  return fields.length > 0 ? fields : [{ id: "response", label: "Response", type: "textarea", required: true }]
}

export function move<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  if (target < 0 || target >= items.length) return items
  const next = [...items]
  ;[next[index], next[target]] = [next[target]!, next[index]!]
  return next
}
