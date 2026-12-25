import type { CourseSession } from "@/components/coursebuilder/create/types"
import type { WorkRow } from "@/lib/student-work/api"
import { lessonSteps, stepCards, stepTasks } from "./lesson-steps"

export interface LessonProgress {
  session: CourseSession
  steps: number
  tasks: number
  handedIn: number
  hasFeedback: boolean
  started: boolean
}

export type WorkByCard = Map<string, Pick<WorkRow, "status" | "feedback">>

export function progressOf(session: CourseSession, work: WorkByCard): LessonProgress {
  const steps = lessonSteps(session)
  const tasks = steps.flatMap(stepTasks)
  const rows = steps.flatMap(stepCards).flatMap((card) => work.get(card.id) ?? [])
  return {
    session,
    steps: steps.length,
    tasks: tasks.length,
    handedIn: tasks.filter((card) => work.get(card.id)?.status === "handed_in").length,
    hasFeedback: rows.some((row) => row.feedback),
    started: rows.length > 0,
  }
}

export const isDone = ({ tasks, handedIn }: LessonProgress) => tasks > 0 && handedIn === tasks

/** Where a student goes on: the first lesson with tasks left, or else the first with anything in it. */
export const nextOf = (lessons: LessonProgress[]) =>
  lessons.find((lesson) => lesson.steps > 0 && lesson.tasks > 0 && !isDone(lesson)) ?? lessons.find((lesson) => lesson.steps > 0)

/** The first picture in a lesson is its cover. Without one, its number and its module's colour are. */
export function coverOf(session: CourseSession): string {
  const picture = lessonSteps(session).flatMap(stepCards).find((card) => card.cardType === "image" && typeof card.content.url === "string" && card.content.url)
  return typeof picture?.content.url === "string" ? picture.content.url : ""
}
