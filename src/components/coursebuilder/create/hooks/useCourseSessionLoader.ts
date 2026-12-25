/**
 * useCourseSessionLoader
 *
 * Loads the full canvas-editor state for a course from Supabase and hydrates
 * the Zustand stores. Two queries run in parallel:
 *   1. courses row  — curriculum structure, schedule, layout.
 *   2. lessons rows — previously-saved CourseSession snapshots.
 *
 * See build-course-sessions.ts for how the rows become sessions.
 */

import { useEffect, useState } from "react"
import { selectCourseById, selectLessonsByCourseId } from "@/components/coursebuilder/course-queries"
import { lessonWritesSettled } from "@/components/coursebuilder/course-mutations"
import { createClient } from "@/lib/supabase/client"
import { useCourseStore } from "../store/courseStore"
import { buildCourseSessions } from "./build-course-sessions"
import type { LoaderState } from "./course-session-mapper"

interface CourseSessionLoaderOptions {
  requireEditable?: boolean
}

export function useCourseSessionLoader(
  courseId: string | null,
  options: CourseSessionLoaderOptions = {},
): LoaderState {
  const hydrateSessions = useCourseStore((s) => s.hydrateSessions)
  const [state, setState] = useState<LoaderState>({ loading: Boolean(courseId), error: null })
  const requireEditable = options.requireEditable === true

  useEffect(() => {
    let cancelled = false
    const scheduleState = (nextState: LoaderState) => {
      void Promise.resolve().then(() => {
        if (!cancelled) setState(nextState)
      })
    }

    if (!courseId) {
      scheduleState({ loading: false, error: null })
      return () => { cancelled = true }
    }

    scheduleState({ loading: true, error: null })

    void (async () => {
      await lessonWritesSettled()
      const [courseResult, lessonsResult] = await Promise.all([
        selectCourseById<Record<string, unknown>>(
          courseId,
          "course_name, teacher_id, institution, generation_settings, course_layout, curriculum_data, schedule_settings, template_settings",
        ),
        selectLessonsByCourseId(courseId),
      ])

      if (cancelled) return

      if (courseResult.error || !courseResult.data) {
        setState({ loading: false, error: "Failed to load course sessions." })
        return
      }

      const data            = courseResult.data
      const generationSettings = (data.generation_settings as Record<string, unknown> | null) ?? {}
      const teacherId = typeof data.teacher_id === "string"
        ? data.teacher_id
        : (typeof generationSettings.teacher_id === "string" ? generationSettings.teacher_id : null)

      if (requireEditable) {
        const supabase = createClient()
        const { data: authData } = await supabase.auth.getUser()
        if (cancelled) return

        if (!authData.user || !teacherId || authData.user.id !== teacherId) {
          hydrateSessions([])
          setState({
            loading: false,
            error: "This course can be viewed, but the current account cannot edit its lesson canvases.",
          })
          return
        }
      }

      const sessions = buildCourseSessions(courseId, data, lessonsResult.data)

      hydrateSessions(sessions)

      setState({ loading: false, error: null })
    })()

    return () => { cancelled = true }
  }, [courseId, hydrateSessions, requireEditable])

  return state
}
