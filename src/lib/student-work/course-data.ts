/** A course as the database hands it to a student, turned into the sessions every page shows. Runs in the browser and on the server. */

import { computePageConfig, type CanvasPageConfig } from "@/lib/page-config"
import type { LessonRow } from "@/components/coursebuilder/course-queries"
import { buildCourseSessions } from "@/components/coursebuilder/create/hooks/build-course-sessions"
import type { CourseSession } from "@/components/coursebuilder/create/types"

export interface StudentCourse {
  id: string
  name: string
  description: string
  teacherName: string
  /** True for the course's own teacher, who can look but has no work to save. */
  isPreview: boolean
  /** The paper its teacher chose. */
  page: CanvasPageConfig
  sessions: CourseSession[]
}

const isMargins = (value: unknown): value is CanvasPageConfig["margins"] =>
  value !== null && typeof value === "object" && ["top", "right", "bottom", "left"].every((side) => Number.isFinite((value as Record<string, unknown>)[side]))

export const pageOf = (settings: Record<string, unknown>): CanvasPageConfig =>
  computePageConfig(
    settings.page_size === "us-letter" ? "us-letter" : "a4",
    settings.page_orientation === "landscape" ? "landscape" : "portrait",
    1,
    isMargins(settings.margins_mm) ? settings.margins_mm : undefined,
  )

/** Reads what `get_student_course` returns. */
export function readStudentCourse(courseId: string, data: unknown): StudentCourse {
  const row = data as Record<string, unknown> & { lessons: LessonRow[] }
  const text = (value: unknown) => (typeof value === "string" ? value : "")
  const settings = (row.generation_settings ?? {}) as Record<string, unknown>
  return {
    id: courseId,
    name: text(row.course_name),
    description: text(row.course_description),
    teacherName: text(settings.teacher_name),
    isPreview: row.is_preview === true,
    page: pageOf(settings),
    sessions: buildCourseSessions(courseId, row, row.lessons),
  }
}
