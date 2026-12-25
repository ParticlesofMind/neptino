"use client"

import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { lessonWritesSettled } from "@/components/coursebuilder/course-mutations"
import { selectCourseById, selectEnrollmentsByCourseId, selectLessonsByCourseId, type CourseEnrollmentRow } from "@/components/coursebuilder/course-queries"
import { buildCourseSessions } from "@/components/coursebuilder/create/hooks/build-course-sessions"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { lessonSteps, stepCards } from "@/components/student/lesson-steps"
import { createClient } from "@/lib/supabase/client"
import { listClassWork, type WorkRow } from "@/lib/student-work/api"
import { taskKind } from "@/lib/student-work/response"

export interface ClassTask {
  card: DroppedCard
  lesson: string
}

export interface ClassStudent {
  id: string
  name: string
  email: string
  work: WorkRow[]
}

export interface ClassWork {
  tasks: ClassTask[]
  students: ClassStudent[]
  /** Asked to join and waiting for the teacher. */
  pending: ClassStudent[]
  /** Declined, or removed from the course. */
  declined: ClassStudent[]
}

function studentName({ metadata, student_id }: CourseEnrollmentRow): { name: string; email: string } {
  const read = (key: string) => (typeof metadata?.[key] === "string" ? (metadata[key] as string).trim() : "")
  const email = read("email")
  const full = [read("first_name"), read("last_name")].filter(Boolean).join(" ")
  return { name: read("display_name") || full || email || `Student ${student_id.slice(0, 8)}`, email }
}

/** Handed in and not yet answered by the teacher. */
export const needsReview = (row: WorkRow) =>
  row.status === "handed_in" && (!row.feedback_at || (row.handed_in_at !== null && row.handed_in_at > row.feedback_at))

async function loadClassWork(courseId: string): Promise<ClassWork> {
  await lessonWritesSettled()
  const [course, lessons, enrollments, rows] = await Promise.all([
    selectCourseById<Record<string, unknown>>(courseId, "course_name, institution, generation_settings, curriculum_data, schedule_settings, template_settings"),
    selectLessonsByCourseId(courseId),
    selectEnrollmentsByCourseId(courseId),
    listClassWork(courseId),
  ])
  const error = course.error ?? lessons.error ?? enrollments.error
  if (error || !course.data) throw error ?? new Error("The course did not load.")

  const seen = new Set<string>()
  const tasks = buildCourseSessions(courseId, course.data, lessons.data).flatMap((session) =>
    lessonSteps(session).flatMap(stepCards)
      .filter((card) => taskKind(card) && !seen.has(card.id) && seen.add(card.id))
      .map((card) => ({ card, lesson: `${session.order}. ${session.title}` })))
  const withStatus = (status: string): ClassStudent[] => enrollments.data
    .filter((row) => row.status === status)
    .map((row) => ({ id: row.student_id, ...studentName(row), work: rows.filter((entry) => entry.student_id === row.student_id) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { tasks, students: withStatus("active"), pending: withStatus("pending"), declined: withStatus("declined") }
}

const classWorkKey = (courseId: string | null) => ["class-work", courseId]

/** The class and its work, kept up to date as students join and hand in. */
export function useClassWork(courseId: string | null) {
  const queryClient = useQueryClient()
  const query = useQuery<ClassWork>({
    queryKey: classWorkKey(courseId),
    queryFn: () => loadClassWork(courseId as string),
    enabled: Boolean(courseId),
    placeholderData: undefined,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  })

  useEffect(() => {
    if (!courseId) return
    const supabase = createClient()
    const channel = supabase
      .channel(`course-launch-enrollments-${courseId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "enrollments", filter: `course_id=eq.${courseId}` },
        () => void queryClient.invalidateQueries({ queryKey: classWorkKey(courseId) }))
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [courseId, queryClient])

  return query
}
