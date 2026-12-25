"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { useStore, type StoreApi } from "zustand"
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown } from "lucide-react"
import type { CourseSession, DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { buildLessonContext } from "@/lib/lesson-chat/lesson-context"
import type { StudentCourse } from "@/lib/student-work/api"
import { createWorkStore, type WorkStore } from "@/lib/student-work/work-store"
import { LessonCard, LessonWorkProvider, type LessonWork } from "./lesson-card"
import { withStudentAnswers } from "./lesson-chat-context"
import { stageStyle } from "./stage-colour"
import { lessonSteps, stepTasks, type LessonStep } from "./lesson-steps"
import { PracticeAgain } from "./practice-again"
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
  return <Reader key={session.id} course={course} session={session} store={store} studentId={work.studentId} refresh={refresh} />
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

function Reader({ course, session, store, studentId, refresh }: {
  course: StudentCourse
  session: CourseSession
  store: StoreApi<WorkStore>
  studentId: string
  refresh: () => void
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
    refresh,
  }), [course, refresh, store, studentId])

  if (!step) return <PageMessage title={session.title}>Your teacher hasn&apos;t added anything to this lesson yet.</PageMessage>

  const opening = current === 0 ? openingPicture(steps) : null
  const nextHref = nextLesson ? `${courseHref}/lessons/${nextLesson.order}` : courseHref

  return (
    <LessonWorkProvider value={value}>
      <div className="contents" style={stageStyle(course.sessions, session)}>
      <header className="sticky top-0 z-30 border-b border-border bg-background pt-[env(safe-area-inset-top,0px)]">
        <div className="flex h-14 items-center gap-2 px-2 sm:px-4">
          <Link href={courseHref} aria-label={`Back to ${course.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
            <ArrowLeft aria-hidden className="h-5 w-5" />
          </Link>
          <button type="button" onClick={() => setListOpen(true)} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
            <span className="truncate text-base font-semibold">{session.title}</span>
            <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">, {current + 1} of {steps.length}. Show everything in this lesson</span>
          </button>
          <div className="ml-auto pr-2"><SaveState store={store} isPreview={course.isPreview} /></div>
        </div>
        <Track steps={steps} current={current} store={store} />
      </header>

      <main className="w-full flex-1 overflow-x-clip">
        {current === 0
          ? <Opening session={session} picture={opening} heading={heading} title={session.title} />
          : null}
        <div className="mx-auto w-full max-w-[72rem] px-4 pb-16 pt-10 sm:px-8 sm:pb-24 sm:pt-16">
          <div key={step.id}>
            <div className="mb-10 animate-fade-up sm:mb-16">
              {step.block && <p className="mb-2 font-sans text-base text-muted-foreground">{step.block}</p>}
              <StepTitle ref={current === 0 ? undefined : heading} level={current === 0 ? "h2" : "h1"}>{step.title}</StepTitle>
              {step.objective && <p className="mt-4 max-w-[46ch] text-xl leading-snug text-muted-foreground sm:text-2xl">{step.objective}</p>}
            </div>
            <div className="space-y-16 sm:space-y-24">
              {step.areas.flatMap((area) => area.cards).filter((card) => card !== opening).map((card) => <LessonCard key={card.id} card={card} />)}
              {current === steps.length - 1 && !course.isPreview && <PracticeAgain courseId={course.id} cards={steps.flatMap(stepTasks)} store={store} />}
            </div>
          </div>

          <nav aria-label="Through the lesson" className="mt-16 flex flex-col gap-3 sm:mt-24 sm:flex-row-reverse">
            {steps[current + 1] ? (
              <button type="button" aria-label={`Next: ${steps[current + 1]!.title}`} onClick={() => go(current + 1)} className={FORWARD_CLASS}>
                <ForwardLabel hint="Next" title={steps[current + 1]!.title} />
              </button>
            ) : (
              <Link href={nextHref} aria-label={nextLesson ? `Next lesson: ${nextLesson.title}` : "Finish"} className={FORWARD_CLASS} style={nextLesson && stageStyle(course.sessions, nextLesson)}>
                <ForwardLabel hint={nextLesson ? "Next lesson" : "That was the last lesson"} title={nextLesson ? nextLesson.title : "Finish"} />
              </Link>
            )}
            {current > 0 && <Button variant="ghost" size="lg" onClick={() => go(current - 1)} className="h-14 shrink-0 sm:h-auto sm:px-8"><ArrowLeft aria-hidden className="h-5 w-5" />Back</Button>}
          </nav>
        </div>
      </main>

      </div>

      <Sheet open={listOpen} onOpenChange={setListOpen} title="In this lesson">
        <div className="px-2"><StepList steps={steps} current={current} store={store} onPick={go} /></div>
      </Sheet>
    </LessonWorkProvider>
  )
}

const FORWARD_CLASS = "ink stage group flex min-h-32 flex-1 cursor-pointer items-end justify-between gap-6 rounded-2xl px-5 py-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#2467d4] sm:min-h-44 sm:px-9 sm:py-8"

function ForwardLabel({ hint, title }: { hint: string; title: string }) {
  return (
    <>
      <span className="min-w-0">
        <span className="block font-sans text-base text-muted-foreground">{hint}</span>
        <span className="mt-1 block text-2xl font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-4xl">{title}</span>
      </span>
      <ArrowRight aria-hidden className="h-8 w-8 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5" />
    </>
  )
}

function StepTitle({ ref, level: Level, children }: { ref?: RefObject<HTMLHeadingElement | null>; level: "h1" | "h2"; children: string }) {
  return <Level ref={ref} tabIndex={-1} className="max-w-[18ch] text-[clamp(2.25rem,6.2vw,4.75rem)] font-bold leading-[1] tracking-[-0.04em] outline-none [text-wrap:balance] [overflow-wrap:anywhere]">{children}</Level>
}

/** One segment for each part of the lesson, filled as its tasks are handed in. */
function Track({ steps, current, store }: { steps: LessonStep[]; current: number; store: StoreApi<WorkStore> }) {
  const cards = useStore(store, (state) => state.cards)
  return (
    <div aria-hidden className="flex gap-1 px-1 pb-1">
      {steps.map((step, index) => {
        const tasks = stepTasks(step)
        const share = tasks.length > 0 ? tasks.filter((card) => cards[card.id]?.status === "handed_in").length / tasks.length : index < current ? 1 : 0
        return (
          <span key={step.id} className={`h-1 flex-1 overflow-hidden rounded-full ${index === current ? "bg-input" : "bg-muted"}`}>
            <span className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${share * 100}%` }} />
          </span>
        )
      })}
    </div>
  )
}

/** A plain picture at the very start opens the lesson. One with details to look into keeps its own place. */
function openingPicture(steps: LessonStep[]) {
  const first = steps[0]?.areas[0]?.cards[0]
  return first?.cardType === "image" && first.content.url && !(Array.isArray(first.content.hotspots) && first.content.hotspots.length > 0) ? first : null
}

function Opening({ session, picture, heading, title }: { session: CourseSession; picture: DroppedCard | null; heading: RefObject<HTMLHeadingElement | null>; title: string }) {
  const text = (key: string) => (typeof picture?.content[key] === "string" ? picture.content[key] : "")
  const words = title.split(/\s+/)
  const size = title.length > 34 ? "text-[clamp(2.75rem,9vw,8rem)]" : "text-[clamp(3.5rem,13vw,12rem)]"
  return (
    <div className={`ink ${picture ? "" : "stage"} relative flex flex-col justify-end overflow-hidden ${picture ? "min-h-[88dvh]" : "min-h-[62dvh]"}`}>
      {picture && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={text("url")} alt={text("alt")} className="absolute inset-0 h-full w-full animate-fade-in object-cover" />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(14_17_22/0.92),rgb(14_17_22/0.55)_45%,rgb(14_17_22/0.1))]" />
        </>
      )}
      <div className="relative mx-auto w-full max-w-[72rem] px-4 pb-8 pt-24 sm:px-8 sm:pb-14">
        <p className="animate-fade-in font-sans text-base sm:text-lg">Lesson {session.order}{session.moduleName ? `, ${session.moduleName}` : ""}</p>
        <h1 ref={heading} tabIndex={-1} aria-label={title} className={`mt-3 font-bold leading-[0.92] tracking-[-0.05em] outline-none sm:-ml-1 ${size}`}>
          {words.map((word, index) => (
            <span key={index} aria-hidden className="mr-[0.22em] inline-block overflow-hidden pb-[0.12em] -mb-[0.12em]">
              <span className="inline-block animate-[rise-in_0.9s_cubic-bezier(0.16,1,0.3,1)_both]" style={{ animationDelay: `${index * 80}ms` }}>{word}</span>
            </span>
          ))}
        </h1>
        {(text("caption") || text("attribution")) && <p className="mt-6 max-w-[60ch] text-[15px] leading-relaxed text-muted-foreground">{[text("caption"), text("attribution")].filter(Boolean).join(" ")}</p>}
      </div>
    </div>
  )
}
