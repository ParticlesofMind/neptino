"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react"
import { useStore, type StoreApi } from "zustand"
import { ArrowLeft, ArrowRight, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import type { CourseSession, DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { buildCardFocus } from "@/lib/lesson-chat/card-focus"
import { buildLessonContext } from "@/lib/lesson-chat/lesson-context"
import type { StudentCourse } from "@/lib/student-work/api"
import { checkResponse } from "@/lib/student-work/response"
import { createWorkStore, newCardWork, type WorkStore } from "@/lib/student-work/work-store"
import { Atlas, useAtlasConnected, type AtlasSight } from "./atlas"
import { LessonCard, LessonWorkProvider, type LessonWork } from "./lesson-card"
import { LessonMenu } from "./lesson-menu"
import { LessonPages, partId } from "./lesson-pages"
import { PaperFrame } from "./paper-frame"
import { withStudentAnswers } from "./lesson-chat-context"
import { stageStyle } from "./stage-colour"
import { lessonSteps, stepCards, stepTasks, type LessonStep } from "./lesson-steps"
import { PracticeAgain, useMissed } from "./practice-again"
import { CourseClosed, LoadFailed, PageMessage, PageSkeleton } from "./page-states"
import { saveStatus, useAppLesson } from "./use-app-lesson"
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

const SAVE_LABELS = { "": "", saving: "Saving", saved: "Saved", failed: "Not saved" }

function SaveState({ store, isPreview }: { store: StoreApi<WorkStore>; isPreview: boolean }) {
  const state = useStore(store, saveStatus)
  return <p role="status" className={`shrink-0 font-sans text-sm ${state === "failed" ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{isPreview ? "Preview" : SAVE_LABELS[state]}</p>
}

const MENU_KEY = "neptino:lesson-menu"

const PAGES_QUERY = "(min-width: 1024px)"
const watchWidth = (onChange: () => void) => {
  const query = window.matchMedia(PAGES_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}
/** On a computer a lesson is a set of pages. On a phone it is one part at a time, as wide as the screen. */
const usePages = () => useSyncExternalStore(watchWidth, () => window.matchMedia(PAGES_QUERY).matches, () => false)

/** Whether the menu stands beside the lesson. The choice stays on this device. */
function useMenuShown() {
  const [shown, setShown] = useState(() => localStorage.getItem(MENU_KEY) !== "hidden")
  const toggle = () => {
    localStorage.setItem(MENU_KEY, shown ? "hidden" : "shown")
    setShown(!shown)
  }
  return [shown, toggle] as const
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
  const [sheetOpen, setSheetOpen] = useState(false)
  const [menuShown, toggleMenu] = useMenuShown()
  const heading = useRef<HTMLHeadingElement>(null)
  const steps = useMemo(() => lessonSteps(session), [session])
  const current = Math.min(Math.max(0, Number(params.get("step") ?? 1) - 1 || 0), Math.max(0, steps.length - 1))
  const step = steps[current]
  const tasks = useMemo(() => steps.flatMap(stepTasks), [steps])
  const hasMissed = useMissed(tasks, store).length > 0 && !course.isPreview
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

  const asPages = usePages()
  const [reached, setReached] = useState(current)
  const reach = useCallback((index: number) => {
    setReached(index)
    // Keeps the address on the part being read, for a reload or a narrower window.
    if (params.get("step") !== String(index + 1)) window.history.replaceState(null, "", `?step=${index + 1}`)
  }, [params])
  const go = useCallback((index: number) => {
    store.getState().saveNow()
    setSheetOpen(false)
    if (asPages) {
      document.getElementById(partId(index))?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    router.replace(`?step=${index + 1}`, { scroll: false })
    window.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [asPages, router, store])

  useAppLesson({ steps, current: asPages ? reached : current, store, isPreview: course.isPreview, nextLesson, onPick: go })

  const value = useMemo<LessonWork>(() => ({
    courseId: course.id,
    studentId,
    store,
    isPreview: course.isPreview,
    getContext: (cardId) => withStudentAnswers(buildLessonContext(course.sessions, cardId), course.sessions, cardId, store.getState().cards),
    refresh,
  }), [course, refresh, store, studentId])

  const hasAtlas = useAtlasConnected()
  const look = useCallback((cardId: string | null): AtlasSight => {
    const cards = steps.flatMap(stepCards)
    const card = cards.find((entry) => entry.id === cardId)
    const { response, status } = (card && store.getState().cards[card.id]) ?? newCardWork
    const handedIn = status === "handed_in"
    const near = card ?? stepCards(steps[asPages ? reached : current] ?? steps[0]!)[0]
    return {
      lesson: near ? value.getContext(near.id) : null,
      card: card ? buildCardFocus(card, response, handedIn, handedIn ? checkResponse(card, response) : null) : null,
    }
  }, [asPages, current, reached, steps, store, value])

  const closing = useMemo(() => (hasMissed ? <PracticeAgain courseId={course.id} cards={tasks} store={store} /> : null), [course.id, hasMissed, store, tasks])

  if (!step) return <PageMessage title={session.title}>Your teacher hasn&apos;t added anything to this lesson yet.</PageMessage>

  // In the app a lesson starts with its content, and its first picture is one of the things to look at.
  const onPaper = document.documentElement.dataset.look === "paper"
  const opening = current === 0 && !onPaper ? openingPicture(steps) : null
  const nextHref = nextLesson ? `${courseHref}/lessons/${nextLesson.order}` : courseHref

  const menu = <LessonMenu course={course} session={session} steps={steps} current={asPages ? reached : current} store={store} onPick={go} />

  return (
    <LessonWorkProvider value={value}>
      <div className="flex min-h-dvh" style={stageStyle(course.sessions, session)}>
      {menuShown && (
        <aside id="lesson-menu" className="in-app:hidden sticky top-0 hidden h-dvh w-72 shrink-0 animate-fade-in overflow-y-auto overscroll-contain border-r border-border bg-background p-2 lg:block">
          {menu}
        </aside>
      )}
      <div className="@container/lesson flex min-w-0 flex-1 flex-col">
      <header className="in-app:hidden sticky top-0 z-30 border-b border-border bg-background pt-[env(safe-area-inset-top,0px)]">
        <div className="flex h-14 items-center gap-1 px-2 sm:px-3">
          <button type="button" aria-label="Open the menu" onClick={() => setSheetOpen(true)} className={`${MENU_BUTTON} flex lg:hidden`}><Menu aria-hidden className="h-5 w-5" /></button>
          <button type="button" aria-label={menuShown ? "Hide the menu" : "Show the menu"} aria-expanded={menuShown} aria-controls="lesson-menu" onClick={toggleMenu} className={`${MENU_BUTTON} hidden lg:flex`}>
            {menuShown ? <PanelLeftClose aria-hidden className="h-5 w-5" /> : <PanelLeftOpen aria-hidden className="h-5 w-5" />}
          </button>
          <p className="min-w-0 truncate px-1 text-base font-semibold">{session.title}<span className="sr-only">, part {current + 1} of {steps.length}</span></p>
          <div className="ml-auto flex items-center gap-2 pl-2 pr-2"><SaveState store={store} isPreview={course.isPreview} />
            {hasAtlas && <Button variant="ghost" className="h-11 px-3 text-base" onClick={() => void window.neptino?.summonAtlas?.()}>Atlas</Button>}
          </div>
        </div>
        <Track steps={steps} current={asPages ? reached : current} store={store} />
      </header>

      {asPages ? (
        <main className="w-full flex-1 bg-neutral-200/70 px-4 py-8 in-app:pb-32">
          <LessonPages course={course} session={session} steps={steps} heading={heading} startAt={current} onReach={reach} onPick={go} closing={closing} />
          <nav aria-label="Through the lesson" className="in-app:hidden mx-auto mt-8 flex max-w-[794px]">
            <Link href={nextHref} aria-label={nextLesson ? `Next lesson: ${nextLesson.title}` : "Finish"} className={FORWARD_CLASS} style={nextLesson && stageStyle(course.sessions, nextLesson)}>
              <ForwardLabel hint={nextLesson ? "Next lesson" : "That was the last lesson"} title={nextLesson ? nextLesson.title : "Finish"} />
            </Link>
          </nav>
        </main>
      ) : (
      <main className="w-full flex-1 overflow-x-clip in-app:pb-24 paper:pb-0!">
        {current === 0 && !onPaper
          ? <Opening session={session} picture={opening} heading={heading} title={session.title} />
          : null}
        <div className="mx-auto w-full max-w-[72rem] px-4 pb-10 pt-5 paper:max-w-none! paper:p-0! sm:px-8 sm:pb-24 sm:pt-16">
          <div key={step.id}>
            <div className="mb-6 animate-fade-up paper:mb-0! paper:animate-none! paper:snap-start paper:pb-6 paper:pl-[max(1rem,env(safe-area-inset-left,0px))] paper:pr-[max(1rem,env(safe-area-inset-right,0px))] paper:pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] sm:mb-16">
              {onPaper && <p className="mb-1 text-base text-muted-foreground"><span className="mr-3 tabular-nums text-foreground">{session.order}.{current + 1}</span>{session.title}</p>}
              {step.block && !onPaper && <p className="mb-1 font-sans text-sm sm:mb-2 sm:text-base text-muted-foreground">{step.block}</p>}
              <StepTitle ref={current === 0 && !onPaper ? undefined : heading} level={current === 0 && !onPaper ? "h2" : "h1"}>{step.title}</StepTitle>
              {step.objective && <p className="mt-2 max-w-[46ch] text-base leading-snug sm:mt-4 text-muted-foreground sm:text-2xl paper:mt-1! paper:text-base!">{step.objective}</p>}
            </div>
            <div className="boxes space-y-8 paper:space-y-0! sm:space-y-24">
              {step.areas.flatMap((area) => area.cards).filter((card) => card !== opening).map((card) => <LessonCard key={card.id} card={card} />)}
              {current === steps.length - 1 && !course.isPreview && <PracticeAgain courseId={course.id} cards={tasks} store={store} />}
            </div>
          </div>

          <nav aria-label="Through the lesson" className="in-app:hidden mt-10 flex flex-col gap-3 sm:mt-24 sm:flex-row-reverse">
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
      )}
      </div>
      </div>

      {onPaper && <PaperFrame />}
      {hasAtlas && <Atlas look={look} />}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen} title="Lessons">
        <div className="px-2">{menu}</div>
      </Sheet>
    </LessonWorkProvider>
  )
}

const MENU_BUTTON = "h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
const FORWARD_CLASS = "ink stage group flex min-h-20 flex-1 cursor-pointer items-end justify-between gap-6 rounded-2xl px-5 py-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#2467d4] sm:min-h-44 sm:px-9 sm:py-8"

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
  return <Level ref={ref} tabIndex={-1} className="max-w-[24ch] text-2xl font-bold leading-[1.1] tracking-[-0.02em] sm:max-w-[18ch] sm:text-[clamp(2.25rem,6.2cqi,4.75rem)] sm:leading-[1] sm:tracking-[-0.04em] paper:text-[min(1.75rem,12vw)]! paper:font-semibold! paper:leading-[1.15]! paper:tracking-[-0.02em]! outline-none [text-wrap:balance] [overflow-wrap:anywhere]">{children}</Level>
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
  const size = title.length > 34 ? "text-3xl sm:text-[clamp(2.75rem,9cqi,8rem)]" : "text-3xl sm:text-[clamp(3.5rem,13cqi,12rem)]"
  return (
    <div className={`ink ${picture ? "" : "stage"} relative flex flex-col justify-end overflow-hidden ${picture ? "min-h-[36dvh] sm:min-h-[88dvh]" : "sm:min-h-[62dvh]"}`}>
      {picture && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={text("url")} alt={text("alt")} className="absolute inset-0 h-full w-full animate-fade-in object-cover" />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(14_17_22/0.94),rgb(14_17_22/0.68)_45%,rgb(14_17_22/0.15))]" />
        </>
      )}
      <div className="relative mx-auto w-full max-w-[72rem] px-4 pb-4 pt-4 sm:px-8 sm:pb-14 sm:pt-24">
        <p className="animate-fade-in font-sans text-sm sm:text-lg">Lesson {session.order}{session.moduleName ? `, ${session.moduleName}` : ""}</p>
        <h1 ref={heading} tabIndex={-1} aria-label={title} className={`mt-1 font-bold leading-[1.05] tracking-[-0.03em] outline-none sm:mt-3 sm:leading-[0.92] sm:tracking-[-0.05em] sm:-ml-1 ${size}`}>
          {words.map((word, index) => (
            <span key={index} aria-hidden className="mr-[0.22em] inline-block overflow-hidden -mb-[0.25em]">
              <span className="inline-block pb-[0.25em] animate-[rise-in_0.9s_cubic-bezier(0.16,1,0.3,1)_both]" style={{ animationDelay: `${index * 80}ms` }}>{word}</span>
            </span>
          ))}
        </h1>
        {(text("caption") || text("attribution")) && <p className="mt-2 max-w-[60ch] text-[13px] leading-snug text-muted-foreground sm:mt-6 sm:text-[15px] sm:leading-relaxed">{[text("caption"), text("attribution")].filter(Boolean).join(" ")}</p>}
      </div>
    </div>
  )
}
