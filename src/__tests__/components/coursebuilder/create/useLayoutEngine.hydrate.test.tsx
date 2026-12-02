import { act, render, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { useLayoutEngine } from "@/components/coursebuilder/create/hooks/useLayoutEngine"
import { useCourseStore } from "@/components/coursebuilder/create/store/courseStore"
import type { CanvasId, CourseId, CourseSession, SessionId } from "@/components/coursebuilder/create/types"
import { DEFAULT_PAGE_DIMENSIONS } from "@/components/coursebuilder/create/types"

const sessionId = "session-hydrate" as SessionId

function buildSession(): CourseSession {
  return {
    id: sessionId,
    courseId: "course-hydrate" as CourseId,
    order: 1,
    title: "Hydrate",
    templateType: "lesson",
    topics: [],
    canvases: [{
      id: `${sessionId}-canvas-1` as CanvasId,
      sessionId,
      pageNumber: 1,
      blockKeys: ["content"],
      contentCardRange: { start: 99, end: 99 },
    }],
  }
}

function Harness() {
  const session = useCourseStore((state) => state.sessions[0])
  useLayoutEngine({ session: session!, dims: DEFAULT_PAGE_DIMENSIONS })
  return null
}

describe("useLayoutEngine after hydrate", () => {
  beforeEach(() => {
    useCourseStore.setState({
      sessions: [buildSession()],
      activeSessionId: sessionId,
      sessionHydrationId: 0,
    })
  })

  it("reapplies page assignments when sessions are hydrated again", async () => {
    render(<Harness />)

    await waitFor(() => {
      expect(useCourseStore.getState().sessions[0]?.canvases[0]?.contentCardRange?.start).not.toBe(99)
    })

    await act(async () => {
      useCourseStore.getState().hydrateSessions([buildSession()])
    })

    await waitFor(() => {
      expect(useCourseStore.getState().sessionHydrationId).toBeGreaterThan(0)
      expect(useCourseStore.getState().sessions[0]?.canvases[0]?.contentCardRange?.start).not.toBe(99)
    })
  })
})
