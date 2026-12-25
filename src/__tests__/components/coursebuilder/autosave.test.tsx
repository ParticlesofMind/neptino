import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { changedColumns, toEssentialsRow } from "@/components/coursebuilder/sections/essentials-fields"
import { makeCourseRowQueryKey, patchCachedCourseRows, useCourseRowLoader } from "@/components/coursebuilder/use-course-row-loader"
import { useDebouncedChangeSave } from "@/components/coursebuilder/use-debounced-change-save"

describe("useDebouncedChangeSave", () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  const mount = () => {
    const first = vi.fn()
    const edited = vi.fn()
    const hook = renderHook(({ save }) => useDebouncedChangeSave(save, 800), { initialProps: { save: first } })
    return { first, edited, ...hook }
  }

  it("saves once after the edits stop", () => {
    const { first, edited, rerender } = mount()
    rerender({ save: edited })
    vi.advanceTimersByTime(5000)
    expect(first).not.toHaveBeenCalled()
    expect(edited).toHaveBeenCalledTimes(1)
  })

  it("saves a waiting edit when the section closes", () => {
    const { edited, rerender, unmount } = mount()
    rerender({ save: edited })
    unmount()
    expect(edited).toHaveBeenCalledTimes(1)
  })

  it("saves a waiting edit once when the page is hidden", () => {
    const { edited, rerender } = mount()
    rerender({ save: edited })
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden")
    document.dispatchEvent(new Event("visibilitychange"))
    expect(edited).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(edited).toHaveBeenCalledTimes(1)
    hidden.mockRestore()
  })

  it("does not save again on close when nothing is waiting", () => {
    const { edited, rerender, unmount } = mount()
    rerender({ save: edited })
    vi.advanceTimersByTime(800)
    unmount()
    expect(edited).toHaveBeenCalledTimes(1)
  })
})

describe("useCourseRowLoader", () => {
  it("opens with the saved value and does not replay it over later edits", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    const select = "communication_settings"
    client.setQueryData(makeCourseRowQueryKey("c1", select), { data: { communication_settings: "old" }, error: null })
    patchCachedCourseRows(client, "c1", { communication_settings: "new", course_name: "not selected here" })

    const onLoaded = vi.fn()
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    renderHook(() => useCourseRowLoader({ courseId: "c1", select, onLoaded }), { wrapper })
    await act(async () => patchCachedCourseRows(client, "c1", { communication_settings: "typed" }))

    expect(onLoaded).toHaveBeenCalledTimes(1)
    expect(onLoaded).toHaveBeenCalledWith({ communication_settings: "new" })
  })
})

describe("essentials row", () => {
  const data = {
    title: "Marine biology", subtitle: "", description: "Life in the sea, from plankton to whales.",
    language: "English", courseType: "Online", teacherId: "t1", teacherName: "Sam",
    institutionId: null, institution: "Independent", imageName: null,
  }

  it("has nothing to save when nothing changed", () => {
    expect(changedColumns(toEssentialsRow(data), toEssentialsRow({ ...data }))).toEqual({})
  })

  it("saves valid edits and holds back a field that is too short", () => {
    const next = toEssentialsRow({ ...data, title: "M", subtitle: "Year one" })
    expect(changedColumns(toEssentialsRow(data), next)).toEqual({ course_subtitle: "Year one" })
  })
})
