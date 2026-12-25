import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DroppedCard } from "@/components/coursebuilder/create/types"

const card = { id: "essay", cardType: "text-editor", content: { prompt: "Is Hamlet mad?" } } as unknown as DroppedCard
const written = { html: "<p>I think Hamlet only pretends to be mad because he tells Horatio about his plan first</p>" }

function stubAi(connected: boolean, answer: () => Response) {
  const asked: Array<{ focus: { answer: string }; messages: unknown[] }> = []
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    if (!init) return Response.json({ connected })
    asked.push(JSON.parse(String(init.body)))
    return answer()
  }))
  return asked
}

async function show(response = {}, studentId = "sam") {
  // A fresh module per test, because the connection is only checked once per page load.
  vi.resetModules()
  const { CardGuide } = await import("@/components/student/card-guide")
  const view = render(<CardGuide card={card} response={response} status="draft" studentId={studentId} getContext={() => null} />)
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  return view
}

describe("CardGuide", () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("takes up no space when no AI is connected", async () => {
    stubAi(false, () => Response.json({}))
    const { container } = await show(written)
    expect(container.innerHTML).toBe("")
  })

  it("responds by itself after a pause in the writing, then takes an answer", async () => {
    const asked = stubAi(true, () => Response.json({ message: "Why does telling Horatio matter?" }))
    await show(written)
    expect(asked).toHaveLength(0)
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000) })
    expect(asked[0].focus.answer).toContain("tells Horatio")
    expect(screen.getByText("Why does telling Horatio matter?")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Answer the guide"), { target: { value: "He planned it" } })
    await act(async () => { fireEvent.click(screen.getByLabelText("Send")) })
    expect(asked[1].messages).toEqual([
      { role: "assistant", content: "Why does telling Horatio matter?" },
      { role: "user", content: "He planned it" },
    ])
  })

  it("stays quiet when an unasked reply fails, and does not keep trying", async () => {
    const asked = stubAi(true, () => new Response("{}", { status: 503 }))
    await show(written)
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
    expect(asked).toHaveLength(1)
    expect(screen.queryByText(/can't answer/)).toBeNull()

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /What do you notice/ })) })
    expect(screen.getByText(/can't answer right now/)).toBeTruthy()
  })
})
