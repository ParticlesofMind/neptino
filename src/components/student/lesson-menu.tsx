"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef } from "react"
import { useStore, type StoreApi } from "zustand"
import { ArrowLeft, CheckCircle2 } from "lucide-react"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import type { StudentCourse } from "@/lib/student-work/api"
import type { WorkStore } from "@/lib/student-work/work-store"
import { lessonSteps, stepTasks, type LessonStep } from "./lesson-steps"

const ROW = "flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] leading-snug focus-visible:outline-2 focus-visible:outline-primary"

interface LessonMenuProps {
  course: StudentCourse
  session: CourseSession
  steps: LessonStep[]
  current: number
  store: StoreApi<WorkStore>
  onPick: (index: number) => void
}

/** The whole course, with the open lesson unfolded into its parts. */
export function LessonMenu({ course, session, steps, current, store, onPick }: LessonMenuProps) {
  const open = useRef<HTMLLIElement>(null)
  const modules = useMemo(() => {
    const groups: Array<{ name: string; lessons: CourseSession[] }> = []
    for (const lesson of course.sessions) {
      const name = lesson.moduleName ?? ""
      const last = groups.at(-1)
      if (last?.name === name) last.lessons.push(lesson)
      else groups.push({ name, lessons: [lesson] })
    }
    return groups
  }, [course.sessions])

  useEffect(() => { open.current?.scrollIntoView({ block: "nearest" }) }, [])

  return (
    <nav aria-label="Lessons" className="font-sans">
      <Link href={`/student/courses/${course.id}`} aria-label={`Back to ${course.name}`} className={`${ROW} font-semibold hover:bg-muted`}>
        <ArrowLeft aria-hidden className="h-4 w-4 shrink-0" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{course.name}</span>
      </Link>
      {modules.map((group, index) => (
        <div key={`${group.name}-${index}`} className="mt-4">
          {group.name && <p className="px-3 pb-1 text-[0.72rem] uppercase tracking-[0.08em] text-muted-foreground">{group.name}</p>}
          <ol>
            {group.lessons.map((lesson) => {
              const label = <><span className="w-5 shrink-0 tabular-nums text-muted-foreground">{lesson.order}</span><span className="min-w-0 [overflow-wrap:anywhere]">{lesson.title}</span></>
              if (lesson.id === session.id) {
                return (
                  <li key={lesson.id} ref={open}>
                    <p className={`${ROW} font-semibold`}>{label}</p>
                    <Parts steps={steps} current={current} store={store} onPick={onPick} />
                  </li>
                )
              }
              return (
                <li key={lesson.id}>
                  {lessonSteps(lesson).length > 0
                    ? <Link href={`/student/courses/${course.id}/lessons/${lesson.order}`} className={`${ROW} hover:bg-muted`}>{label}</Link>
                    : <p className={`${ROW} text-muted-foreground`}>{label}</p>}
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </nav>
  )
}

function Parts({ steps, current, store, onPick }: Pick<LessonMenuProps, "steps" | "current" | "store" | "onPick">) {
  const cards = useStore(store, (state) => state.cards)
  return (
    <ol className="mb-2 ml-5 border-l border-border pl-2">
      {steps.map((step, index) => {
        const tasks = stepTasks(step)
        const done = tasks.length > 0 && tasks.every((card) => cards[card.id]?.status === "handed_in")
        return (
          <li key={step.id}>
            <button
              type="button"
              aria-current={index === current ? "step" : undefined}
              onClick={() => onPick(index)}
              className={`${ROW} cursor-pointer ${index === current ? "bg-muted font-semibold" : "hover:bg-muted/60"}`}
            >
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{step.title}{step.block && <span className="font-normal text-muted-foreground"> ({step.block})</span>}</span>
              {done && <CheckCircle2 aria-label="Handed in" className="h-5 w-5 shrink-0 text-muted-foreground" />}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
