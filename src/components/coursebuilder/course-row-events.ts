type CourseRowPatchListener = (courseId: string, patch: Record<string, unknown>) => void

const listeners = new Set<CourseRowPatchListener>()

/** Subscribe to every write made to a course row. Returns an unsubscribe function. */
export function onCourseRowPatch(listener: CourseRowPatchListener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function emitCourseRowPatch(courseId: string, patch: Record<string, unknown>) {
  for (const listener of listeners) listener(courseId, patch)
}
