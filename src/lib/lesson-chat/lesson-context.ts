/**
 * Works out where a chat card sits in a course and what surrounds it, so the
 * AI starts from the lesson instead of from a blank page.
 */

import type { CourseSession, DroppedCard, Task } from "@/components/coursebuilder/create/types"
import { resolveTemplatePartitions } from "@/lib/curriculum/template-partitions"
import { describeCard } from "./card-material"

export interface LessonMaterial {
  type: string
  title: string
  text: string
  isStudentWork: boolean
  /** True when the material belongs to the same task as the chat. */
  inCurrentTask: boolean
}

export interface LessonTopicOutline {
  topic: string
  objectives: Array<{ objective: string; tasks: string[] }>
}

export interface LessonContext {
  courseTitle: string
  moduleName: string
  lessonNumber: number
  lessonCount: number
  lessonTitle: string
  durationMinutes: number | null
  previousLessonTitle: string
  nextLessonTitle: string
  outline: LessonTopicOutline[]
  /** `stage` is the label of the task area the chat sits in, e.g. "Practice" or "Explore". */
  current: { topic: string; objective: string; task: string; stage: string }
  materials: LessonMaterial[]
}

/** Labels such as "Task 2" are what the builder fills in before a teacher names things. */
const PLACEHOLDER_LABEL = /^(session|lesson|module|topic|objective|task)\s*\d+$/i

function namedLabel(label: string | undefined): string {
  const trimmed = (label ?? "").trim()
  return PLACEHOLDER_LABEL.test(trimmed) ? "" : trimmed
}

/** The cards themselves: a layout gives way to everything nested in its slots. */
export function flattenCard(card: DroppedCard): DroppedCard[] {
  if (!card.cardType.startsWith("layout-")) return [card]
  const slots = (card.content.slots ?? {}) as Record<string, DroppedCard[]>
  return Object.keys(slots)
    .sort((a, b) => Number(a) - Number(b))
    .flatMap((key) => slots[key] ?? [])
    .flatMap(flattenCard)
}

function flattenTaskCards(task: Task): DroppedCard[] {
  return [...task.droppedCards]
    .sort((a, b) => a.order - b.order)
    .flatMap(flattenCard)
}

function toMaterial(card: DroppedCard, inCurrentTask: boolean): LessonMaterial {
  const title = typeof card.content.title === "string" ? card.content.title.trim() : ""
  return { type: card.cardType, title, inCurrentTask, ...describeCard(card.cardType, card.content) }
}

function buildOutline(session: CourseSession): LessonTopicOutline[] {
  return session.topics
    .map((topic) => ({
      topic: namedLabel(topic.label),
      objectives: topic.objectives
        .map((objective) => ({
          objective: namedLabel(objective.label),
          tasks: objective.tasks.map((task) => namedLabel(task.label)).filter(Boolean),
        }))
        .filter((entry) => entry.objective || entry.tasks.length > 0),
    }))
    .filter((entry) => entry.topic || entry.objectives.length > 0)
}

function resolveStageLabel(session: CourseSession, card: DroppedCard | undefined): string {
  if (!card) return ""
  const blockKey = card.blockKey ?? "content"
  return resolveTemplatePartitions(session.fieldEnabled?.[blockKey], blockKey)
    .find((partition) => partition.id === card.areaKind)?.label ?? ""
}

/** Returns null when the card is not placed in any lesson, e.g. in an editor preview. */
export function buildLessonContext(sessions: CourseSession[], cardId: string): LessonContext | null {
  for (const [sessionIndex, session] of sessions.entries()) {
    const placements = session.topics.flatMap((topic) =>
      topic.objectives.flatMap((objective) =>
        objective.tasks.map((task) => ({ topic, objective, task, cards: flattenTaskCards(task) }))))

    const home = placements.find(({ cards }) => cards.some((card) => card.id === cardId))
    if (!home) continue

    const topLevelCard = home.task.droppedCards.find((card) =>
      flattenCard(card).some((nested) => nested.id === cardId))

    return {
      courseTitle: session.courseTitle?.trim() ?? "",
      moduleName: namedLabel(session.moduleName),
      lessonNumber: session.order,
      lessonCount: sessions.length,
      lessonTitle: namedLabel(session.title),
      durationMinutes: session.durationMinutes ?? null,
      previousLessonTitle: namedLabel(sessions[sessionIndex - 1]?.title),
      nextLessonTitle: namedLabel(sessions[sessionIndex + 1]?.title),
      outline: buildOutline(session),
      current: {
        topic: namedLabel(home.topic.label),
        objective: namedLabel(home.objective.label),
        task: namedLabel(home.task.label),
        stage: resolveStageLabel(session, topLevelCard),
      },
      materials: placements.flatMap(({ task, cards }) =>
        cards
          .filter((card) => card.cardType !== "chat")
          .map((card) => toMaterial(card, task.id === home.task.id))
          .filter((material) => material.title || material.text)),
    }
  }

  return null
}
