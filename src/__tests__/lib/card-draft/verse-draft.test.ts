import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { readRhymeBook, suggestRhymes } from "@/lib/card-draft/rhymes"
import { buildVerseMessages, checkSwap, poemProblem, readPoemRequest, readVerseDraft } from "@/lib/card-draft/verse-draft"
import { readVerse } from "@/lib/student-work/verse"

const book = readRhymeBook(readFileSync("public/rhymes/en.txt", "utf8"))
const lines = [["I left my hat upon the stand,", "A"], ["And walked into the rain,", "B"], ["A letter folded in my hand,", "A"], ["And never came again.", "B"]]
  .map(([text, rhyme]) => ({ by: "", text: text!, rhyme: rhyme! }))
const poem = { lines, parts: [] }
const good = {
  parts: [{ from: 1, to: 2, label: "Going out" }, { from: 3, to: 4, label: "Staying away" }],
  foundTitle: "Every other line.",
  foundText: "Look at 'folded'. It’s the only thing we learn about the letter.",
  swap: {
    line: 3, partner: "stand", prompt: "Change it.", poetNote: "We never learn what it says.",
    rhyming: [{ text: "My pockets full of bloom,", note: "Wrong." }, { text: "The hat still on the stand,", note: "Wrong." }, { text: "My pockets full of silver sand,", note: "Now it is a game." }],
    breaking: [{ text: "A letter from a distant land,", note: "Wrong." }, { text: "A letter folded in my coat,", note: "The stand waits for an echo." }],
  },
}
const draft = (changes: object = {}) => readVerseDraft(poem, JSON.stringify({ ...good, ...changes }))

describe("hearing which lines rhyme", () => {
  it("hears rhymes the spelling hides, and old ones the spelling still shows", () => {
    expect(suggestRhymes(["the storm", "the little bird", "so many warm", "is heard"], book)).toEqual(["A", "B", "A", "B"])
    expect(suggestRhymes(["more temperate", "of May", "too short a date"], book)).toEqual(["A", "", "A"])
  })

  it("falls back on spelling for a poem in another language", () => {
    expect(suggestRhymes(["mein Vöglein", "ganz stille", "im Mondenschein", "der Wille"], book)).toEqual(["A", "B", "A", "B"])
  })
})

describe("drafting what goes around a poem", () => {
  it("shows the AI the teacher's rhyme letters", () => {
    expect(buildVerseMessages(poem, "")[1]!.content).toContain("[3] (A) A letter folded in my hand,")
  })

  it("never returns the poem's lines, only the parts around them", () => {
    const result = draft()!
    expect(result.content).not.toHaveProperty("lines")
    expect(result.content.parts).toEqual([{ lines: 2, label: "Going out" }, { lines: 2, label: "Staying away" }])
  })

  it("keeps one line that really rhymes and one that really doesn't", () => {
    const { swap } = readVerse(checkSwap(draft()!, lines, book).content)
    expect(swap!.options.map(({ text, keepsRhyme }) => [text, keepsRhyme])).toEqual([
      ["My pockets full of silver sand,", true], ["A letter folded in my coat,", false], ["A letter folded in my hand,", true],
    ])
    expect(swap!.options[2]!.note).toBe("We never learn what it says.")
  })

  it("offers no line to change when none can be checked", () => {
    expect(checkSwap(draft()!, lines, null).content.swap).toBeNull()
  })

  it("leaves out a text that quotes words the poem doesn't have, and parts that don't add up", () => {
    const { content } = draft({ foundText: "Look at ‘the open door’.", parts: [{ from: 1, to: 3, label: "All" }] })!
    expect(content.foundText).toBe("")
    expect(content.parts).toEqual([])
  })

  it("asks for lines and rhymes first", () => {
    expect(readPoemRequest({ lines: "no" })).toBeNull()
    expect(poemProblem(poem)).toBe("")
    expect(poemProblem({ lines: lines.map((line) => ({ ...line, rhyme: "" })), parts: [] })).toContain("rhyme letter")
  })
})
