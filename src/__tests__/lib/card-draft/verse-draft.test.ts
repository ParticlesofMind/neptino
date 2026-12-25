import { describe, expect, it } from "vitest"
import { draftProblem, readDraft } from "@/lib/card-draft/draft"
import { readVerse } from "@/lib/student-work/verse"

const poem = `I left my hat upon the stand,
And walked into the rain,
A letter folded in my hand,
And never came again.`
const good = {
  title: "Leaving",
  rhymes: [{ lines: [1, 3], words: ["stand", "hand"] }, { lines: [2, 4], words: ["rain", "again"] }],
  parts: [{ from: 1, to: 2, label: "Going out" }, { from: 3, to: 4, label: "Staying away" }],
  foundTitle: "Every other line.",
  foundText: "Look at 'folded'. It’s the only thing we learn about the letter.",
  swap: {
    line: 3, prompt: "Change it.", original: "We never learn what it says.",
    rhyming: { text: "My pockets full of silver sand,", endsOn: "sand", note: "Now it is a game." },
    breaking: { text: "A letter folded in my coat,", endsOn: "coat", note: "The stand waits for an echo." },
  },
}
const draft = (changes: object = {}) => readDraft("verse", poem, JSON.stringify({ ...good, ...changes }))

describe("drafting a poem to take apart", () => {
  it("keeps the poem word for word, with its rhymes, parts and a line to change", () => {
    const result = draft()!
    const verse = readVerse(result.content)
    expect(verse.lines.map(({ text }) => text).join("\n")).toBe(poem)
    expect(verse.lines.map(({ rhyme }) => rhyme)).toEqual(["A", "B", "A", "B"])
    expect(verse.parts).toEqual([{ lines: 2, label: "Going out" }, { lines: 2, label: "Staying away" }])
    expect(verse.swap!.line).toBe(2)
    expect(verse.swap!.options.map(({ keepsRhyme }) => keepsRhyme)).toEqual([true, false, true])
    expect(verse.swap!.options[2]!.text).toBe("A letter folded in my hand,")
    expect(result.leftOut).toBe(0)
  })

  it("gives no letter to lines the AI miscounted", () => {
    const { content } = draft({ rhymes: [good.rhymes[0], { lines: [1, 4], words: ["rain", "again"] }] })!
    expect(readVerse(content).lines.map(({ rhyme }) => rhyme)).toEqual(["A", "", "A", ""])
    expect(draft({ rhymes: [{ lines: [1, 2], words: ["hand", "again"] }] })).toBeNull()
  })

  it("leaves out a line that claims to break the rhyme and doesn't", () => {
    const result = draft({ swap: { ...good.swap, breaking: { text: "A letter from a distant land,", endsOn: "land", note: "It breaks." } } })!
    expect(readVerse(result.content).swap!.options).toHaveLength(2)
    expect(result.leftOut).toBe(1)
  })

  it("leaves out a text that quotes words the poem doesn't have, and parts that don't add up", () => {
    const { content } = draft({ foundText: "Look at ‘the open door’.", parts: [{ from: 1, to: 3, label: "All" }] })!
    expect(content.foundText).toBe("")
    expect(content.parts).toEqual([])
  })

  it("asks for a few lines on rows of their own", () => {
    expect(draftProblem("verse", poem)).toBe("")
    expect(draftProblem("verse", poem.replace(/\n/g, " "))).toContain("four lines")
  })
})
