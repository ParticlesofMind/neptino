"use client"

import Link from "next/link"
import { useMemo, useSyncExternalStore, type CSSProperties } from "react"
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react"
import { coverOf, isDone, nextOf, progressOf, type LessonProgress } from "./course-progress"
import { CourseClosed, LoadFailed, PageSkeleton } from "./page-states"
import { stageStyle } from "./stage-colour"
import { useStudentCourse } from "./use-student-course"

function describe({ steps, tasks, handedIn, hasFeedback }: LessonProgress): string {
  if (steps === 0) return "Nothing here yet"
  const parts = [tasks === 0 ? "To read" : `${handedIn > 0 ? `${handedIn} of ` : ""}${tasks} ${tasks === 1 ? "task" : "tasks"}${handedIn > 0 ? " handed in" : ""}`]
  if (hasFeedback) parts.push("comments from your teacher")
  return parts.join(", ")
}

const subscribeToNothing = () => () => {}

export function CourseOverview({ courseId }: { courseId: string }) {
  // The builder's Preview shows this page in a frame, next to its own way back.
  const isFramed = useSyncExternalStore(subscribeToNothing, () => window !== window.parent, () => false)
  const { course, work, loading, failed, refresh } = useStudentCourse(courseId)
  const lessons = useMemo(() => {
    const rows = new Map((work?.rows ?? []).map((row) => [row.card_id, row]))
    return (course?.sessions ?? []).map((session) => progressOf(session, rows))
  }, [course, work])

  if (loading) return <PageSkeleton label="Loading the course" />
  if (failed) return <LoadFailed onRetry={refresh} />
  if (!course) return <CourseClosed />

  const next = nextOf(lessons)
  const href = (lesson: LessonProgress) => `/student/courses/${courseId}/lessons/${lesson.session.order}`
  const modules = lessons.reduce<Array<{ name: string; lessons: LessonProgress[] }>>((groups, lesson) => {
    const name = lesson.session.moduleName ?? ""
    const group = groups.at(-1)
    if (group && group.name === name) group.lessons.push(lesson)
    else groups.push({ name, lessons: [lesson] })
    return groups
  }, [])

  return (
    <main className="w-full pb-16">
      <div className="ink stage" style={next && stageStyle(course.sessions, next.session)}>
        <div className="mx-auto w-full max-w-[72rem] px-4 pb-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] sm:px-8 sm:pb-16 sm:pt-6">
          {!isFramed && (
            <Link target={course.isPreview ? "_top" : undefined} href={course.isPreview ? `/teacher/coursebuilder?id=${courseId}&view=launch` : "/student"} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-sans text-[15px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
              <ArrowLeft aria-hidden className="h-4 w-4" /> {course.isPreview ? "Back to Launch" : "My courses"}
            </Link>
          )}
          {course.isPreview && <p className="max-w-[60ch] text-[13px] leading-snug sm:mt-4 sm:text-base sm:leading-relaxed">You are looking at your course as a student sees it. Answers you try here are not saved.</p>}
          <h1 className="mt-2 text-2xl font-bold leading-[1.1] tracking-[-0.02em] sm:max-w-[14ch] sm:text-[clamp(2.75rem,9vw,7.5rem)] sm:leading-[0.94] sm:tracking-[-0.045em] [text-wrap:balance] [overflow-wrap:anywhere] sm:mt-28">{course.name}</h1>
          <div className="mt-2 grid gap-4 sm:mt-8 sm:gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
            <div className="max-w-[56ch]">
              {course.description && <p className="line-clamp-3 text-[15px] leading-snug sm:line-clamp-none sm:text-xl sm:leading-relaxed">{course.description}</p>}
              {course.teacherName && <p className="mt-1 text-[15px] text-muted-foreground sm:mt-3 sm:text-base">With {course.teacherName}</p>}
            </div>
            {next && (
              <Link href={href(next)} aria-label={`${next.started || lessons.some(isDone) ? "Continue" : "Start"}: ${next.session.title}`} className="group flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3 sm:min-h-28 sm:items-end sm:gap-6 text-[#171717] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white sm:px-7 sm:py-6">
                <span className="min-w-0">
                  <span className="block font-sans text-sm text-[#62666d] sm:text-base">{next.started || lessons.some(isDone) ? "Continue with" : "Start with"} lesson {next.session.order}</span>
                  <span className="block text-lg font-bold leading-tight sm:mt-1 tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-3xl">{next.session.title}</span>
                </span>
                <ArrowRight aria-hidden className="h-7 w-7 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[72rem] px-4 sm:px-8">
        {lessons.length === 0 && <p className="mt-10 text-lg text-muted-foreground">Your teacher hasn&apos;t added lessons yet.</p>}
        {modules.map((group, index) => (
          <section key={`${group.name}-${index}`} aria-label={group.name || "Lessons"} className="mt-6 sm:mt-20">
            <h2 className="text-lg [overflow-wrap:anywhere] sm:text-4xl sm:tracking-[-0.03em]">{group.name || "Lessons"}</h2>
            <ol className="mt-2 grid gap-2 sm:mt-5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.lessons.map((lesson) => <li key={lesson.session.id}><LessonTile lesson={lesson} href={href(lesson)} style={stageStyle(course.sessions, lesson.session)} /></li>)}
            </ol>
          </section>
        ))}
      </div>
    </main>
  )
}

function LessonTile({ lesson, href, style }: { lesson: LessonProgress; href: string; style: CSSProperties }) {
  const { session } = lesson
  const cover = coverOf(session)
  const share = lesson.tasks > 0 ? lesson.handedIn / lesson.tasks : 0
  const body = (
    <>
      {cover && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-[scale] duration-700 group-hover:scale-[1.03]" />
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(14_17_22/0.92),rgb(14_17_22/0.25))]" />
        </>
      )}
      <span className="relative flex items-start justify-between">
        <span className="text-xl font-bold leading-none sm:tracking-[-0.04em] tabular-nums sm:text-6xl">{session.order}</span>
        {isDone(lesson) && <CheckCircle2 aria-label="Done" className="h-7 w-7" />}
      </span>
      <span className="relative">
        <span className="block text-lg font-bold leading-[1.1] tracking-[-0.01em] sm:text-2xl sm:tracking-[-0.02em] [text-wrap:balance] [overflow-wrap:anywhere]">{session.title}</span>
        <span className="mt-0.5 block text-[15px] leading-snug sm:mt-2 text-muted-foreground">{describe(lesson)}</span>
        {share > 0 && share < 1 && <span aria-hidden className="mt-3 block h-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-foreground" style={{ width: `${share * 100}%` }} /></span>}
      </span>
    </>
  )
  const className = "ink stage group relative flex min-h-24 flex-col justify-between gap-2 overflow-hidden rounded-2xl p-4 sm:gap-8 sm:min-h-72 sm:p-6"
  return lesson.steps > 0
    ? <Link href={href} style={style} className={`${className} focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#2467d4]`}>{body}</Link>
    : <div style={style} className={`${className} opacity-50`}>{body}</div>
}
