import { describe, expect, it } from "vitest"
import { buildAtlasMessages, buildAtlasSystemPrompt, describeSummons, plainReply } from "@/lib/lesson-chat/atlas"
import { buildCardFocus, isClosedToAtlas } from "@/lib/lesson-chat/card-focus"

const quiz = {
  cardType: "interactive" as const,
  content: {
    title: "Act 1", interactionType: "multiple-choice", prompt: "Who speaks first?",
    options: [{ text: "Bernardo", correct: true, feedback: "Yes, Bernardo." }, { text: "Hamlet", correct: false, feedback: "" }],
  },
}
const essay = { cardType: "text-editor" as const, content: { prompt: "Is Hamlet mad?" } }
const summons = (card: ReturnType<typeof buildCardFocus> | null, selection: { text: string; sentence?: string; isMine?: boolean } | null) =>
  ({ lesson: null, card, selection: selection && { sentence: "", isMine: false, ...selection }, messages: [] })

describe("what Atlas sees of a card", () => {
  it("is closed to a task only when the teacher says so", () => {
    expect(isClosedToAtlas(essay)).toBe(false)
    expect(isClosedToAtlas({ ...essay, content: { ...essay.content, aiGuide: false } })).toBe(true)
    const focus = buildCardFocus({ ...essay, content: { ...essay.content, aiGuide: false } }, { html: "<p>Yes, because</p>" }, false, null)
    expect(focus).toMatchObject({ isClosed: true, answer: "", answerWithheld: true })
    expect(buildAtlasSystemPrompt(summons(focus, null))).toContain("done without help")
    const handedIn = buildCardFocus({ ...essay, content: { ...essay.content, aiGuide: false } }, { html: "<p>Yes, because</p>" }, true, null)
    expect(handedIn).toMatchObject({ isClosed: false, answer: "Yes, because" })
  })

  it("does not tell the AI what was chosen, or which choice is right", () => {
    const focus = buildCardFocus(quiz, { choice: "Hamlet" }, false, { correct: 0, total: 1 })
    expect(focus).toMatchObject({ isTask: true, answer: "", answerWithheld: true, result: "" })
    const prompt = buildAtlasSystemPrompt(summons(focus, null))
    expect(prompt).toContain("Who speaks first?")
    expect(prompt).not.toContain("Yes, Bernardo.")
    expect(prompt).toContain("GUIDANCE RULES")
    expect(describeSummons(summons(focus, null), false)).toContain("You can't see which one")
  })

  it("tells the AI how the work was marked once it is handed in", () => {
    const focus = buildCardFocus(quiz, { choice: "Hamlet" }, true, { correct: 0, total: 1 })
    expect(buildAtlasSystemPrompt(summons(focus, null))).toContain("Result: 0 of 1 correct")
    expect(describeSummons(summons(focus, null), false)).toContain("Hamlet")
  })

  it("hears how far a student is with the beat, but not which syllables they marked", () => {
    const card = { cardType: "verse" as const, content: { lines: [{ text: "But soft", beat: "but SOFT" }, { text: "What light", beat: "what LIGHT" }] } }
    const focus = buildCardFocus(card, { found: [0], beats: { 0: "01", 1: "10" } }, false, null)
    expect(focus.answer).toBe('The beat of "But soft" is right.\nI am still working out the beat of "What light".')
    expect(JSON.stringify(focus)).not.toMatch(/SOFT|LIGHT/)
  })
})

describe("how Atlas is summoned", () => {
  it("puts the pointed words, their sentence and a question into the student's first turn", () => {
    const request = summons(null, { text: "bodkin", sentence: "When he himself might his quietus make with a bare bodkin?" })
    const [system, first] = buildAtlasMessages(request)
    expect(system?.role).toBe("system")
    expect(first?.role).toBe("user")
    expect(first?.content).toContain('pointing at "bodkin"')
    expect(first?.content).toContain("bare bodkin")
    expect(first?.content).toContain("What does it mean here?")
  })

  it("joins a spoken question to the summons instead of asking its own", () => {
    const request = { ...summons(null, { text: "bodkin" }), messages: [{ role: "user" as const, content: "Is it a weapon?" }] }
    const messages = buildAtlasMessages(request)
    expect(messages).toHaveLength(2)
    expect(messages[1]?.content).toContain("Is it a weapon?")
    expect(messages[1]?.content).not.toContain("What does it mean here?")
  })

  it("never writes the student's own text for them", () => {
    const request = summons(buildCardFocus(essay, { html: "<p>Hamlet delays.</p>" }, false, null), { text: "Hamlet delays.", isMine: true })
    expect(describeSummons(request, false)).toContain("in my own writing")
    expect(describeSummons(request, false)).toContain("What do you notice in it?")
    expect(buildAtlasSystemPrompt(request)).toContain("Never rewrite it")
  })

  it("has no feelings and gives no praise", () => {
    const prompt = buildAtlasSystemPrompt(summons(null, null))
    expect(prompt).toContain("Never praise")
    expect(prompt).toContain("never pretend otherwise")
    expect(prompt).not.toMatch(/avatar/i)
  })

  it("adds library entries as a source", () => {
    const prompt = buildAtlasSystemPrompt(summons(null, { text: "Globe" }), [{ id: "globe", title: "Globe Theatre", era: "1599", summary: "An open-air playhouse.", links: [] }])
    expect(prompt).toContain("FROM THE ATLAS LIBRARY")
    expect(prompt).toContain("Globe Theatre (1599): An open-air playhouse.")
  })

  it("strips the markdown models slip into", () => {
    expect(plainReply("**Bodkin** means a dagger.\n- It is short.")).toBe("Bodkin means a dagger.\nIt is short.")
    expect(plainReply("The takings are yard + 2 * gallery + 3 * cushion.")).toBe("The takings are yard + 2 * gallery + 3 * cushion.")
  })
})
