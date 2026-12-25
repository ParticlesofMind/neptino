import { useEffect, useMemo } from "react"
import { useStore, type StoreApi } from "zustand"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import { inApp, tellApp, type SaveStatus } from "@/lib/app/host"
import type { WorkStore } from "@/lib/student-work/work-store"
import { stepTasks, type LessonStep } from "./lesson-steps"

export function saveStatus({ cards }: Pick<WorkStore, "cards">): SaveStatus {
  const all = Object.values(cards)
  if (all.some((card) => card.conflict || card.problem)) return "failed"
  if (all.some((card) => card.dirty)) return "saving"
  return all.length > 0 ? "saved" : ""
}

/** Keeps the iPhone app's title, progress and Next button in step with the open lesson. */
export function useAppLesson({ steps, current, store, isPreview, nextLesson, onPick }: {
  steps: LessonStep[]
  current: number
  store: StoreApi<WorkStore>
  isPreview: boolean
  nextLesson: CourseSession | undefined
  onPick: (index: number) => void
}) {
  const save = useStore(store, saveStatus)
  const tasks = useMemo(() => steps.map((step) => stepTasks(step).map((card) => card.id)), [steps])
  // A string, so a keystroke in an answer does not count as a change.
  const handedIn = useStore(store, ({ cards }) => tasks.map((ids) => ids.filter((id) => cards[id]?.status === "handed_in").length).join())

  useEffect(() => {
    if (!inApp()) return
    const done = handedIn.split(",").map(Number)
    tellApp({
      type: "lesson",
      current,
      parts: steps.map((step, index) => ({ title: step.title, block: step.block, tasks: tasks[index]!.length, handedIn: done[index] ?? 0 })),
      save: isPreview ? "" : save,
      next: nextLesson ? { order: nextLesson.order, title: nextLesson.title } : null,
    })
  }, [current, handedIn, isPreview, nextLesson, save, steps, tasks])

  useEffect(() => {
    if (!inApp()) return
    window.neptino = { ...window.neptino, goToPart: onPick }
    return () => { delete window.neptino?.goToPart }
  }, [onPick])
}
