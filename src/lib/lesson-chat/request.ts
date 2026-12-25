/** Validation for the lesson chat request, which arrives from the browser. */

import type { LessonContext, LessonMaterial, LessonTopicOutline } from "./lesson-context"
import type { AtlasRequest } from "./atlas"
import type { CardFocus } from "./card-focus"
import type { ChatMode, LessonChatSettings } from "./system-prompt"

export interface LessonChatMessage {
  role: "assistant" | "user"
  content: string
}

export interface LessonChatRequest {
  model: string
  settings: LessonChatSettings
  context: LessonContext | null
  messages: LessonChatMessage[]
}

const CHAT_MODES: readonly ChatMode[] = ["socratic", "roleplay", "qa", "tutor"]
const DIFFICULTIES = ["beginner", "intermediate", "advanced"]

const LABEL_LIMIT = 300
const CARD_TEXT_LIMIT = 2_000
const MATERIAL_TEXT_LIMIT = 20_000
const ANSWER_LIMIT = 4_000
const SELECTION_LIMIT = 600
const LIST_LIMIT = 100
/** Bounds what one request can cost. */
const MESSAGE_LIMIT = 20
const MESSAGE_TEXT_LIMIT = 2_000

type Raw = Record<string, unknown>

function asRecord(value: unknown): Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Raw) : {}
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value.slice(0, LIST_LIMIT) : []
}

function asText(value: unknown, limit = LABEL_LIMIT): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : ""
}

function asCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0
}

function parseSettings(value: unknown): LessonChatSettings {
  const raw = asRecord(value)
  const difficulty = asText(raw.difficulty)
  return {
    persona: asText(raw.persona) || "AI Tutor",
    mode: CHAT_MODES.find((mode) => mode === raw.mode) ?? "qa",
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : "intermediate",
    topic: asText(raw.topic, CARD_TEXT_LIMIT),
    learningObjectives: asText(raw.learningObjectives, CARD_TEXT_LIMIT),
  }
}

function parseOutline(value: unknown): LessonTopicOutline[] {
  return asList(value).map(asRecord).map((topic) => ({
    topic: asText(topic.topic),
    objectives: asList(topic.objectives).map(asRecord).map((objective) => ({
      objective: asText(objective.objective),
      tasks: asList(objective.tasks).map((task) => asText(task)).filter(Boolean),
    })),
  }))
}

function parseMaterial(value: unknown): LessonMaterial {
  const raw = asRecord(value)
  return {
    type: asText(raw.type),
    title: asText(raw.title),
    text: asText(raw.text, MATERIAL_TEXT_LIMIT),
    isStudentWork: raw.isStudentWork === true,
    inCurrentTask: raw.inCurrentTask === true,
  }
}

function parseContext(value: unknown): LessonContext | null {
  if (typeof value !== "object" || value === null) return null
  const raw = asRecord(value)
  const current = asRecord(raw.current)
  return {
    courseTitle: asText(raw.courseTitle),
    moduleName: asText(raw.moduleName),
    lessonNumber: asCount(raw.lessonNumber) || 1,
    lessonCount: asCount(raw.lessonCount),
    lessonTitle: asText(raw.lessonTitle),
    durationMinutes: asCount(raw.durationMinutes) || null,
    previousLessonTitle: asText(raw.previousLessonTitle),
    nextLessonTitle: asText(raw.nextLessonTitle),
    outline: parseOutline(raw.outline),
    current: {
      topic: asText(current.topic),
      objective: asText(current.objective),
      task: asText(current.task),
      stage: asText(current.stage),
    },
    materials: asList(raw.materials).map(parseMaterial),
  }
}

function parseCard(value: unknown): CardFocus | null {
  if (typeof value !== "object" || value === null) return null
  const raw = asRecord(value)
  return {
    title: asText(raw.title),
    text: asText(raw.text, CARD_TEXT_LIMIT),
    isTask: raw.isTask === true,
    isClosed: raw.isClosed === true,
    answer: asText(raw.answer, ANSWER_LIMIT),
    answerWithheld: raw.answerWithheld === true,
    handedIn: raw.handedIn === true,
    result: asText(raw.result),
  }
}

/** Only student and assistant turns are accepted, so a request cannot add its own system message. */
function parseMessages(value: unknown): LessonChatMessage[] {
  if (!Array.isArray(value)) return []
  return value.slice(-MESSAGE_LIMIT).map(asRecord).flatMap((message): LessonChatMessage[] => {
    const content = typeof message.content === "string" ? message.content.slice(0, MESSAGE_TEXT_LIMIT) : ""
    if (!content.trim()) return []
    return message.role === "user" || message.role === "assistant" ? [{ role: message.role, content }] : []
  })
}

export function parseLessonChatRequest(body: unknown): LessonChatRequest {
  const raw = asRecord(body)
  return {
    model: asText(raw.model),
    settings: parseSettings(raw.settings),
    context: parseContext(raw.context),
    messages: parseMessages(raw.messages),
  }
}

export function parseAtlasRequest(body: unknown): AtlasRequest {
  const raw = asRecord(body)
  const selection = asRecord(raw.selection)
  const isComment = selection.isComment === true
  const text = asText(selection.text, isComment ? CARD_TEXT_LIMIT : SELECTION_LIMIT)
  return {
    lesson: parseContext(raw.lesson),
    card: parseCard(raw.card),
    selection: text ? { text, sentence: asText(selection.sentence, SELECTION_LIMIT), isMine: selection.isMine === true, isComment } : null,
    messages: parseMessages(raw.messages),
    courseId: asText(raw.courseId),
    isReview: raw.isReview === true,
  }
}
