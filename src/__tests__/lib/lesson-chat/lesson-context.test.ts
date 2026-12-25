import { describe, expect, it } from "vitest"
import { describeCard } from "@/lib/lesson-chat/card-material"
import { buildLessonContext } from "@/lib/lesson-chat/lesson-context"
import { makeCard, makeLesson } from "./fixtures"

describe("buildLessonContext", () => {
  const chat = makeCard("chat-1", "chat", { title: "Chat" })
  const quiz = makeCard("quiz-1", "interactive", { title: "Check", prompt: "Who delays the wedding?" })

  it("locates the chat and describes the lesson around it", () => {
    const text = makeCard("t", "text", { title: "Act 2", text: "<p>But soft</p>" })
    const context = buildLessonContext(
      [
        makeLesson(1, "The Prologue", [[]]),
        makeLesson(2, "Balcony scene", [[text], [quiz, chat]]),
        makeLesson(3, "Session 3", [[]]),
      ],
      "chat-1",
    )

    expect(context).toMatchObject({
      courseTitle: "Shakespeare in Love",
      moduleName: "Tragedies",
      lessonNumber: 2,
      lessonCount: 3,
      lessonTitle: "Balcony scene",
      previousLessonTitle: "The Prologue",
      nextLessonTitle: "",
      current: { topic: "Imagery", objective: "Analyse light imagery", task: "Annotate part 2", stage: "Practice" },
    })
    expect(context?.materials.map((m) => [m.title, m.inCurrentTask])).toEqual([["Act 2", false], ["Check", true]])
  })

  it("finds a chat nested in layout slots, along with its neighbours", () => {
    const text = makeCard("t", "text", { title: "Extract", text: "Light" })
    const inner = makeCard("inner", "layout-stack", { slots: { "0": [chat] } })
    const outer = makeCard("outer", "layout-split", { slots: { "0": [text], "1": [inner] } })
    const context = buildLessonContext([makeLesson(1, "Imagery", [[outer]])], "chat-1")

    expect(context?.current.stage).toBe("Practice")
    expect(context?.materials.map((m) => m.title)).toEqual(["Extract"])
  })

  it("returns null when the card is not placed in a lesson", () => {
    expect(buildLessonContext([makeLesson(1, "Imagery", [[]])], "chat-1")).toBeNull()
  })
})

describe("describeCard", () => {
  it("never exposes which quiz option is correct, or its feedback", () => {
    const options = [{ text: "Tybalt", correct: false }, { text: "Capulet", correct: true, feedback: "Well done" }]
    const { text, isStudentWork } = describeCard("interactive", {
      prompt: "Who?", options, sampleAnswer: "secret", keywords: "secret",
    })
    expect(isStudentWork).toBe(true)
    expect(text).toBe("Who?\nChoices: Capulet; Tybalt")
  })

  it("does not reveal ranking order or matching pairs", () => {
    const ranking = describeCard("interactive", {
      interactionType: "ranking", prompt: "Order", options: [{ text: "Zeta" }, { text: "Alpha" }],
    })
    expect(ranking.text).toContain("Alpha; Zeta")

    const matching = describeCard("games", { pairs: [{ term: "A", match: "z" }, { term: "B", match: "y" }] })
    expect(matching.text).toBe("Terms: A; B\nDefinitions to match (shuffled): y; z")
  })

  it("keeps speaker notes out of slides, markup out of text, and code intact", () => {
    expect(describeCard("slides", { slides: [{ title: "One", body: "Body", notes: "Answer is 4" }] }).text).toBe("One: Body")
    expect(describeCard("text", { text: "<h2>Title</h2><p>A &amp; B</p>" }).text).toBe("Title\nA & B")
    expect(describeCard("code-editor", { code: "if (a < b && c > d) run()" }).text).toContain("a < b && c > d")
  })
})
