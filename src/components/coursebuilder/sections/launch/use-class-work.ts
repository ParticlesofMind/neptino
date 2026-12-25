"use client"

import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { lessonWritesSettled } from "@/components/coursebuilder/course-mutations"
import { selectCourseById, selectEnrollmentsByCourseId, selectLessonsByCourseId } from "@/components/coursebuilder/course-queries"
import { createClient } from "@/lib/supabase/client"
import { listClassWork } from "@/lib/student-work/api"
import { CLASS_COURSE_COLUMNS, readClassWork, type ClassWork } from "./class-work"

export { needsReview, type ClassStudent, type ClassTask, type ClassWork } from "./class-work"

async function loadClassWork(courseId: string): Promise<ClassWork> {
  await lessonWritesSettled()
  const [course, lessons, enrollments, rows] = await Promise.all([
    selectCourseById<Record<string, unknown>>(courseId, CLASS_COURSE_COLUMNS),
    selectLessonsByCourseId(courseId),
    selectEnrollmentsByCourseId(courseId),
    listClassWork(courseId),
  ])
  const error = course.error ?? lessons.error ?? enrollments.error
  if (error || !course.data) throw error ?? new Error("The course did not load.")

  return readClassWork(courseId, course.data, lessons.data, enrollments.data, rows)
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
