import type { BlockKey, CourseSession, TaskAreaKind } from "../types"
import { computeScopedFlatCardRange } from "./layout-engine-helpers"

/**
 * Flat card range for every scoped card in a task span.
 *
 * Indexes match `computeScopedFlatCardRange`: position in the session-wide
 * dropped-card list sorted by `order` within each task. Content.tsx and
 * CanvasPage both slice that list, so task-level pages must use the same
 * space as mid-task card slices.
 *
 * An open `taskEnd` means "the rest of this objective" and leaves `end`
 * unset, matching the previous whole-objective card ranges.
 */
export function scopedCardRangeForTasks(
  session: CourseSession,
  topicIdx: number,
  objIdx: number,
  taskStart: number,
  taskEnd: number | undefined,
  blockKey: BlockKey,
  visibleTaskAreas: TaskAreaKind[],
): { start: number; end?: number } | undefined {
  const tasks = session.topics[topicIdx]?.objectives[objIdx]?.tasks
  if (!tasks) return undefined

  const last = taskEnd ?? tasks.length
  let start: number | undefined
  let end: number | undefined

  for (let taskIdx = taskStart; taskIdx < last; taskIdx += 1) {
    const task = tasks[taskIdx]
    if (!task) continue
    const scopedCount = task.droppedCards.filter((card) => {
      const blockMatch = !card.blockKey || card.blockKey === blockKey
      return blockMatch && visibleTaskAreas.includes(card.areaKind)
    }).length
    if (scopedCount === 0) continue

    const range = computeScopedFlatCardRange(
      session,
      topicIdx,
      objIdx,
      taskIdx,
      0,
      scopedCount,
      blockKey,
      visibleTaskAreas,
    )
    if (!range) continue
    if (start === undefined) start = range.start
    end = range.end
  }

  if (start === undefined) return undefined
  if (taskEnd === undefined) return { start }
  return { start, ...(end !== undefined ? { end } : {}) }
}
