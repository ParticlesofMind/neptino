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

describe("describeCard on the rebuilt course's card types", () => {
  it("blanks the answers out of a fill-in game and shuffles things to put in order", () => {
    const fill = describeCard("games", { gameType: "fill-blank", fillText: "So long as men can [breathe] or eyes can [see]." }).text
    expect(fill).toContain("men can ____ or eyes can ____")
    expect(fill).not.toContain("breathe")
    const order = describeCard("sorter", { mode: "order", items: ["Zebra first", "Apple second"] }).text
    expect(order).toBe("Items, in no particular order: Apple second; Zebra first")
    expect(describeCard("games", { gameType: "drag-order", items: ["b", "a"] }).text).toContain("a; b")
  })

  it("shows a hint the card prints, but never the sample answer", () => {
    const text = describeCard("interactive", { prompt: "Who?", interactionType: "short-answer", hint: "Look at line 2", sampleAnswer: "The poets" }).text
    expect(text).toContain("Hint on the card: Look at line 2")
    expect(text).not.toContain("The poets")
  })

  it("reads places, simulations, forms, diagrams, citations and chats", () => {
    expect(describeCard("map", { caption: "Tap each one.", points: [{ label: "The Globe", date: "1599", description: "Shakespeare owned a share." }] }).text)
      .toBe("Tap each one.\nThe Globe, 1599: Shakespeare owned a share.")
    expect(describeCard("village-3d", { prompt: "Walk in.", stops: [{ label: "Hide here", description: "Two people can stand either side." }] }).text)
      .toContain("Hide here: Two people can stand either side.")
    const sim = describeCard("rich-sim", {
      prompt: "Move the numbers.",
      variables: [{ label: "Standing in the yard", unit: "people", min: 0, max: 1000 }],
      results: [{ label: "Taken at the doors", formula: "yard + 2 * gallery" }],
      challenges: [{ text: "Take £8.", formula: "pounds >= 8" }],
    }).text
    expect(sim).toContain("Standing in the yard (0 to 1000 people)")
    expect(sim).toContain("Taken at the doors = yard + 2 * gallery")
    expect(sim).toContain("Challenges: Take £8.")
    expect(sim).not.toContain("pounds >= 8")
    expect(describeCard("form", { prompt: "Answer honestly.", fields: [{ label: "Which play next?", options: ["Hamlet", "Lear"] }] }).text)
      .toBe("Answer honestly.\nWhich play next? (choices: Hamlet; Lear)")
    const diagram = describeCard("diagram", {
      caption: "Tap any box.",
      nodes: [{ id: "a", label: "A summer's day" }, { id: "b", label: "Rough winds" }],
      edges: [{ from: "a", to: "b", label: "but" }],
    }).text
    expect(diagram).toContain("Arrows: A summer's day but Rough winds")
    expect(describeCard("citation", { creator: "Ben Jonson", citationTitle: "To the memory", year: "1623", excerpt: "He was not of an age, but for all time!", context: "His rival." }).text)
      .toBe("Ben Jonson, To the memory, 1623\nHe was not of an age, but for all time!\nHis rival.")
    expect(describeCard("chat", { aiPersona: "The book-keeper", topic: "How a play was staged." }).text)
      .toBe("A chat with a character: The book-keeper\nHow a play was staged.")
  })

  it("tells Atlas to hold the figures of a chart the student guesses first", () => {
    const chart = describeCard("chart", { predict: true, columns: ["Thing", "Pence"], rows: [["Yard", 1]], caption: "Guess first.", source: "Platter, 1599" }).text
    expect(chart).toMatch(/^The student guesses/)
    expect(chart).toContain("Yard | 1")
    expect(chart).toContain("Source: Platter, 1599")
  })
})
