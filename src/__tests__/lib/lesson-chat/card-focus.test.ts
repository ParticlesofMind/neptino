import { describe, expect, it } from "vitest"
import { buildCardFocus, describeWork, hasGuide, isWorthNoticing } from "@/lib/lesson-chat/card-focus"
import { buildCardGuideSystemPrompt } from "@/lib/lesson-chat/system-prompt"

const quiz = {
  cardType: "interactive" as const,
  content: {
    title: "Act 1", interactionType: "multiple-choice", prompt: "Who speaks first?",
    options: [{ text: "Bernardo", correct: true, feedback: "Yes, Bernardo." }, { text: "Hamlet", correct: false, feedback: "" }],
  },
}
const essay = { cardType: "text-editor" as const, content: { prompt: "Is Hamlet mad?" } }
const words = (count: number) => ({ html: `<p>${Array.from({ length: count }, (_, i) => `word${i}`).join(" ")}</p>` })

describe("the guide inside a task card", () => {
  it("is on for tasks unless the teacher turned it off, and never on a chat", () => {
    expect(hasGuide(essay)).toBe(true)
    expect(hasGuide({ ...essay, content: { ...essay.content, aiGuide: false } })).toBe(false)
    expect(hasGuide({ cardType: "chat", content: {} })).toBe(false)
    expect(hasGuide({ cardType: "text", content: {} })).toBe(false)
  })

  it("does not tell the AI what was chosen, or which choice is right", () => {
    const focus = buildCardFocus(quiz, { choice: "Hamlet" }, false, { correct: 0, total: 1 })
    expect(focus).toMatchObject({ answer: "", answerWithheld: true, result: "" })
    expect(describeWork(focus)).not.toContain("Hamlet")
    const prompt = buildCardGuideSystemPrompt(focus, null)
    expect(prompt).toContain("Who speaks first?")
    expect(prompt).not.toContain("Yes, Bernardo.")
    expect(prompt).toContain("GUIDANCE RULES")
  })

  it("tells the AI how the work was marked once it is handed in", () => {
    const focus = buildCardFocus(quiz, { choice: "Hamlet" }, true, { correct: 0, total: 1 })
    expect(buildCardGuideSystemPrompt(focus, null)).toContain("Result: 0 of 1 correct")
    expect(describeWork(focus)).toContain("Hamlet")
  })

  it("waits for a real addition to written work before speaking", () => {
    expect(isWorthNoticing(essay, words(5), "")).toBe(false)
    expect(isWorthNoticing(essay, words(12), "")).toBe(true)
    expect(isWorthNoticing(essay, words(15), Array(12).fill("w").join(" "))).toBe(false)
  })

  it("speaks about a new choice, but not the same one twice", () => {
    expect(isWorthNoticing(quiz, { choice: "Hamlet" }, "")).toBe(true)
    expect(isWorthNoticing(quiz, { choice: "Hamlet" }, "Hamlet")).toBe(false)
  })

  it("hears how far a student is with the beat, but not which syllables they marked", () => {
    const card = { cardType: "verse" as const, content: { lines: [{ text: "But soft", beat: "but SOFT" }, { text: "What light", beat: "what LIGHT" }] } }
    const focus = buildCardFocus(card, { found: [0], beats: { 0: "01", 1: "10" } }, false, null)
    expect(focus.answer).toBe('The beat of "But soft" is right.\nI am still working out the beat of "What light".')
    expect(focus.task).toContain("never say it")
    expect(JSON.stringify(focus)).not.toMatch(/SOFT|LIGHT/)
  })
})
