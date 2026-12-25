import { describe, expect, it } from "vitest"
import { buildLessonContext } from "@/lib/lesson-chat/lesson-context"
import { buildLessonChatSystemPrompt, type ChatMode, type LessonChatSettings } from "@/lib/lesson-chat/system-prompt"
import { makeCard, makeLesson } from "./fixtures"

const settings: LessonChatSettings = {
  persona: "Juliet", mode: "qa", difficulty: "beginner", topic: "", learningObjectives: "",
}

function contextWith(...cards: ReturnType<typeof makeCard>[]) {
  return buildLessonContext([makeLesson(1, "Balcony scene", [[...cards, makeCard("chat", "chat", {})]])], "chat")
}

describe("buildLessonChatSystemPrompt", () => {
  it("keeps the guidance rules in every mode, and gives each mode its own instructions", () => {
    const modes: ChatMode[] = ["socratic", "roleplay", "qa", "tutor"]
    const prompts = modes.map((mode) => buildLessonChatSystemPrompt({ ...settings, mode }, null))
    for (const prompt of prompts) expect(prompt).toContain("Never complete a lesson task")
    expect(new Set(prompts).size).toBe(modes.length)
    expect(prompts[0]).toContain("Mode: Socratic")
    expect(prompts[1]).toContain("Speak as Juliet")
  })

  it("describes the lesson and marks student work", () => {
    const prompt = buildLessonChatSystemPrompt(settings, contextWith(
      makeCard("t", "text", { title: "Extract", text: "But soft, what light" }),
      makeCard("q", "interactive", { title: "Quiz", prompt: "What does light mean?" }),
    ))
    expect(prompt).toContain("Lesson 1 of 1: Balcony scene")
    expect(prompt).toContain("Task: Annotate part 1")
    expect(prompt).toContain("But soft, what light")
    expect(prompt).toMatch(/\[interactive\] Quiz .*STUDENT WORK/)
  })

  it("keeps long lessons inside the model's window and says what was left out", () => {
    const cards = Array.from({ length: 12 }, (_, i) =>
      makeCard(`t${i}`, "text", { title: `Text ${i}`, text: "word ".repeat(2_000) }))
    const prompt = buildLessonChatSystemPrompt(settings, contextWith(...cards))
    expect(prompt.length).toBeLessThan(12_000)
    expect(prompt).toMatch(/more lesson items are not shown/)
    expect(prompt).toContain("GUIDANCE RULES")
  })
})
