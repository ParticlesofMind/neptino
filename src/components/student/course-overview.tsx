"use client"

import Link from "next/link"
import { useMemo, type CSSProperties } from "react"
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import type { WorkRow } from "@/lib/student-work/api"
import { lessonSteps, stepCards, stepTasks } from "./lesson-steps"
import { CourseClosed, LoadFailed, PageSkeleton } from "./page-states"
import { stageStyle } from "./stage-colour"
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
  const parts = [tasks === 0 ? "To read" : `${handedIn > 0 ? `${handedIn} of ` : ""}${tasks} ${tasks === 1 ? "task" : "tasks"}${handedIn > 0 ? " handed in" : ""}`]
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
        <div className="mx-auto w-full max-w-[72rem] px-4 pb-10 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:px-8 sm:pb-16 sm:pt-6">
          <Link target={course.isPreview ? "_top" : undefined} href={course.isPreview ? `/teacher/coursebuilder?id=${courseId}&view=launch` : "/student"} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-sans text-[15px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            <ArrowLeft aria-hidden className="h-4 w-4" /> {course.isPreview ? "Back to Launch" : "My courses"}
          </Link>
          {course.isPreview && <p className="mt-4 max-w-[60ch] text-base leading-relaxed">You are looking at your course as a student sees it. Answers you try here are not saved.</p>}
          <h1 className="mt-16 max-w-[14ch] text-[clamp(2.75rem,9vw,7.5rem)] font-bold leading-[0.94] tracking-[-0.045em] [text-wrap:balance] [overflow-wrap:anywhere] sm:mt-28">{course.name}</h1>
          <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
            <div className="max-w-[56ch]">
              {course.description && <p className="text-lg leading-relaxed sm:text-xl">{course.description}</p>}
              {course.teacherName && <p className="mt-3 text-base text-muted-foreground">With {course.teacherName}</p>}
            </div>
            {next && (
              <Link href={href(next)} aria-label={`${next.started || lessons.some(isDone) ? "Continue" : "Start"}: ${next.session.title}`} className="group flex min-h-28 items-end justify-between gap-6 rounded-2xl bg-white px-5 py-5 text-[#171717] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white sm:px-7 sm:py-6">
                <span className="min-w-0">
                  <span className="block font-sans text-base text-[#62666d]">{next.started || lessons.some(isDone) ? "Continue with" : "Start with"} lesson {next.session.order}</span>
                  <span className="mt-1 block text-2xl font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-3xl">{next.session.title}</span>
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
          <section key={`${group.name}-${index}`} aria-label={group.name || "Lessons"} className="mt-12 sm:mt-20">
            <h2 className="text-3xl tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-4xl">{group.name || "Lessons"}</h2>
            <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.lessons.map((lesson) => <li key={lesson.session.id}><LessonTile lesson={lesson} href={href(lesson)} style={stageStyle(course.sessions, lesson.session)} /></li>)}
            </ol>
          </section>
        ))}
      </div>
    </main>
  )
}

/** The first picture in a lesson is its cover. Without one, its number and its module's colour are. */
function coverOf(session: CourseSession): string {
  const picture = lessonSteps(session).flatMap(stepCards).find((card) => card.cardType === "image" && typeof card.content.url === "string" && card.content.url)
  return typeof picture?.content.url === "string" ? picture.content.url : ""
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
        <span className="text-5xl font-bold leading-none tracking-[-0.04em] tabular-nums sm:text-6xl">{session.order}</span>
        {isDone(lesson) && <CheckCircle2 aria-label="Done" className="h-7 w-7" />}
      </span>
      <span className="relative">
        <span className="block text-2xl font-bold leading-[1.1] tracking-[-0.02em] [text-wrap:balance] [overflow-wrap:anywhere]">{session.title}</span>
        <span className="mt-2 block text-[15px] leading-snug text-muted-foreground">{describe(lesson)}</span>
        {share > 0 && share < 1 && <span aria-hidden className="mt-3 block h-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-foreground" style={{ width: `${share * 100}%` }} /></span>}
      </span>
    </>
  )
  const className = "ink stage group relative flex min-h-48 flex-col justify-between gap-8 overflow-hidden rounded-2xl p-5 sm:min-h-72 sm:p-6"
  return lesson.steps > 0
    ? <Link href={href} style={style} className={`${className} focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#2467d4]`}>{body}</Link>
    : <div style={style} className={`${className} opacity-50`}>{body}</div>
}
