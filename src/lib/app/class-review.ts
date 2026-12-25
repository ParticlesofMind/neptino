/** Work that students handed in, ready for a teacher to read and answer in the iPhone app. */

import { needsReview, type ClassWork } from "@/components/coursebuilder/sections/launch/class-work"
import { materialTitle } from "@/components/student/material/title"
import type { WorkRow } from "@/lib/student-work/api"
import { readString } from "@/lib/student-work/card-content"
import { checkResponse, describeResponse, taskKind } from "@/lib/student-work/response"

export interface HandedInWork {
  id: string
  student: string
  lesson: string
  task: string
  prompt: string
  kind: string
  answer: string
  /** Where the student's recording is kept, for a spoken answer. */
  recording: string | null
  correct: number | null
  total: number | null
  handedInAt: string | null
  comment: string
  needsReview: boolean
}

export interface ClassReview {
  students: Array<{ id: string; name: string; handedIn: number; waiting: number }>
  pending: Array<{ id: string; name: string; email: string }>
  tasks: number
  work: HandedInWork[]
}

export function reviewClass({ tasks, students, pending }: ClassWork, countedTasks: number): ClassReview {
  const byCard = new Map(tasks.map((task) => [task.card.id as string, task]))
  const describe = (student: string, row: WorkRow): HandedInWork[] => {
    const task = byCard.get(row.card_id)
    if (!task || row.status !== "handed_in") return []
    const { card, lesson } = task
    const result = checkResponse(card, row.response)
    const prompt = readString(card.content.prompt) || readString(card.content.instructions)
    return [{
      id: row.id, student, lesson, task: materialTitle(card), prompt: prompt.trim(), kind: taskKind(card) ?? "",
      answer: describeResponse(card, row.response), recording: row.response.recording?.path ?? null,
      correct: result?.correct ?? null, total: result?.total ?? null,
      handedInAt: row.handed_in_at, comment: row.feedback ?? "", needsReview: needsReview(row),
    }]
  }
  return {
    students: students.map(({ id, name, work }) => ({
      id, name, handedIn: work.filter((row) => row.status === "handed_in").length, waiting: work.filter(needsReview).length,
    })),
    pending: pending.map(({ id, name, email }) => ({ id, name, email })),
    tasks: countedTasks,
    work: students
      .flatMap((student) => student.work.flatMap((row) => describe(student.name, row)))
      .sort((a, b) => Number(b.needsReview) - Number(a.needsReview) || (b.handedInAt ?? "").localeCompare(a.handedInAt ?? "")),
  }
}
