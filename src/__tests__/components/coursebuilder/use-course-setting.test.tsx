import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { updateCourseById } from "@/components/coursebuilder/course-mutations"
import { useCourseSetting } from "@/components/coursebuilder/use-course-setting"

const single = vi.hoisted(() => vi.fn())
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ single }) }) }) }),
}))
vi.mock("@/components/coursebuilder/course-mutations", () => ({ updateCourseById: vi.fn(async () => ({ error: null })) }))

const read = (saved: Record<string, unknown>) => ({ pedagogy: saved.pedagogy })
const write = (value: { pedagogy: unknown }) => value

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return renderHook(() => useCourseSetting({ courseId: "c1", column: "course_layout", read, write }), { wrapper })
}

const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

describe("useCourseSetting", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.mocked(updateCourseById).mockClear(); single.mockReset() })
  afterEach(() => { vi.useRealTimers() })

  it("holds an edit until the column has loaded, then saves it beside the other keys", async () => {
    let finish: (row: unknown) => void = () => {}
    single.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    const { result } = mount()
    act(() => result.current.change({ pedagogy: "new" }))
    await wait(3000)
    expect(updateCourseById).not.toHaveBeenCalled()

    finish({ data: { course_layout: { pedagogy: "old", other: 1 } }, error: null })
    await wait(3000)
    expect(updateCourseById).toHaveBeenCalledTimes(1)
    expect(updateCourseById).toHaveBeenCalledWith("c1", expect.objectContaining({ course_layout: { pedagogy: "new", other: 1 } }))
  })

  it("never saves when the column could not be loaded, also when the section closes", async () => {
    single.mockResolvedValue({ data: null, error: { message: "offline" } })
    const { result, unmount } = mount()
    await wait(100)
    act(() => result.current.change({ pedagogy: "new" }))
    unmount()
    await wait(3000)
    expect(updateCourseById).not.toHaveBeenCalled()
  })

  it("does not write when a section is only opened", async () => {
    single.mockResolvedValue({ data: { course_layout: { other: 1 } }, error: null })
    mount()
    await wait(3000)
    expect(updateCourseById).not.toHaveBeenCalled()
  })
})
