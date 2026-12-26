/**
 * Turns a lesson card into plain text the lesson chat can read.
 *
 * Answer keys never leave this file: quiz cards contribute their question and
 * choices, but not which choice is correct, the feedback, or the sample answer.
 * Slide speaker notes are left out too, since they are written for the teacher.
 */

import { readDataset } from "@/lib/student-work/dataset"
import type { CardType } from "@/components/coursebuilder/create/types"

type CardContent = Record<string, unknown>

export interface CardMaterial {
  text: string
  /** True when the card asks the student to produce or choose an answer. */
  isStudentWork: boolean
}

const STUDENT_WORK_TYPES = new Set<CardType>([
  "interactive",
  "form",
  "games",
  "flashcards",
  "sorter",
  "scene",
  "verse",
  "debate",
  "voice-recorder",
  "text-editor",
  "code-editor",
  "whiteboard",
])

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": "\"",
  "&#39;": "'",
  "&amp;": "&",
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/div|\/blockquote)\b[^>]*>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n\s*/g, "\n")
    .trim()
}

function readText(content: CardContent, key: string): string {
  const value = content[key]
  return typeof value === "string" ? htmlToPlainText(value) : ""
}

function readRecords(value: unknown): CardContent[] {
  let list = value
  if (typeof list === "string") {
    try {
      list = JSON.parse(list)
    } catch {
      return []
    }
  }
  return Array.isArray(list)
    ? list.filter((entry): entry is CardContent => typeof entry === "object" && entry !== null)
    : []
}

function joinParts(parts: string[], separator = "\n"): string {
  return parts.filter(Boolean).join(separator)
}

/** Sorted so that the authored order, which can be the answer, is not revealed. */
function sortedList(records: CardContent[], key: string): string {
  return records
    .map((record) => readText(record, key))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))
    .join("; ")
}

function describeQuestion(content: CardContent): string {
  const interactionType = content.interactionType
  const hasChoices = interactionType !== "true-false" && interactionType !== "short-answer"
  const choices = hasChoices ? sortedList(readRecords(content.options), "text") : ""
  return joinParts([
    readText(content, "prompt"),
    interactionType === "true-false" ? "Choices: True; False" : "",
    choices ? `${interactionType === "ranking" ? "Items to rank" : "Choices"}: ${choices}` : "",
    // The hint is printed on the card for the student, so it is not a secret.
    readText(content, "hint") ? `Hint on the card: ${readText(content, "hint")}` : "",
  ])
}

/** Items the student puts in order. The authored order is the answer, so they are listed alphabetically. */
function describeOrdering(content: CardContent): string {
  const items = Array.isArray(content.items) ? content.items.filter((item): item is string => typeof item === "string") : []
  return items.length > 0 ? `Items, in no particular order: ${[...items].map(htmlToPlainText).sort((a, b) => a.localeCompare(b)).join("; ")}` : ""
}

function describeMatching(content: CardContent): string {
  const pairs = readRecords(content.pairs)
  const terms = sortedList(pairs, "term")
  const matches = sortedList(pairs, "match")
  return joinParts([
    readText(content, "instructions"),
    terms ? `Terms: ${terms}` : "",
    matches ? `Definitions to match (shuffled): ${matches}` : "",
    describeOrdering(content),
  ])
}

/** A fill-in text with its answers taken out: "[breathe]" becomes a gap. */
function describeFillIn(content: CardContent): string {
  const text = readText(content, "fillText")
  return text ? `Text with gaps: ${text.replace(/\[[^\]]*\]/g, "____")}` : ""
}

function describePlaces(records: CardContent[]): string {
  return joinParts(records.map((point) =>
    joinParts([joinParts([readText(point, "label"), readText(point, "date")], ", "), readText(point, "description")], ": ")))
}

function describeSimulation(content: CardContent): string {
  const variables = readRecords(content.variables).map((variable) => {
    const unit = readText(variable, "unit")
    return `${readText(variable, "label")} (${variable.min ?? "?"} to ${variable.max ?? "?"}${unit ? ` ${unit}` : ""})`
  })
  const results = readRecords(content.results).map((result) =>
    joinParts([readText(result, "label"), typeof result.formula === "string" ? `= ${result.formula}` : ""], " "))
  const changes = readRecords(content.time ? content.changes : []).map((change) =>
    joinParts([readText(change, "label"), typeof change.rate === "string" ? `changes by ${change.rate}` : ""], " "))
  const challenges = readRecords(content.challenges).map((challenge) => readText(challenge, "text"))
  return joinParts([
    readText(content, "prompt"),
    changes.length > 0 ? `It runs over time, with a moving picture. In each unit of time: ${changes.join("; ")}` : "",
    variables.length > 0 ? `The student moves: ${variables.join("; ")}` : "",
    results.length > 0 ? `And watches: ${results.join("; ")}` : "",
    challenges.length > 0 ? `Challenges: ${challenges.join(" | ")}` : "",
  ])
}

function describeForm(content: CardContent): string {
  return joinParts([
    readText(content, "prompt"),
    ...readRecords(content.fields).map((field) => {
      const options = Array.isArray(field.options) ? field.options.map(String).join("; ") : ""
      return joinParts([readText(field, "label"), options ? `(choices: ${options})` : ""], " ")
    }),
  ])
}

function describeTable(content: CardContent): string {
  const columns = Array.isArray(content.columns) ? content.columns.map(String).join(" | ") : ""
  const rows = Array.isArray(content.rows)
    ? content.rows.filter(Array.isArray).map((row) => (row as unknown[]).map(String).join(" | "))
    : []
  return joinParts([columns, ...rows])
}

function describeContent(cardType: CardType, content: CardContent): string {
  switch (cardType) {
    case "text":
      return readText(content, "text")
    case "document":
      return joinParts([
        readText(content, "excerpt"),
        ...readRecords(content.sections).map((section) =>
          joinParts([readText(section, "heading"), readText(section, "body")], ": ")),
      ])
    case "slides":
      return joinParts(readRecords(content.slides).map((slide) =>
        joinParts([readText(slide, "title"), readText(slide, "body")], ": ")))
    case "source-excerpt":
      return joinParts([
        readText(content, "excerpt"),
        readText(content, "context"),
        joinParts([readText(content, "citationTitle"), readText(content, "locator")], ", "),
      ])
    case "citation":
      return joinParts([
        joinParts([readText(content, "creator"), readText(content, "citationTitle"), readText(content, "year")], ", "),
        readText(content, "excerpt"),
        readText(content, "context"),
      ])
    case "bibliography":
      return joinParts(readRecords(content.entries).map((entry) =>
        joinParts([readText(entry, "creator"), readText(entry, "title"), readText(entry, "year")], ", ")))
    case "timeline":
      return joinParts(readRecords(content.events).map((event) =>
        joinParts([readText(event, "date"), readText(event, "label"), readText(event, "description")], " - ")))
    case "diagram": {
      const nodes = readRecords(content.nodes)
      const labelOf = (id: unknown) => readText(nodes.find((node) => node.id === id) ?? {}, "label")
      const edges = readRecords(content.edges)
        .map((edge) => joinParts([labelOf(edge.from), readText(edge, "label") || "then", labelOf(edge.to)], " "))
        .filter((edge) => !edge.startsWith("then") && !edge.endsWith("then"))
      return joinParts([
        readText(content, "caption"),
        joinParts(nodes.map((node) => readText(node, "label")), "; "),
        edges.length > 0 ? `Arrows: ${edges.join(". ")}` : "",
      ])
    }
    case "chart":
      return joinParts([
        content.predict === true ? "The student guesses which bar is longest before the figures show, so don't give the figures until they say they have looked." : "",
        describeTable(content),
        readText(content, "caption"),
        readText(content, "source") ? `Source: ${readText(content, "source")}` : "",
      ])
    case "table":
      return joinParts([describeTable(content), readText(content, "caption")])
    case "dataset": {
      const { fields, rows } = readDataset(content)
      return joinParts([readText(content, "description"), describeTable({ columns: fields, rows })])
    }
    case "legend":
      return joinParts(readRecords(content.items).map((item) => joinParts([readText(item, "label"), readText(item, "description")], ": ")))
    case "map":
      return joinParts([readText(content, "caption"), describePlaces(readRecords(content.points))])
    case "village-3d":
      return joinParts([readText(content, "prompt"), "Places to stand in it:", describePlaces(readRecords(content.stops))])
    case "rich-sim":
      return describeSimulation(content)
    case "form":
      return describeForm(content)
    case "chat":
      return joinParts([
        readText(content, "aiPersona") ? `A chat with a character: ${readText(content, "aiPersona")}` : "",
        readText(content, "topic"),
      ])
    case "interactive":
      return describeQuestion(content)
    case "games":
      return joinParts([describeMatching(content), describeFillIn(content)])
    case "flashcards":
    case "sorter":
      return describeMatching(content)
    case "code-snippet":
    case "code-editor":
      return joinParts([
        readText(content, "prompt"),
        readText(content, "caption"),
        // Code is not HTML, so it is passed through untouched.
        typeof content.code === "string" ? content.code.trim() : "",
      ])
    case "text-editor":
      return joinParts([readText(content, "prompt"), readText(content, "document")])
    case "scene":
      return joinParts([
        readText(content, "opening"),
        ...readRecords(content.script).map((step) => {
          const line = readText(step, "text")
          return line ? joinParts([readText(step, "say"), line], ": ") : `Decision for the student: ${readText(step, "question")}`
        }),
      ])
    case "verse":
      return joinParts([
        readText(content, "prompt"),
        readRecords(content.lines).some((line) => readText(line, "beat"))
          ? "The student marks the strong syllables in each line. Which ones they are is for the student to hear, so never say it."
          : "",
        ...readRecords(content.lines).map((line) => joinParts([readText(line, "by"), readText(line, "text")], ": ")),
      ])
    case "debate":
      return joinParts([
        readText(content, "prompt"),
        ...readRecords(content.positions).map((position) =>
          joinParts([`Position: ${readText(position, "label")}`, `Evidence against it: ${readText(position, "quote")}`], ". ")),
        readText(content, "task"),
      ])
    default:
      return joinParts([
        readText(content, "prompt"),
        readText(content, "caption") || readText(content, "alt"),
        readText(content, "transcript"),
      ])
  }
}

export function describeCard(cardType: CardType, content: CardContent): CardMaterial {
  return {
    text: describeContent(cardType, content),
    isStudentWork: STUDENT_WORK_TYPES.has(cardType),
  }
}
