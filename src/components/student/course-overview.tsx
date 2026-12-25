"use client"

import Link from "next/link"
import { useMemo } from "react"
import { ArrowLeft, CheckCircle2, ChevronRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import type { WorkRow } from "@/lib/student-work/api"
import { lessonSteps, stepCards, stepTasks } from "./lesson-steps"
import { CourseClosed, LoadFailed, PageSkeleton } from "./page-states"
import { useStudentCourse } from "./use-student-course"

interface LessonProgress {
  session: CourseSession
  steps: number
  tasks: number
  handedIn: number
  hasFeedback: boolean
  started: boolean
}

function progressOf(session: CourseSession, work: Map<string, WorkRow>): LessonProgress {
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

const isDone = ({ tasks, handedIn }: LessonProgress) => tasks > 0 && handedIn === tasks

function describe({ steps, tasks, handedIn, hasFeedback }: LessonProgress): string {
  if (steps === 0) return "Nothing here yet"
  const parts = [tasks === 0 ? "To read" : `${handedIn} of ${tasks} ${tasks === 1 ? "task" : "tasks"} handed in`]
  if (hasFeedback) parts.push("comments from your teacher")
  return parts.join(", ")
}

export function CourseOverview({ courseId }: { courseId: string }) {
  const { course, work, loading, failed, refresh } = useStudentCourse(courseId)
  const lessons = useMemo(() => {
    const rows = new Map((work?.rows ?? []).map((row) => [row.card_id, row]))
    return (course?.sessions ?? []).map((session) => progressOf(session, rows))
  }, [course, work])

  if (loading) return <PageSkeleton label="Loading the course" />
  if (failed) return <LoadFailed onRetry={refresh} />
  if (!course) return <CourseClosed />

  const next = lessons.find((lesson) => lesson.steps > 0 && lesson.tasks > 0 && !isDone(lesson)) ?? lessons.find((lesson) => lesson.steps > 0)
  const href = (lesson: LessonProgress) => `/student/courses/${courseId}/lessons/${lesson.session.order}`

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:pt-6">
      <Link href={course.isPreview ? `/teacher/coursebuilder?id=${courseId}&view=launch` : "/student"} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-sans text-[15px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        <ArrowLeft aria-hidden className="h-4 w-4" /> {course.isPreview ? "Back to Launch" : "My courses"}
      </Link>
      {course.isPreview && (
        <p className="mt-2 rounded-xl bg-accent px-4 py-3 text-[15px] leading-relaxed text-accent-foreground">
          You are looking at your course as a student sees it. Answers you try here are not saved.
        </p>
      )}
      <h1 className="mt-3 text-2xl [overflow-wrap:anywhere] sm:text-3xl">{course.name}</h1>
      {course.teacherName && <p className="mt-1.5 text-base text-muted-foreground">{course.teacherName}</p>}
      {course.description && <p className="mt-3 text-base leading-relaxed">{course.description}</p>}
      {next && (
        <Link href={href(next)} className={buttonVariants({ size: "lg", className: "mt-5 w-full sm:w-auto" })}>
          {next.started || lessons.some(isDone) ? "Continue" : "Start"}: {next.session.title}
        </Link>
      )}

      <h2 className="mb-3 mt-8 text-lg">Lessons</h2>
      {lessons.length === 0 && <p className="text-base text-muted-foreground">Your teacher hasn&apos;t added lessons yet.</p>}
      <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
        {lessons.map((lesson, index) => {
          const { session } = lesson
          const newModule = session.moduleName && session.moduleName !== lessons[index - 1]?.session.moduleName
          const body = (
            <>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center font-sans text-base font-semibold tabular-nums text-muted-foreground">
                {isDone(lesson) ? <CheckCircle2 aria-label="Done" className="h-6 w-6 text-[#2e6b4a]" /> : session.order}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium leading-snug [overflow-wrap:anywhere]">{session.title}</span>
                <span className="mt-0.5 block text-[15px] text-muted-foreground">{describe(lesson)}</span>
              </span>
            </>
          )
          return (
            <li key={session.id}>
              {newModule && <p className="border-b border-border bg-muted px-4 py-2 font-sans text-sm font-semibold">{session.moduleName}</p>}
              {lesson.steps > 0 ? (
                <Link href={href(lesson)} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
                  {body}
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
                </Link>
              ) : (
                <div className="flex min-h-16 items-center gap-3 px-4 py-3">{body}</div>
              )}
            </li>
          )
        })}
      </ol>
    </main>
  )
}
