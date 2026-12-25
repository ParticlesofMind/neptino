"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useStore, type StoreApi } from "zustand"
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown } from "lucide-react"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import { Button, buttonVariants } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { buildLessonContext } from "@/lib/lesson-chat/lesson-context"
import type { StudentCourse } from "@/lib/student-work/api"
import { createWorkStore, type WorkStore } from "@/lib/student-work/work-store"
import { LessonCard, LessonWorkProvider, type LessonWork } from "./lesson-card"
import { withStudentAnswers } from "./lesson-chat-context"
import { lessonSteps, stepTasks, type LessonStep } from "./lesson-steps"
import { CourseClosed, LoadFailed, PageMessage, PageSkeleton } from "./page-states"
import { useStudentCourse } from "./use-student-course"

export function LessonReader({ courseId, lessonNumber }: { courseId: string; lessonNumber: number }) {
  const { course, work, loading, failed, refresh } = useStudentCourse(courseId)
  const [store, setStore] = useState<StoreApi<WorkStore> | null>(null)
  const session = course?.sessions.find((entry) => entry.order === lessonNumber)

  useEffect(() => {
    if (!work) return
    if (store) store.getState().adopt(work.rows)
    // The store outlives refetches, so typing is never interrupted by one.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setStore(createWorkStore({ courseId, studentId: work.studentId, rows: work.rows }))
  }, [courseId, store, work])

  if (failed && !course) return <LoadFailed onRetry={refresh} />
  if (loading || (work && !store)) return <PageSkeleton label="Loading the lesson" />
  if (!course) return <CourseClosed />
  if (!session || !store || !work) return <PageMessage title="This lesson isn't here">Your teacher may have moved it. Open the course to see its lessons.</PageMessage>
  return <Reader key={session.id} course={course} session={session} store={store} studentId={work.studentId} onHandedIn={refresh} />
}

function SaveState({ store, isPreview }: { store: StoreApi<WorkStore>; isPreview: boolean }) {
  const state = useStore(store, ({ cards }) => {
    const all = Object.values(cards)
    if (all.some((card) => card.conflict || card.problem)) return "Not saved"
    if (all.some((card) => card.dirty)) return "Saving"
    return all.length > 0 ? "Saved" : ""
  })
  return <p role="status" className={`shrink-0 font-sans text-sm ${state === "Not saved" ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{isPreview ? "Preview" : state}</p>
}

function StepList({ steps, current, store, onPick }: { steps: LessonStep[]; current: number; store: StoreApi<WorkStore>; onPick: (index: number) => void }) {
  const cards = useStore(store, (state) => state.cards)
  return (
    <ol className="space-y-1">
      {steps.map((step, index) => {
        const tasks = stepTasks(step)
        const done = tasks.length > 0 && tasks.every((card) => cards[card.id]?.status === "handed_in")
        const newTopic = step.topic && step.topic !== steps[index - 1]?.topic
        return (
          <li key={step.id}>
            {newTopic && <p className="px-3 pb-1 pt-3 font-sans text-sm font-semibold text-muted-foreground">{step.topic}</p>}
            <button
              type="button"
              aria-current={index === current ? "step" : undefined}
              onClick={() => onPick(index)}
              className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-[15px] leading-snug focus-visible:outline-2 focus-visible:outline-primary ${index === current ? "bg-accent font-semibold text-accent-foreground" : "hover:bg-muted"}`}
            >
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{step.title}{step.block && <span className="font-normal text-muted-foreground"> ({step.block})</span>}</span>
              {done && <CheckCircle2 aria-label="Handed in" className="h-5 w-5 shrink-0 text-[#2e6b4a]" />}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function Reader({ course, session, store, studentId, onHandedIn }: {
  course: StudentCourse
  session: CourseSession
  store: StoreApi<WorkStore>
  studentId: string
  onHandedIn: () => void
}) {
  const router = useRouter()
  const params = useSearchParams()
  const [listOpen, setListOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const steps = useMemo(() => lessonSteps(session), [session])
  const current = Math.min(Math.max(0, Number(params.get("step") ?? 1) - 1 || 0), Math.max(0, steps.length - 1))
  const step = steps[current]
  const nextLesson = course.sessions.find((entry) => entry.order > session.order && lessonSteps(entry).length > 0)
  const courseHref = `/student/courses/${course.id}`

  useEffect(() => {
    const save = () => store.getState().saveNow()
    const saveWhenHidden = () => { if (document.visibilityState === "hidden") save() }
    document.addEventListener("visibilitychange", saveWhenHidden)
    window.addEventListener("online", save)
    return () => {
      document.removeEventListener("visibilitychange", saveWhenHidden)
      window.removeEventListener("online", save)
      save()
    }
  }, [store])

  const go = useCallback((index: number) => {
    store.getState().saveNow()
    setListOpen(false)
    router.replace(`?step=${index + 1}`, { scroll: false })
    window.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [router, store])

  const value = useMemo<LessonWork>(() => ({
    courseId: course.id,
    studentId,
    store,
    isPreview: course.isPreview,
    getContext: (cardId) => withStudentAnswers(buildLessonContext(course.sessions, cardId), course.sessions, cardId, store.getState().cards),
    onHandedIn,
  }), [course, onHandedIn, store, studentId])

  if (!step) return <PageMessage title={session.title}>Your teacher hasn&apos;t added anything to this lesson yet.</PageMessage>

  return (
    <LessonWorkProvider value={value}>
      <header className="sticky top-0 z-30 border-b border-border bg-background pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-2 sm:px-4">
          <Link href={courseHref} aria-label={`Back to ${course.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
            <ArrowLeft aria-hidden className="h-5 w-5" />
          </Link>
          <p className="min-w-0 flex-1 truncate text-base font-semibold">{session.title}</p>
          <div className="pr-2"><SaveState store={store} isPreview={course.isPreview} /></div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-10 px-4 sm:px-6">
        <nav aria-label="Tasks in this lesson" className="sticky top-14 hidden max-h-[calc(100dvh-3.5rem)] w-64 shrink-0 self-start overflow-y-auto py-8 lg:block">
          <StepList steps={steps} current={current} store={store} onPick={go} />
        </nav>
        <main className="min-w-0 flex-1 pb-32 pt-6 lg:pb-12 lg:pt-8">
          {(step.topic || step.block) && <p className="mb-1.5 font-sans text-sm font-semibold text-muted-foreground">{[step.block, step.topic].filter(Boolean).join(", ")}</p>}
          <h1 ref={heading} tabIndex={-1} className="text-2xl outline-none [overflow-wrap:anywhere] sm:text-3xl">{step.title}</h1>
          {step.objective && <p className="mt-2 text-base leading-relaxed text-muted-foreground">{step.objective}</p>}
          <div key={step.id} className="mt-6 space-y-10">
            {step.areas.map((area) => (
              <section key={area.label} aria-label={area.label} className="space-y-8">
                {step.areas.length > 1 && <h2 className="border-b border-border pb-2 text-lg">{area.label}</h2>}
                {area.cards.map((card) => <LessonCard key={card.id} card={card} />)}
              </section>
            ))}
          </div>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3 lg:static lg:mt-12 lg:px-0 lg:pb-0 lg:pt-6">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="lg" disabled={current === 0} onClick={() => go(current - 1)}>Back</Button>
              <button
                type="button"
                onClick={() => setListOpen(true)}
                className="flex h-12 min-w-0 cursor-pointer items-center gap-1 rounded-lg px-3 font-sans text-[15px] font-medium tabular-nums hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary lg:hidden"
              >
                {current + 1} of {steps.length} <ChevronDown aria-hidden className="h-4 w-4 rotate-180" />
              </button>
              {current < steps.length - 1 ? (
                <Button size="lg" onClick={() => go(current + 1)}>Next</Button>
              ) : nextLesson ? (
                <Link href={`${courseHref}/lessons/${nextLesson.order}`} className={buttonVariants({ size: "lg" })}>Next lesson <ArrowRight aria-hidden className="h-4 w-4" /></Link>
              ) : (
                <Link href={courseHref} className={buttonVariants({ size: "lg" })}>Finish</Link>
              )}
            </div>
          </div>
        </main>
      </div>

      <Sheet open={listOpen} onOpenChange={setListOpen} title="In this lesson">
        <div className="px-2"><StepList steps={steps} current={current} store={store} onPick={go} /></div>
      </Sheet>
    </LessonWorkProvider>
  )
}
