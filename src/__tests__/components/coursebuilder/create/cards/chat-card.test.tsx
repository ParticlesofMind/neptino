import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ChatCard } from "@/components/coursebuilder/create/cards/card-types/ChatCard"
import { useCourseStore } from "@/components/coursebuilder/create/store/courseStore"
import { makeCard, makeLesson } from "@/__tests__/lib/lesson-chat/fixtures"
import type { CardId, DroppedCard, DroppedCardId, TaskId } from "@/components/coursebuilder/create/types"

function makeChatCard(height: number): DroppedCard {
  return {
    id: `chat-${height}` as DroppedCardId,
    cardId: "chat-source" as CardId,
    cardType: "chat",
    taskId: "task-1" as TaskId,
    areaKind: "practice",
    position: { x: 0, y: 0 },
    dimensions: { width: 420, height },
    content: {
      title: "Tutor chat",
      aiPersona: "AI Tutor",
      openingMessage: "Let's work through this together.",
      conversationStarters: ["Where should we begin?"],
    },
    order: 0,
  }
}

describe("ChatCard", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    useCourseStore.setState({ sessions: [] })
  })

  it("sizes from its field instead of writing an absolute inline height", () => {
    const { container } = render(<ChatCard card={makeChatCard(320)} fillAvailable />)
    const root = container.firstElementChild as HTMLElement

    expect(root.style.height).toBe("")
    expect(root.classList.contains("h-full")).toBe(true)
    expect(root.classList.contains("min-h-[inherit]")).toBe(true)
  })

  it("sends its mode and the lesson it sits in with each message", async () => {
    const fetchMock = vi.fn((...args: [string, RequestInit]) =>
      Promise.resolve(Response.json({ message: "What do you notice?", args: args.length })))
    vi.stubGlobal("fetch", fetchMock)
    const card = makeChatCard(320)
    card.content.chatMode = "socratic"
    useCourseStore.setState({ sessions: [makeLesson(1, "Balcony scene", [[card]])] })

    render(<ChatCard card={card} />)
    fireEvent.click(screen.getByText("Where should we begin?"))

    await screen.findByText("What do you notice?")
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe("/api/lesson-chat")
    expect(JSON.parse(String(init.body))).toMatchObject({
      settings: { mode: "socratic", persona: "AI Tutor" },
      context: { lessonTitle: "Balcony scene", current: { objective: "Analyse light imagery" } },
    })
  })

  it("keeps the student's question and points to the lesson when no AI answers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "down" }, { status: 503 })))
    const card = makeChatCard(320)
    const text = makeCard("text-1", "text", { title: "Act 2", text: "But soft" })
    useCourseStore.setState({ sessions: [makeLesson(1, "Balcony scene", [[text, card]])] })

    render(<ChatCard card={card} />)
    const input = screen.getByPlaceholderText("Type your message…")
    fireEvent.change(input, { target: { value: "What does light mean?" } })
    fireEvent.click(screen.getByLabelText("Send message"))

    const notice = await screen.findByRole("status")
    expect(notice.textContent).toContain("your lesson still works")
    expect(notice.textContent).toContain('"Act 2"')
    expect(input).toHaveValue("What does light mean?")
  })

  it("says the chat is back tomorrow when the daily limit is reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "limit" }, { status: 429 })))
    render(<ChatCard card={makeChatCard(320)} />)
    fireEvent.click(screen.getByText("Where should we begin?"))
    expect((await screen.findByRole("status")).textContent).toContain("back tomorrow")
  })
})
