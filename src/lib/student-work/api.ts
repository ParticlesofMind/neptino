/** Everything the student pages and the teacher's review read and write. Access rules live in the database. */

import { computePageConfig, type CanvasPageConfig } from "@/lib/page-config"
import type { LessonRow } from "@/components/coursebuilder/course-queries"
import { buildCourseSessions } from "@/components/coursebuilder/create/hooks/build-course-sessions"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import { createClient } from "@/lib/supabase/client"
import type { StudentResponse } from "./response"

export interface StudentCourseSummary {
  id: string
  course_name: string
  course_description: string | null
  course_image: string | null
  teacher_name: string | null
  is_open: boolean
  /** Asked to join, and the teacher has not decided yet. */
  is_pending: boolean
  lesson_count: number
  handed_in_count: number
  feedback_count: number
}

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

export interface WorkRow {
  id: string
  student_id: string
  card_id: string
  response: StudentResponse
  status: "draft" | "handed_in"
  revision: number
  handed_in_at: string | null
  feedback: string | null
  feedback_at: string | null
  updated_at: string
}

const WORK_COLUMNS = "id, student_id, card_id, response, status, revision, handed_in_at, feedback, feedback_at, updated_at"
const PAGE = 1000
const RECORDINGS = "student-recordings"

export async function listStudentCourses(): Promise<StudentCourseSummary[]> {
  const { data, error } = await createClient().rpc("list_student_courses")
  if (error) throw error
  return (data ?? []) as StudentCourseSummary[]
}

/** Lets students in, or declines them. Declining someone already in removes them and keeps their work. */
export async function decideEnrollments(courseId: string, studentIds: string[], accept: boolean): Promise<void> {
  const { error } = await createClient().rpc("decide_enrollments", {
    p_course_id: courseId, p_student_ids: studentIds, p_accept: accept,
  })
  if (error) throw error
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

/** Null when the student is not in the course, or its teacher has closed it. */
export async function loadStudentCourse(courseId: string): Promise<StudentCourse | null> {
  const { data, error } = await createClient().rpc("get_student_course", { p_course_id: courseId })
  if (error) throw error
  if (!data) return null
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

/** Supabase returns at most this many rows at once. */
async function allPages(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<WorkRow[]> {
  const rows: WorkRow[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    const next = (data ?? []) as WorkRow[]
    rows.push(...next)
    if (next.length < PAGE) return rows
  }
}

/** The signed-in student's own work in a course. */
export const listWork = (courseId: string, studentId: string) => allPages((from, to) =>
  createClient().from("student_work").select(WORK_COLUMNS).eq("course_id", courseId).eq("student_id", studentId).order("id").range(from, to))

/** Everyone's work, for the course's teacher. Drafts come without the answer. */
export const listClassWork = (courseId: string) => allPages((from, to) =>
  createClient().rpc("list_class_work", { p_course_id: courseId }).select(WORK_COLUMNS).order("id").range(from, to))

export async function currentUserId(): Promise<string> {
  const { data } = await createClient().auth.getSession()
  if (!data.session) throw new Error("Sign in again to continue.")
  return data.session.user.id
}

export async function saveWork(input: {
  courseId: string
  cardId: string
  response: StudentResponse
  revision: number
  handIn: boolean
}): Promise<WorkRow> {
  const { data, error } = await createClient().rpc("save_student_work", {
    p_course_id: input.courseId,
    p_card_id: input.cardId,
    p_response: input.response,
    p_revision: input.revision,
    p_hand_in: input.handIn,
  })
  if (error) throw error
  return data as WorkRow
}

export async function reviewWork(workId: string, feedback: string, reopen: boolean): Promise<WorkRow> {
  const { data, error } = await createClient().rpc("review_student_work", {
    p_work_id: workId,
    p_feedback: feedback,
    p_reopen: reopen,
  })
  if (error) throw error
  return data as WorkRow
}

/** One recording per task. Recording again replaces it. */
export async function uploadRecording(courseId: string, cardId: string, blob: Blob): Promise<string> {
  const path = `${courseId}/${await currentUserId()}/${cardId}`
  // Browsers add the codec to the type, which the bucket's list of allowed types doesn't have.
  const file = new Blob([blob], { type: blob.type.split(";")[0] || "audio/webm" })
  const { error } = await createClient().storage.from(RECORDINGS).upload(path, file, { contentType: file.type, upsert: true })
  if (error) throw error
  return path
}

export async function downloadRecording(path: string): Promise<Blob> {
  const { data, error } = await createClient().storage.from(RECORDINGS).download(path)
  if (error) throw error
  return data
}

export async function recordingUrl(path: string): Promise<string> {
  const { data, error } = await createClient().storage.from(RECORDINGS).createSignedUrl(path, 60 * 60)
  if (error) throw error
  return data.signedUrl
}

/** Removes the recordings of a course, or all that go with the caller's account. Do this before deleting either. */
export async function removeRecordings(courseId?: string): Promise<void> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc("list_recordings_to_remove", { p_course_id: courseId ?? null })
  if (error) throw error
  const paths = data as string[]
  for (let i = 0; i < paths.length; i += 100) {
    const { error: removeError } = await supabase.storage.from(RECORDINGS).remove(paths.slice(i, i + 100))
    if (removeError) throw removeError
  }
}

export interface MyName {
  firstName: string
  lastName: string
  email: string
}

export async function loadMyName(): Promise<MyName> {
  const { data, error } = await createClient()
    .from("users").select("first_name, last_name, email").eq("id", await currentUserId()).single()
  if (error) throw error
  return { firstName: data.first_name ?? "", lastName: data.last_name ?? "", email: data.email ?? "" }
}

export async function saveMyName(firstName: string, lastName: string): Promise<void> {
  const { data, error } = await createClient()
    .from("users").update({ first_name: firstName, last_name: lastName }).eq("id", await currentUserId()).select("id")
  if (error) throw error
  if (!data?.length) throw new Error("Your name could not be saved.")
}
