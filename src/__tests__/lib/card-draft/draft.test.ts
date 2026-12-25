import { describe, expect, it } from "vitest"
import { draftProblem, readDraft } from "@/lib/card-draft/draft"
import { readScene } from "@/lib/student-work/scene"
import { isQuotedFrom, readSpeeches } from "@/lib/card-draft/passage"

const passage = `BEATRICE
Will you not eat your word?
BENEDICK
With no sauce that can be devised to it.
I protest I love thee.
BEATRICE
Why then, God forgive me!`

const option = (label: string, evidence: string) => ({ label, evidence, answer: "The words allow it.", distance: 30, hold: 9, pace: "slow" })
const reply = (options: object[]) => `Here it is:\n\`\`\`json\n${JSON.stringify({ title: "Eat your word", decisions: [{ after: 2, question: "How does he say it?", options }] })}\n\`\`\``

describe("reading a pasted passage", () => {
  it("finds who says what, however the names are written", () => {
    expect(readSpeeches(passage).map(({ name }) => name)).toEqual(["Beatrice", "Benedick", "Beatrice"])
    expect(readSpeeches(passage)[1]!.text).toBe("With no sauce that can be devised to it.\nI protest I love thee.")
    expect(readSpeeches("Lady Macbeth: Was the hope drunk?\nMacbeth: Prithee, peace.")).toEqual([
      { name: "Lady Macbeth", text: "Was the hope drunk?" }, { name: "Macbeth", text: "Prithee, peace." },
    ])
  })

  it("does not make anyone speak the marks for a cut", () => {
    expect(readSpeeches("ANN: One.\n...\nBEN: Two.\n[...]\nANN: Three.").map(({ text }) => text)).toEqual(["One.", "Two.", "Three."])
  })

  it("accepts a quotation across a line break, but not changed words", () => {
    expect(isQuotedFrom(passage, "devised to it. I protest")).toBe(true)
    expect(isQuotedFrom(passage, "I promise I love thee")).toBe(false)
  })

  it("tells the teacher when a scene has the wrong number of people", () => {
    expect(draftProblem("scene", passage)).toBe("")
    expect(draftProblem("scene", `${passage}\nURSULA: Madam, you must come to your uncle.`)).toContain("Ursula")
  })
})

describe("turning a reply into a scene", () => {
  it("keeps the passage word for word and puts the decision in its place", () => {
    const draft = readDraft("scene", passage, reply([option("Laughing", "no sauce that can be devised"), option("Quietly", "I protest I love thee")]))!
    const script = draft.content.script as Array<{ text?: string; options?: Array<{ hold: number }> }>
    expect(script.map((step) => step.text ?? "decision")).toEqual([...readSpeeches(passage).slice(0, 2).map(({ text }) => text), "decision", "Why then, God forgive me!"])
    expect(script[2]!.options![0]!.hold).toBe(4)
  })

  it("leaves out an option whose quotation is invented", () => {
    const real = [option("A", "I protest I love thee"), option("B", "no sauce that can be")]
    const draft = readDraft("scene", passage, reply([...real, option("C", "I have loved thee long")]))!
    expect(draft.leftOut).toBe(1)
    expect(JSON.stringify(draft.content)).not.toContain("loved thee long")
  })

  it("makes a scene the student's page can play, with the figures the AI chose", () => {
    const draft = readDraft("scene", passage, JSON.stringify({
      looks: { BENEDICK: "man", Beatrice: "dragon" }, stage: "forest",
      decisions: [{ after: 2, question: "How?", options: [option("A", "I protest I love thee"), option("B", "no sauce that can be")] }],
    }))!
    const scene = readScene(draft.content)
    expect(scene.cast!.map(({ name }) => name)).toEqual(["Beatrice", "Benedick"])
    expect(scene.cast![1].look).toBe("man")
    expect(JSON.stringify(draft.content)).not.toContain("dragon")
    expect(scene.arms).toBe("down")
    expect([scene.stage, scene.hasGuests]).toEqual(["forest", false])
    expect(scene.steps.map(({ kind }) => kind)).toEqual(["line", "line", "ask", "line"])
  })

  it("moves a stop that quotes the next speech to after that speech", () => {
    const draft = readDraft("scene", passage, reply([option("A", "Why then, God forgive me"), option("B", "I protest I love thee")]))!
    expect((draft.content.script as Array<{ text?: string }>).map((step) => step.text ? "line" : "decision")).toEqual(["line", "line", "line", "decision"])
  })

  it("gives nothing when no decision survives", () => {
    expect(readDraft("scene", passage, reply([option("A", "made up words here")]))).toBeNull()
    expect(readDraft("scene", passage, "Sorry, I can't.")).toBeNull()
  })
})
