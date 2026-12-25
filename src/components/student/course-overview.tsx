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
    <main className="folio w-full pb-16 text-[1.0625rem] leading-[1.5]">
      <div className="border-b border-border" style={next && stageStyle(course.sessions, next.session)}>
        <div className="mx-auto w-full max-w-[72rem] px-4 pb-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] sm:px-8 sm:pb-16 sm:pt-6">
          {!isFramed && (
            <Link target={course.isPreview ? "_top" : undefined} href={course.isPreview ? `/teacher/coursebuilder?id=${courseId}&view=launch` : "/student"} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 px-2 font-sans text-[0.85em] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
              <ArrowLeft aria-hidden className="h-4 w-4" /> {course.isPreview ? "Back to Launch" : "My courses"}
            </Link>
          )}
          {course.isPreview && <p className="max-w-[60ch] font-sans text-[0.85em] leading-snug text-muted-foreground sm:mt-4">You are looking at your course as a student sees it. Answers you try here are not saved.</p>}
          <h1 className="mt-2 text-[1.75em] font-semibold leading-[1.1] sm:max-w-[18ch] sm:text-[clamp(2.25rem,5vw,3.5rem)] sm:leading-[1.05] [text-wrap:balance] [overflow-wrap:anywhere] sm:mt-16">{course.name}</h1>
          <div className="mt-2 grid gap-4 sm:mt-8 sm:gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
            <div className="max-w-[56ch]">
              {course.description && <p className="line-clamp-3 leading-snug sm:line-clamp-none sm:text-[1.1em] sm:leading-relaxed">{course.description}</p>}
              {course.teacherName && <p className="mt-1 font-sans text-[0.85em] text-muted-foreground sm:mt-3">With {course.teacherName}</p>}
            </div>
            {next && (
              <Link href={href(next)} aria-label={`${next.started || lessons.some(isDone) ? "Continue" : "Start"}: ${next.session.title}`} className="group flex items-center justify-between gap-4 border-t border-foreground py-3 sm:min-h-24 sm:items-end sm:gap-6 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary sm:py-5">
                <span className="min-w-0">
                  <span className="block font-sans text-[0.72em] uppercase tracking-[0.08em] text-muted-foreground">{next.started || lessons.some(isDone) ? "Continue with" : "Start with"} lesson {next.session.order}</span>
                  <span className="block text-[1.2em] font-semibold leading-tight sm:mt-1 [overflow-wrap:anywhere] sm:text-[1.5em]">{next.session.title}</span>
                </span>
                <ArrowRight aria-hidden className="h-7 w-7 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[72rem] px-4 sm:px-8">
        {lessons.length === 0 && <p className="mt-10 text-muted-foreground">Your teacher hasn&apos;t added lessons yet.</p>}
        {modules.map((group, index) => (
          <section key={`${group.name}-${index}`} aria-label={group.name || "Lessons"} className="mt-6 sm:mt-20">
            <h2 className="font-sans text-[0.72em] uppercase tracking-[0.08em] text-muted-foreground [overflow-wrap:anywhere]">{group.name || "Lessons"}</h2>
            <ol className="mt-3 grid gap-x-8 sm:mt-4 sm:grid-cols-2 lg:grid-cols-3">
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
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-[2px] bg-surface object-cover" />
      )}
      <span className="relative flex items-start justify-between">
        <span className="font-sans text-[0.85em] tabular-nums text-muted-foreground">{session.order}</span>
        {isDone(lesson) && <CheckCircle2 aria-label="Done" className="h-5 w-5 text-muted-foreground" />}
      </span>
      <span className="relative">
        <span className="block text-[1.15em] font-semibold leading-[1.15] [text-wrap:balance] [overflow-wrap:anywhere]">{session.title}</span>
        <span className="mt-0.5 block font-sans text-[0.85em] leading-snug sm:mt-2 text-muted-foreground">{describe(lesson)}</span>
        {share > 0 && share < 1 && <span aria-hidden className="mt-3 block h-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-foreground" style={{ width: `${share * 100}%` }} /></span>}
      </span>
    </>
  )
  const className = "group relative flex min-h-24 flex-col justify-between gap-2 border-t border-foreground py-4 sm:gap-8 sm:min-h-56"
  return lesson.steps > 0
    ? <Link href={href} style={style} className={`${className} focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary`}>{body}</Link>
    : <div style={style} className={`${className} opacity-50`}>{body}</div>
}
