"use client"

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"
import type { CourseSession, DroppedCard } from "@/components/coursebuilder/create/types"
import { DEFAULT_PAGE_CONFIG, type CanvasPageConfig } from "@/lib/page-config"
import type { StudentCourse } from "@/lib/student-work/api"
import { LABEL_CLASS, LessonCard } from "./lesson-card"
import type { LessonStep } from "./lesson-steps"
import { paginate, type PageSize } from "./paginate"

/** Cards that need width more than height get a page turned sideways, like a plate in a book. */
const SIDEWAYS = new Set<string>(["scene", "map", "model-3d", "village-3d", "rich-sim"])

/** Folio's running head and foot: small capitals in the sans, like a book. */
export const RUNNING_CLASS = "flex shrink-0 justify-between gap-6 px-6 font-sans text-[0.72rem] uppercase tracking-[0.08em] text-muted-foreground"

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
    <div ref={root} data-format="pages" className="folio relative text-[1.0625rem] leading-[1.5] [--picture-height:40rem]" style={{ height: layout.height }} onPointerDownCapture={settle} onKeyDownCapture={settle}>
      {layout.pages.map((page, index) => (
        <div key={page.firstKey} className="absolute inset-x-0 mx-auto flex flex-col justify-between bg-background shadow-md ring-1 ring-border" style={{ top: page.top, height: page.height, width: widthOf(page.wide) }}>
          <div className={`${RUNNING_CLASS} items-end pb-2`} style={{ height: size.margins.top - HEADER_GAP }}>
            <span className="truncate">{course.name}</span>
            <span className="shrink-0">{course.teacherName}</span>
          </div>
          <div className={`${RUNNING_CLASS} items-start pt-2`} style={{ height: size.margins.bottom - HEADER_GAP }}>
            <span className="truncate">{[session.title, session.moduleName].filter(Boolean).join(" · ")}</span>
            <span className="tabular-nums" aria-label={`Page ${index + 1}`}>{index + 1}</span>
          </div>
        </div>
      ))}
      {blocks.map((block, index) => (
        <div key={block.key} data-block={block.key} className="absolute inset-x-0 mx-auto" style={{ top: layout.tops[index], width: isMeasured ? inner(block.wide) : undefined }}>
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
      <p className={LABEL_CLASS}>Lesson {session.order}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-2 text-[2.25rem] font-semibold leading-[1.1] tracking-[-0.015em] outline-none [text-wrap:balance] [overflow-wrap:anywhere]">{session.title}</h1>
      <section aria-label="Program" className="mt-8 border-t border-foreground text-[0.95em] leading-snug">
        <table className="w-full border-collapse text-left align-top">
          <thead className="border-b border-border">
            <tr>{["Topic", "Objective", "Task"].map((name) => <th key={name} className={`${LABEL_CLASS} py-2 pr-3 font-normal`}>{name}</th>)}</tr>
          </thead>
          <tbody className="align-top">
            {steps.map((step, index) => {
              const topicRows = span("topic", index)
              const objectiveRows = span("objective", index)
              return (
                <tr key={step.id} className="border-b border-border last:border-b-0">
                  {topicRows > 0 && <td rowSpan={topicRows} className="w-[26%] py-2.5 pr-3 font-semibold">{step.topic}</td>}
                  {objectiveRows > 0 && <td rowSpan={objectiveRows} className="w-[40%] py-2.5 pr-3 italic">{step.objective}</td>}
                  <td><button type="button" onClick={() => onPick(index)} className="min-h-11 w-full cursor-pointer py-2.5 text-left underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">{step.title}</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}

/**
 * One card on a page: no box, only space. The card that opens a part carries the part's name once, as a chapter heading;
 * the objective and topic are in the program at the start of the lesson and in the menu, not on the cards.
 */
export function Framed({ card, part, step, topic }: { card: DroppedCard; part: number | null; step: LessonStep; topic: string }) {
  return (
    <div id={part === null ? undefined : partId(part)} className="scroll-mt-24 py-4">
      {topic && <p className={`${LABEL_CLASS} mb-6`}>{topic}</p>}
      {part !== null && <h2 className="mb-5 text-[1.5em] font-semibold leading-[1.15] tracking-[-0.01em] [overflow-wrap:anywhere]">{step.title}</h2>}
      <LessonCard card={card} />
    </div>
  )
}
