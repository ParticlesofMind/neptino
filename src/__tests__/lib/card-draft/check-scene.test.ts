import { describe, expect, it } from "vitest"
import { applySceneCheck, buildSceneCheck } from "@/lib/card-draft/check-scene"
import type { CardDraft } from "@/lib/card-draft/draft"

const passage = "Benedick: Come, bid me do anything for thee.\nBeatrice: Kill Claudio.\nBenedick: Ha! Not for the wide world."
const options = ["She waits.", "She offers him anything.", "She smiles."].map((answer, index) => ({ id: String(index + 1), label: "Choice", answer }))
const draft: CardDraft = {
  leftOut: 0,
  content: {
    opening: "Two friends talk.", closing: "What will he do?",
    script: [{ say: "person-1", text: "Come, bid me do anything for thee." }, { ask: "decision-1", question: "How does she take it?", options }, { say: "person-2", text: "Kill Claudio." }],
  },
}
const claims = (...list: Array<[string, string, string]>) => JSON.stringify({ claims: list.map(([note, saidByNote, words]) => ({ note, saidByNote, words })) })
const optionsOf = (result: CardDraft | null) => (result!.content.script as Array<{ options?: unknown[] }>)[1]!.options

describe("checking who says what in a drafted scene", () => {
  it("shows the AI every note under its own id", () => {
    expect(buildSceneCheck(passage, draft)[1]!.content).toContain("[2b] Choice. She offers him anything.")
  })

  it("drops a note that gives his words to her", () => {
    const result = applySceneCheck(passage, draft, claims(["2b", "Beatrice", "bid me do anything for thee"]))
    expect(optionsOf(result)).toHaveLength(2)
    expect(result!.leftOut).toBe(1)
  })

  it("keeps a note when the passage doesn't confirm the mistake", () => {
    expect(applySceneCheck(passage, draft, claims(["2a", "Beatrice", "Kill Claudio"], ["2b", "Beatrice", "anything at all"], ["2c", "she", "Kill Claudio"]))).toBe(draft)
    expect(applySceneCheck(passage, draft, "Sorry")).toBe(draft)
  })

  it("gives nothing when no decision is left", () => {
    expect(applySceneCheck(passage, draft, claims(["2", "Beatrice", "Come, bid me do anything"]))).toBeNull()
  })
})
