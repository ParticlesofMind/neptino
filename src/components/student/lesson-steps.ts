import type { CourseSession, DroppedCard } from "@/components/coursebuilder/create/types"
import { isLayoutType, outlineLesson } from "@/components/coursebuilder/create/utils/lesson-placement"
import { canHandIn } from "@/lib/student-work/response"

export interface LessonStep {
  /** Unique within the lesson: the same task can appear in more than one block. */
  id: string
  title: string
  topic: string
  objective: string
  /** Set outside the main content, for example "Assignment". */
  block: string
  areas: Array<{ label: string; cards: DroppedCard[] }>
}

/** Cards inside a layout, in reading order. */
export function innerCards(card: DroppedCard): DroppedCard[] {
  const slots = (card.content.slots ?? {}) as Record<string, DroppedCard[]>
  return Object.keys(slots).sort((a, b) => Number(a) - Number(b)).flatMap((key) => slots[key] ?? [])
}

const flatten = (card: DroppedCard): DroppedCard[] => (isLayoutType(card.cardType) ? innerCards(card).flatMap(flatten) : [card])

export const stepCards = (step: LessonStep) => step.areas.flatMap((area) => area.cards).flatMap(flatten)
export const stepTasks = (step: LessonStep) => stepCards(step).filter(canHandIn)

/** A lesson as the steps a student goes through. Tasks the teacher left empty are skipped. */
export function lessonSteps(session: CourseSession): LessonStep[] {
  return outlineLesson(session).flatMap((block) =>
    block.tasks
      .map((task) => ({
        id: `${block.key}:${task.id}`,
        title: task.label || block.label,
        topic: task.topic,
        objective: task.objective,
        block: block.key === "content" ? "" : block.label,
        areas: task.areas.map(({ label, cards }) => ({ label, cards })).filter(({ cards }) => cards.flatMap(flatten).length > 0),
      }))
      .filter((step) => step.areas.length > 0))
}

export const lessonTasks = (session: CourseSession) => lessonSteps(session).flatMap(stepTasks)
