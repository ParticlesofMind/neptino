/** Everything the student pages and the teacher's review read and write. Access rules live in the database. */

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

/** Null when the student is not in the course, or its teacher has closed it. */
export async function loadStudentCourse(courseId: string): Promise<StudentCourse | null> {
  const { data, error } = await createClient().rpc("get_student_course", { p_course_id: courseId })
  if (error) throw error
  if (!data) return null
  const row = data as Record<string, unknown> & { lessons: LessonRow[] }
  const text = (value: unknown) => (typeof value === "string" ? value : "")
  return {
    id: courseId,
    name: text(row.course_name),
    description: text(row.course_description),
    teacherName: text((row.generation_settings as Record<string, unknown> | null)?.teacher_name),
    isPreview: row.is_preview === true,
    sessions: buildCourseSessions(courseId, row, row.lessons),
  }
}

/** Work in a course: one student's, or everyone's when the caller teaches it. */
export async function listWork(courseId: string, studentId?: string): Promise<WorkRow[]> {
  const rows: WorkRow[] = []
  for (;;) {
    let query = createClient().from("student_work").select(WORK_COLUMNS).eq("course_id", courseId)
    if (studentId) query = query.eq("student_id", studentId)
    const { data, error } = await query.order("id").range(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...((data ?? []) as WorkRow[]))
    if ((data ?? []).length < PAGE) return rows
  }
}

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

export async function recordingUrl(path: string): Promise<string> {
  const { data, error } = await createClient().storage.from(RECORDINGS).createSignedUrl(path, 60 * 60)
  if (error) throw error
  return data.signedUrl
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
