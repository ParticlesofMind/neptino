import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const upsert = vi.hoisted(() => vi.fn(async () => ({ error: null as unknown })))
vi.mock("@/components/coursebuilder/course-mutations", () => ({ upsertLessonSession: upsert }))

import { useCanvasPersistence } from "@/components/coursebuilder/create/hooks/useCanvasPersistence"
import { useCourseStore } from "@/components/coursebuilder/create/store/courseStore"
import type { CourseSession } from "@/components/coursebuilder/create/types"

const lesson = (order: number, title = `Lesson ${order}`) =>
  ({ id: `s${order}`, courseId: "c1", order, title, canvases: [], topics: [] }) as unknown as CourseSession

function rename(order: number, title: string) {
  act(() => useCourseStore.setState((state) => ({
    sessions: state.sessions.map((entry) => entry.order === order ? { ...entry, title } : entry),
  })))
}

beforeEach(() => {
  vi.useFakeTimers()
  upsert.mockClear()
  useCourseStore.setState({ sessions: [lesson(1), lesson(2)] })
})
afterEach(() => vi.useRealTimers())

describe("useCanvasPersistence", () => {
  it("writes only the lesson that changed", async () => {
    renderHook(() => useCanvasPersistence())
    await act(() => vi.advanceTimersByTimeAsync(1300))
    upsert.mockClear()
    rename(2, "Changed")
    await act(() => vi.advanceTimersByTimeAsync(1300))
    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert).toHaveBeenCalledWith("c1", 2, "Changed", expect.anything())
  })

  it("saves the last edit when the canvas closes before the delay is up", async () => {
    const { unmount } = renderHook(() => useCanvasPersistence())
    await act(() => vi.advanceTimersByTimeAsync(1300))
    upsert.mockClear()
    rename(1, "Last edit")
    unmount()
    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert).toHaveBeenCalledWith("c1", 1, "Last edit", expect.anything())
  })

  it("tries a failed lesson again with the next change", async () => {
    renderHook(() => useCanvasPersistence())
    await act(() => vi.advanceTimersByTimeAsync(1300))
    upsert.mockClear()
    upsert.mockResolvedValueOnce({ error: new Error("offline") })
    rename(1, "Offline edit")
    await act(() => vi.advanceTimersByTimeAsync(1300))
    rename(2, "Back online")
    await act(() => vi.advanceTimersByTimeAsync(1300))
    expect(upsert).toHaveBeenLastCalledWith("c1", 2, "Back online", expect.anything())
    expect(upsert).toHaveBeenCalledWith("c1", 1, "Offline edit", expect.anything())
    expect(upsert).toHaveBeenCalledTimes(3)
  })
})
