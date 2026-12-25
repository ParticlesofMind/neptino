import { describe, expect, it } from "vitest"
import { quotedWords } from "@/lib/student-work/debate"
import { canHandIn, isComplete } from "@/lib/student-work/response"
import { isDirected, readScene, sceneAsks, stageAt } from "@/lib/student-work/scene"
import { allFound, lastWord, nextPair, readVerse } from "@/lib/student-work/verse"

const scene = readScene({
  distance: 80,
  cast: [{ id: "a", name: "A" }, { id: "b", name: "B" }],
  script: [
    { say: "a", text: "First line" },
    { ask: "move", question: "Where does B go?", options: [{ id: "near", label: "Closer", distance: 10, pace: "slow" }, { id: "stay", label: "Nowhere", distance: null }] },
    { say: "b", text: "Second line" },
  ],
})

describe("scene", () => {
  it("moves the actors from the choice onwards", () => {
    expect(stageAt(scene, { move: "near" }, 0).distance).toBe(80)
    expect(stageAt(scene, { move: "near" }, 2)).toEqual({ distance: 10, pace: "slow" })
    expect(stageAt(scene, { move: "stay" }, 2).distance).toBe(80)
  })

  it("is directed once every question has an answer the card still offers", () => {
    expect(sceneAsks(scene)).toHaveLength(1)
    expect(isDirected(scene, {})).toBe(false)
    expect(isDirected(scene, { move: "removed" })).toBe(false)
    expect(isDirected(scene, { move: "near" })).toBe(true)
  })

  it("gives each person a look, whether or not the card names one", () => {
    expect(scene.cast?.map(({ look }) => look)).toEqual(["gallant", "woman"])
    expect(readScene({ cast: [{ id: "a", look: "king" }, { id: "b", look: "dragon" }] }).cast?.map(({ look }) => look)).toEqual(["king", "woman"])
  })

  it("survives a card with nothing in it", () => {
    expect(readScene({}).steps).toEqual([])
  })
})

describe("verse", () => {
  const verse = readVerse({ lines: [{ text: "my hand", rhyme: "A" }, { text: "alone here", rhyme: "B" }, { text: "I stand.", rhyme: "A" }] })

  it("finds the rhyming word without its punctuation", () => {
    expect(lastWord("holy palmers’ kiss.")).toEqual({ before: "holy palmers’ ", word: "kiss", after: "." })
  })

  it("does not wait for a line that rhymes with nothing", () => {
    expect(nextPair(verse, [])).toEqual([0, 2])
    expect(allFound(verse, { found: [0] })).toBe(false)
    expect(allFound(verse, { found: [0, 2] })).toBe(true)
  })
})

describe("debate", () => {
  it("notices the longest run of words taken from the play", () => {
    const passage = "And palm to palm is holy palmers’ kiss."
    expect(quotedWords("She says palm to palm is holy, so yes", [passage])).toBe("palm to palm is holy")
    expect(quotedWords("I just think so", [passage])).toBe("")
  })

  it("is handed in, unlike the cards for trying things out", () => {
    const debate = { cardType: "debate" as const, content: { positions: [{ id: "yes", label: "Yes" }] } }
    expect(canHandIn(debate)).toBe(true)
    expect(isComplete(debate, { choice: "yes" })).toBe(false)
    expect(isComplete(debate, { choice: "yes", text: "Because", verdict: "kept" })).toBe(true)
    expect(canHandIn({ cardType: "scene", content: {} })).toBe(false)
  })
})
