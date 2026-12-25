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
  ])
}

function describeMatching(content: CardContent): string {
  const pairs = readRecords(content.pairs)
  const terms = sortedList(pairs, "term")
  const matches = sortedList(pairs, "match")
  return joinParts([
    readText(content, "instructions"),
    terms ? `Terms: ${terms}` : "",
    matches ? `Definitions to match (shuffled): ${matches}` : "",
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
      return joinParts([readText(content, "creator"), readText(content, "year")], ", ")
    case "bibliography":
      return joinParts(readRecords(content.entries).map((entry) =>
        joinParts([readText(entry, "creator"), readText(entry, "title"), readText(entry, "year")], ", ")))
    case "timeline":
      return joinParts(readRecords(content.events).map((event) =>
        joinParts([readText(event, "date"), readText(event, "label"), readText(event, "description")], " - ")))
    case "diagram":
      return joinParts(readRecords(content.nodes).map((node) => readText(node, "label")), "; ")
    case "chart":
    case "table":
      return describeTable(content)
    case "dataset": {
      const { fields, rows } = readDataset(content)
      return joinParts([readText(content, "description"), describeTable({ columns: fields, rows })])
    }
    case "legend":
      return joinParts(readRecords(content.items).map((item) => joinParts([readText(item, "label"), readText(item, "description")], ": ")))
    case "interactive":
      return describeQuestion(content)
    case "games":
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
