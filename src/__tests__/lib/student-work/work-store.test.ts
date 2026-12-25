import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { WorkRow } from "@/lib/student-work/api"
import { createWorkStore } from "@/lib/student-work/work-store"

const saveWork = vi.hoisted(() => vi.fn())
vi.mock("@/lib/student-work/api", () => ({ saveWork }))

const row = (change: Partial<WorkRow> = {}): WorkRow => ({
  id: "w1", student_id: "s", card_id: "c", response: { text: "saved" }, status: "draft", revision: 1,
  handed_in_at: null, feedback: null, feedback_at: null, updated_at: "", ...change,
})
const open = (rows: WorkRow[] = []) => createWorkStore({ courseId: "k", studentId: "s", rows })
const KEY = "neptino:work:s:k:c"

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  saveWork.mockReset().mockImplementation(async ({ response, revision, handIn }) =>
    row({ response, revision: revision + 1, status: handIn ? "handed_in" : "draft" }))
})
afterEach(() => vi.useRealTimers())

describe("saving student work", () => {
  it("saves once after typing stops, and clears the copy on the device", async () => {
    const store = open()
    store.getState().change("c", { text: "a" })
    store.getState().change("c", { text: "ab" })
    expect(localStorage.getItem(KEY)).toContain("ab")
    await vi.advanceTimersByTimeAsync(1_000)
    expect(saveWork).toHaveBeenCalledTimes(1)
    expect(store.getState().cards.c).toMatchObject({ dirty: false, revision: 1 })
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it("keeps the answer when offline and sends it later, also after reopening the page", async () => {
    saveWork.mockRejectedValueOnce(new TypeError("Failed to fetch"))
    const store = open()
    store.getState().change("c", { text: "offline" })
    await vi.advanceTimersByTimeAsync(1_000)
    expect(store.getState().cards.c).toMatchObject({ dirty: true, problem: expect.stringContaining("Not saved yet") })

    const reopened = open()
    await vi.advanceTimersByTimeAsync(0)
    expect(reopened.getState().cards.c).toMatchObject({ response: { text: "offline" }, dirty: false })
  })

  it("stops and asks when another device changed the same answer", async () => {
    saveWork.mockRejectedValueOnce({ code: "PT409" })
    const store = open([row()])
    store.getState().change("c", { text: "mine" })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(saveWork).toHaveBeenCalledTimes(1)
    expect(store.getState().cards.c.conflict).toBe(true)

    store.getState().settle("c", row({ response: { text: "theirs" }, revision: 4 }), true)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(saveWork).toHaveBeenLastCalledWith(expect.objectContaining({ response: { text: "mine" }, revision: 4 }))
  })

  it("locks after handing in, and does not overwrite unsaved typing with a refetch", async () => {
    const store = open([row()])
    store.getState().change("c", { text: "typing" })
    store.getState().adopt([row({ response: { text: "older" }, revision: 2 })])
    expect(store.getState().cards.c.response.text).toBe("typing")
    await store.getState().handIn("c")
    store.getState().change("c", { text: "too late" })
    expect(store.getState().cards.c).toMatchObject({ status: "handed_in", response: { text: "typing" } })
  })
})
