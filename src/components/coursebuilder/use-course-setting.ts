import { useCallback, useRef, useState } from "react"
import { updateCourseById } from "./course-mutations"
import { useCourseRowLoader } from "./use-course-row-loader"
import { useDebouncedChangeSave } from "./use-debounced-change-save"

type Column = Record<string, unknown>

/**
 * One form's share of a JSON column on the course: loads it, then saves edits on their own.
 *
 * Only edits are saved, so opening a section never writes. `write` returns just
 * the keys this form owns; the column's other keys are kept. An edit made before
 * the column has loaded waits for it, because saving would erase those other keys.
 */
export function useCourseSetting<T>({
  courseId,
  column,
  read,
  write,
}: {
  courseId: string | null
  column: string
  read: (saved: Column) => T
  /** Must be stable: defined outside the component or memoised. */
  write: (value: T) => Column
}) {
  const [loaded, setLoaded] = useState<T | null>(null)
  const [edited, setEdited] = useState<{ value: T } | null>(null)
  const columnRef = useRef<Column | null>(null)

  useCourseRowLoader<Record<string, Column | null>>({
    courseId,
    select: column,
    onLoaded: (row) => {
      const saved = row[column] ?? {}
      columnRef.current = saved
      setLoaded(read(saved))
    },
  })

  const save = useCallback(async () => {
    if (!courseId || !edited || !loaded || !columnRef.current) return
    const next = { ...columnRef.current, ...write(edited.value) }
    const { error } = await updateCourseById(courseId, { [column]: next, updated_at: new Date().toISOString() })
    if (!error) columnRef.current = next
  }, [column, courseId, edited, loaded, write])

  useDebouncedChangeSave(save, 800, Boolean(courseId))

  return {
    /** Null until the saved value has loaded. */
    value: edited ? edited.value : loaded,
    change: useCallback((value: T) => setEdited({ value }), []),
  }
}
