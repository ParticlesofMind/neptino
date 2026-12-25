/**
 * useCanvasPersistence
 *
 * Watches the sessions array in courseStore and debounce-saves the full canvas
 * state for every session to the `lessons` Supabase table.
 *
 * Each session is written as:
 *   lesson_number  — session.order (1-based, stable identifier)
 *   title          — session.title
 *   payload        — serialised topics tree, canvas pages, fieldEnabled
 *
 * `measuredContentHeightPx` is intentionally stripped from canvas pages before
 * saving: it is an ephemeral DOM measurement that should be recomputed on mount,
 * not persisted.
 *
 * Mount this hook once in CreateEditorLayout.
 */

import { useCallback, useEffect, useRef } from "react"
import { useCourseStore } from "../store/courseStore"
import { upsertLessonSession } from "@/components/coursebuilder/course-mutations"
import type { CanvasPage, CourseSession } from "../types"

// ─── Serialisation helpers ─────────────────────────────────────────────────────

type SerialisedCanvasPage = Omit<CanvasPage, "measuredContentHeightPx">

function serialisePage(page: CanvasPage): SerialisedCanvasPage {
  // Destructure to drop the ephemeral measurement field.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { measuredContentHeightPx: _m, ...rest } = page as CanvasPage & { measuredContentHeightPx?: unknown }
  return rest
}

function buildPayload(session: CourseSession): Record<string, unknown> {
  return {
    topics:       session.topics,
    canvases:     (session.canvases ?? []).map(serialisePage),
    fieldEnabled: session.fieldEnabled ?? null,
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

const DEBOUNCE_MS = 1200

export function useCanvasPersistence({ enabled = true }: { enabled?: boolean } = {}): void {
  const sessions = useCourseStore((s) => s.sessions)
  /** Sessions waiting to be written. Null when everything is saved. */
  const pendingRef = useRef<CourseSession[] | null>(null)
  const savedRef = useRef(new Map<string, CourseSession>())

  const flush = useCallback(() => {
    const pending = pendingRef.current
    pendingRef.current = null
    if (!pending) return
    for (const session of pending) {
      if (savedRef.current.get(session.id) === session) continue
      savedRef.current.set(session.id, session)
      void upsertLessonSession(session.courseId, session.order, session.title, buildPayload(session))
        .then(({ error }) => {
          // Try again with the next change rather than treating a failed write as saved.
          if (error && savedRef.current.get(session.id) === session) savedRef.current.delete(session.id)
        })
    }
  }, [])

  useEffect(() => {
    if (!enabled || !sessions[0]?.courseId) return
    pendingRef.current = sessions
    const timer = setTimeout(flush, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [enabled, flush, sessions])

  // Leaving the canvas, or putting the phone away, must not drop the last edit.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flush() }
    document.addEventListener("visibilitychange", onHide)
    return () => {
      document.removeEventListener("visibilitychange", onHide)
      flush()
    }
  }, [flush])
}
