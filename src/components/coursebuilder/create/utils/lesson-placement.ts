/**
 * Where a card may go in a lesson. Shared by drag and drop and by tapping,
 * so both follow the same rules. Pure functions, no store access.
 */

import { withDefaultSourceProvenance } from "@/lib/atlas/source-provenance"
import { resolveTemplatePartitions } from "@/lib/curriculum/template-partitions"
import { ALL_TEMPLATE_TYPES, getDefaultBlocksForType, type TemplateType } from "@/lib/curriculum/template-blocks"
import { LAYOUT_DEFS, type LayoutKind, type SlotSpec } from "../cards/card-types/LayoutCard"
import { DEFAULT_TASK_SUFFIX } from "../blocks/contentBlockUtils"
import type {
  BlockKey,
  CardId,
  CardType,
  CourseSession,
  DroppedCard,
  DroppedCardId,
  SessionId,
  Task,
  TaskAreaKind,
  TaskId,
} from "../types"
import { getDefaultCardDimensions } from "./cardDefaults"

export interface CardSource {
  cardId: CardId
  cardType: CardType
  title?: string
  content?: Record<string, unknown>
  dimensions?: { width: number; height: number }
}

export interface AreaTarget {
  kind: "area"
  sessionId: SessionId
  taskId: TaskId
  areaKind: TaskAreaKind
  blockKey: BlockKey
}

export interface SlotTarget {
  kind: "slot"
  sessionId: SessionId
  taskId: TaskId
  layoutCardId: DroppedCardId
  slotIndex: number
}

export type PlacementTarget = AreaTarget | SlotTarget

export interface LessonArea {
  target: AreaTarget
  label: string
  cards: DroppedCard[]
}

export interface LessonTask {
  id: TaskId
  topic: string
  objective: string
  label: string
  areas: LessonArea[]
}

export interface LessonBlock {
  key: BlockKey
  label: string
  tasks: LessonTask[]
}

const CARD_BLOCKS: Array<{ key: BlockKey; label: string }> = [
  { key: "content", label: "Content" },
  { key: "assignment", label: "Assignment" },
  { key: "scoring", label: "Scoring" },
]

export const isLayoutType = (cardType: string) => cardType.startsWith("layout-")

export function layoutSlots(cardType: CardType): SlotSpec[] {
  return LAYOUT_DEFS[cardType.replace("layout-", "") as LayoutKind]?.slots ?? []
}

export function slotCards(layoutCard: DroppedCard, slotIndex: number): DroppedCard[] {
  const slots = (layoutCard.content.slots ?? {}) as Record<string, DroppedCard[]>
  return slots[slotIndex] ?? []
}

export const slotHasRoom = (spec: Pick<SlotSpec, "maxCards">, count: number) => count < (spec.maxCards ?? 1)

/** Only "hard" slots refuse a card type. "Soft" ones just prefer some. */
export function slotTakesType(spec: SlotSpec, cardType: CardType): boolean {
  if (isLayoutType(cardType)) return false
  return spec.constraint !== "hard" || spec.accepts.length === 0 || spec.accepts.includes(cardType)
}

/** Index of the slot a card fits best: preferred type first, then any slot that allows it. */
export function findOpenSlot(layoutCard: DroppedCard, cardType: CardType): number {
  const open = layoutSlots(layoutCard.cardType)
    .map((spec, index) => ({ spec, index }))
    .filter(({ spec, index }) => slotHasRoom(spec, slotCards(layoutCard, index).length) && slotTakesType(spec, cardType))
  return (open.find(({ spec }) => spec.accepts.includes(cardType)) ?? open[0])?.index ?? -1
}

/** A new card has to sit in a layout when its task is empty or holds only layouts. */
export function needsLayout(task: Pick<Task, "droppedCards"> | undefined, cardType: CardType): boolean {
  if (!task || isLayoutType(cardType)) return false
  return task.droppedCards.every((card) => isLayoutType(card.cardType))
}

export function orderBetween(previous?: number, next?: number): number | null {
  if (previous !== undefined && next !== undefined && next > previous) return previous + (next - previous) / 2
  if (previous !== undefined) return previous + 1
  if (next !== undefined) return next - 1
  return null
}

/** Ready-made compositions share one content object, so each placed copy needs its own inner cards. */
function withFreshSlots(content: Record<string, unknown>, taskId: TaskId): Record<string, unknown> {
  const slots = content.slots
  if (!slots || typeof slots !== "object" || Array.isArray(slots)) return content
  return {
    ...content,
    slots: Object.fromEntries(
      Object.entries(slots as Record<string, DroppedCard[]>).map(([index, cards]) => [
        index,
        cards.map((card) => ({ ...card, id: crypto.randomUUID() as DroppedCardId, taskId })),
      ]),
    ),
  }
}

export function buildDroppedCard(source: CardSource, target: PlacementTarget, order: number, id?: DroppedCardId): DroppedCard {
  const content = withDefaultSourceProvenance(source.content ?? { title: source.title ?? "" })
  return {
    id: id ?? (crypto.randomUUID() as DroppedCardId),
    cardId: source.cardId,
    cardType: source.cardType,
    taskId: target.taskId,
    areaKind: target.kind === "area" ? target.areaKind : "instruction",
    ...(target.kind === "area" ? { blockKey: target.blockKey } : {}),
    position: { x: 0, y: 0 },
    dimensions: source.dimensions ?? getDefaultCardDimensions(source.cardType),
    content: id ? content : withFreshSlots(content, target.taskId),
    order,
  }
}

export function findTask(session: CourseSession | undefined, taskId: TaskId): Task | undefined {
  for (const topic of session?.topics ?? []) {
    for (const objective of topic.objectives) {
      const task = objective.tasks.find((entry) => entry.id === taskId)
      if (task) return task
    }
  }
  return undefined
}

/** Finds a placed card, also inside a layout, and the lesson it belongs to. */
export function findPlacedCard(sessions: CourseSession[], taskId: string, cardId: string) {
  for (const session of sessions) {
    for (const placed of findTask(session, taskId as TaskId)?.droppedCards ?? []) {
      const inside = Object.values((placed.content.slots ?? {}) as Record<string, DroppedCard[]>).flat()
      const card = [placed, ...inside].find((entry) => entry.id === cardId)
      if (card) return { sessionId: session.id, taskId: taskId as TaskId, card }
    }
  }
  return null
}

/** The lesson as a list: blocks, their tasks, and the areas that hold cards. Matches what the pages show. */
export function outlineLesson(session: CourseSession): LessonBlock[] {
  const type = ALL_TEMPLATE_TYPES.includes(session.templateType as TemplateType)
    ? (session.templateType as TemplateType)
    : "lesson"
  const used = getDefaultBlocksForType(type) as string[]
  const tasks = session.topics.flatMap((topic) =>
    topic.objectives.flatMap((objective) =>
      objective.tasks.map((task) => ({ task, topic: topic.label, objective: objective.label })),
    ),
  )
  const emptyTask = { id: `${session.id}${DEFAULT_TASK_SUFFIX}` as TaskId, label: "", droppedCards: [] as DroppedCard[] }
  const rows = tasks.length > 0 ? tasks : [{ task: emptyTask, topic: "", objective: "" }]

  return CARD_BLOCKS.filter((block) => used.includes(block.key)).map((block) => ({
    ...block,
    tasks: rows.map(({ task, topic, objective }) => ({
      id: task.id,
      topic,
      objective,
      label: task.label,
      areas: resolveTemplatePartitions(session.fieldEnabled?.[block.key], block.key).map((area) => ({
        target: { kind: "area", sessionId: session.id, taskId: task.id, areaKind: area.id, blockKey: block.key },
        label: area.label,
        cards: task.droppedCards
          .filter((card) => card.areaKind === area.id && (!card.blockKey || card.blockKey === block.key))
          .sort((a, b) => a.order - b.order),
      })),
    })),
  }))
}

export function cardTitle(card: Pick<DroppedCard, "content">, fallback: string): string {
  const title = card.content.title
  return typeof title === "string" && title.trim() ? title : fallback
}
