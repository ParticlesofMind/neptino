"use client"

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"
import type { CourseSession, DroppedCard } from "@/components/coursebuilder/create/types"
import { DEFAULT_PAGE_CONFIG, type CanvasPageConfig } from "@/lib/page-config"
import type { StudentCourse } from "@/lib/student-work/api"
import { LessonCard } from "./lesson-card"
import type { LessonStep } from "./lesson-steps"
import { paginate, type PageSize } from "./paginate"

/** Cards that need width more than height get a page turned sideways, like a plate in a book. */
const SIDEWAYS = new Set<string>(["scene", "map", "model-3d", "village-3d", "rich-sim"])

const MIN_MARGIN = 24
const HEADER_GAP = 24
/** Room for the line of text above and below the cards, however narrow the course's margins are. */
const MIN_BAND = 68

function pageSize({ widthPx, heightPx, margins }: CanvasPageConfig): PageSize {
  const isPortrait = heightPx > widthPx
  return {
    width: widthPx,
    height: heightPx,
    sideways: isPortrait ? { width: heightPx, height: widthPx } : { width: DEFAULT_PAGE_CONFIG.heightPx, height: DEFAULT_PAGE_CONFIG.widthPx },
    margins: { ...margins, top: Math.max(MIN_BAND, margins.top), bottom: Math.max(MIN_BAND, margins.bottom) },
  }
}

interface Block {
  key: string
  /** The part of the lesson it belongs to, or -1 for the opening. */
  step: number
  wide: boolean
  startsPage?: boolean
  content: ReactNode
}

interface LessonPagesProps {
  course: StudentCourse
  session: CourseSession
  steps: LessonStep[]
  heading: RefObject<HTMLHeadingElement | null>
  closing: ReactNode
  /** Opens here. */
  startAt: number
  /** The part the student is reading now. */
  onReach: (step: number) => void
  onPick: (step: number) => void
}

export const partId = (step: number) => `part-${step + 1}`

/** The lesson on the course's own paper: the pages the teacher builds on, with every card alive in them. */
export function LessonPages({ course, session, steps, heading, closing, startAt, onReach, onPick }: LessonPagesProps) {
  const size = pageSize(course.page)
  const blocks = useMemo<Block[]>(() => {
    // The program already names a lesson's only topic.
    const hasTopics = steps.some((step) => step.topic !== steps[0]!.topic)
    const list: Block[] = [{ key: "opening", step: -1, wide: false, content: <Opening session={session} steps={steps} heading={heading} onPick={onPick} /> }]
    steps.forEach((step, index) => {
      const newTopic = step.topic !== "" && step.topic !== steps[index - 1]?.topic
      step.areas.flatMap((area) => area.cards).forEach((card, order) => {
        list.push({
          key: card.id,
          step: index,
          wide: SIDEWAYS.has(card.cardType),
          content: <Framed card={card} part={order === 0 ? index : null} step={step} topic={order === 0 && newTopic && hasTopics ? step.topic : ""} />,
        })
      })
    })
    if (closing) list.push({ key: "closing", step: steps.length - 1, wide: false, startsPage: true, content: closing })
    return list
  }, [closing, heading, onPick, session, steps])

  const [space, setSpace] = useState(0)
  const [heights, setHeights] = useState<Record<string, number>>({})
  const [breaks, setBreaks] = useState<ReadonlySet<string>>()
  const root = useRef<HTMLDivElement>(null)
  const observer = useRef<ResizeObserver>(null)

  useLayoutEffect(() => {
    const element = root.current!
    const measure = () => {
      setSpace(element.clientWidth)
      setHeights((before) => {
        const now = Object.fromEntries([...element.querySelectorAll<HTMLElement>("[data-block]")].map((block) => [block.dataset.block!, block.offsetHeight]))
        return Object.keys(now).length === Object.keys(before).length && Object.entries(now).every(([key, height]) => before[key] === height) ? before : now
      })
    }
    measure()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(element)
    element.querySelectorAll("[data-block]").forEach((block) => observer.current!.observe(block))
    return () => observer.current?.disconnect()
  }, [blocks])

  const layout = paginate(blocks.map(({ key, wide, startsPage }) => ({ key, wide, startsPage, height: heights[key] ?? 0 })), size, breaks)
  const widthOf = (wide: boolean) => Math.min(space, wide ? size.sideways.width : size.width)
  // On a small screen the paper gives up its side margins before a card gets smaller.
  const inner = (wide: boolean) => Math.min(widthOf(wide) - 2 * MIN_MARGIN, (wide ? size.sideways.width : size.width) - size.margins.left - size.margins.right)
  const settle = () => { if (!breaks) setBreaks(new Set(layout.pages.map(({ firstKey }) => firstKey))) }

  // The part whose page is under the upper third of the window.
  const starts = useRef<number[]>([])
  useLayoutEffect(() => { starts.current = layout.tops })
  const report = useCallback(() => {
    const line = window.innerHeight / 3 - (root.current?.getBoundingClientRect().top ?? 0)
    const at = starts.current.findLastIndex((top) => top <= line)
    onReach(Math.max(0, blocks[Math.max(0, at)]?.step ?? 0))
  }, [blocks, onReach])
  useLayoutEffect(() => {
    window.addEventListener("scroll", report, { passive: true })
    return () => window.removeEventListener("scroll", report)
  }, [report])

  const isMeasured = space > 0
  const opensAt = useRef(startAt)
  useLayoutEffect(() => {
    if (!isMeasured || opensAt.current === 0) return
    document.getElementById(partId(opensAt.current))?.scrollIntoView({ block: "start" })
    opensAt.current = 0
  }, [isMeasured])

  return (
    <div ref={root} data-format="pages" className="relative [--picture-height:21rem]" style={{ height: layout.height }} onPointerDownCapture={settle} onKeyDownCapture={settle}>
      {layout.pages.map((page, index) => (
        <div key={page.firstKey} className="absolute inset-x-0 mx-auto flex flex-col justify-between bg-white shadow-md ring-1 ring-neutral-200" style={{ top: page.top, height: page.height, width: widthOf(page.wide) }}>
          <div className="flex shrink-0 items-center justify-between gap-6 border-b border-border px-5 font-sans text-sm" style={{ height: size.margins.top - HEADER_GAP }}>
            <span className="truncate font-semibold">{course.name}</span>
            <span className="shrink-0 text-muted-foreground">{course.teacherName}</span>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-6 border-t border-border px-5 font-sans text-sm text-muted-foreground" style={{ height: size.margins.bottom - HEADER_GAP }}>
            <span className="truncate">{[session.title, session.moduleName].filter(Boolean).join(" · ")}</span>
            <span className="tabular-nums" aria-label={`Page ${index + 1}`}>{index + 1}</span>
          </div>
        </div>
      ))}
      {/* The first picture is lower, so that it fits under the program on the opening page. */}
      {blocks.map((block, index) => (
        <div key={block.key} data-block={block.key} className={`absolute inset-x-0 mx-auto ${index === 1 ? "[--picture-height:13rem]" : ""}`} style={{ top: layout.tops[index], width: isMeasured ? inner(block.wide) : undefined }}>
          {block.content}
        </div>
      ))}
    </div>
  )
}

function Opening({ session, steps, heading, onPick }: Pick<LessonPagesProps, "session" | "steps" | "heading" | "onPick">) {
  const span = (of: "topic" | "objective", index: number) => {
    const same = (step?: LessonStep) => step !== undefined && step.topic === steps[index]!.topic && (of === "topic" || step.objective === steps[index]!.objective)
    if (same(steps[index - 1])) return 0
    let rows = 1
    while (same(steps[index + rows])) rows += 1
    return rows
  }
  return (
    <>
      <p className="font-sans text-base text-muted-foreground">Lesson {session.order}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 text-[2.75rem] font-bold leading-[1.05] tracking-[-0.03em] outline-none [text-wrap:balance] [overflow-wrap:anywhere]">{session.title}</h1>
      <section aria-label="Program" className="mt-5 overflow-hidden rounded-lg border border-border font-sans text-[15px] leading-snug">
        <h2 className="border-b border-border bg-muted/40 px-3 py-2 font-sans text-sm font-semibold tracking-normal text-muted-foreground">Program</h2>
        <table className="w-full border-collapse text-left align-top">
          <thead className="border-b border-border text-sm text-muted-foreground">
            <tr>{["Topic", "Objective", "Task"].map((name) => <th key={name} className="px-3 py-2 font-medium">{name}</th>)}</tr>
          </thead>
          <tbody className="align-top">
            {steps.map((step, index) => {
              const topicRows = span("topic", index)
              const objectiveRows = span("objective", index)
              return (
                <tr key={step.id} className="border-b border-border/70 last:border-b-0">
                  {topicRows > 0 && <td rowSpan={topicRows} className="w-[26%] px-3 py-2 font-semibold">{step.topic}</td>}
                  {objectiveRows > 0 && <td rowSpan={objectiveRows} className="w-[40%] px-3 py-2">{step.objective}</td>}
                  <td><button type="button" onClick={() => onPick(index)} className="min-h-11 w-full cursor-pointer px-3 py-2 text-left text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">{step.title}</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}

function Framed({ card, part, step, topic }: { card: DroppedCard; part: number | null; step: LessonStep; topic: string }) {
  return (
    <>
      {topic && <p className="mb-4 text-2xl font-bold tracking-[-0.02em]">{topic}</p>}
      <div id={part === null ? undefined : partId(part)} className="scroll-mt-24 overflow-hidden rounded-lg border border-border bg-white">
        {part !== null && (
          <div className="border-b border-border bg-muted/40 px-5 py-3">
            {step.objective && <p className="font-sans text-sm leading-snug text-muted-foreground">{step.objective}</p>}
            <h2 className="mt-0.5 text-xl font-bold leading-snug tracking-[-0.01em] [overflow-wrap:anywhere]">{step.title}</h2>
          </div>
        )}
        <div className="px-5 py-4"><LessonCard card={card} /></div>
      </div>
    </>
  )
}
