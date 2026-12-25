import { describe, expect, it } from "vitest"
import type { CardType } from "@/components/coursebuilder/create/types"
import { canHandIn, checkResponse, currentOrder, describeResponse, finalResponse, isComplete, placedOrder, taskKind } from "@/lib/student-work/response"

const card = (cardType: CardType, content: Record<string, unknown>) => ({ cardType, content })
const choice = card("interactive", { interactionType: "multiple-choice", options: [{ text: "Sun", correct: true }, { text: "Moon" }] })
const order = card("sorter", { mode: "order", items: ["a", "b", "c"] })
const match = card("games", { gameType: "word-match", pairs: [{ term: "Ice", match: "Solid" }, { term: "Vapour", match: "Gas" }] })
const blanks = card("games", { gameType: "fill-blank", fillText: "Clouds form by [condensation] in [cold] air." })

describe("student answers", () => {
  it("knows tasks from material, and never asks to hand in a chat", () => {
    expect(taskKind(card("text", {}))).toBeNull()
    expect(canHandIn(card("chat", {}))).toBe(false)
    expect(canHandIn(card("whiteboard", {}))).toBe(true)
  })

  it("checks each kind against the key", () => {
    expect(checkResponse(choice, { choice: "Sun" })).toEqual({ correct: 1, total: 1 })
    expect(checkResponse(match, { matches: { Ice: "Solid", Vapour: "Solid" } })).toEqual({ correct: 1, total: 2 })
    expect(checkResponse(blanks, { blanks: [" Condensation", "warm"] })).toEqual({ correct: 1, total: 2 })
    expect(checkResponse(order, { order: ["a", "c", "b"] })).toEqual({ correct: 1, total: 3 })
  })

  it("leaves open questions, and cards without a key, to the teacher", () => {
    expect(checkResponse(card("interactive", { interactionType: "short-answer" }), { text: "x" })).toBeNull()
    expect(checkResponse(card("interactive", { options: [{ text: "Sun" }] }), { choice: "Sun" })).toBeNull()
  })

  it("gives no score while the answer key is hidden", () => {
    const sent = card("games", { ...match.content, pairs: [{ term: "Ice" }, { term: "Vapour" }], choices: ["Gas", "Solid"], keyHidden: true })
    expect(checkResponse(sent, { matches: { Ice: "Solid", Vapour: "Gas" } })).toBeNull()
  })

  it("does not give full marks for an order the student never touched", () => {
    const shuffled = card("sorter", { mode: "order", items: ["c", "a", "b"] })
    expect(checkResponse(order, finalResponse(shuffled, {}))).toEqual({ correct: 0, total: 3 })
  })

  it("keeps the student's order when the teacher changes the items", () => {
    expect(currentOrder(card("sorter", { mode: "order", items: ["b", "c", "d"] }), { order: ["c", "a", "b"] })).toEqual(["c", "b", "d"])
  })

  it("needs every part filled in before handing in", () => {
    expect(isComplete(match, { matches: { Ice: "Solid" } })).toBe(false)
    expect(isComplete(blanks, { blanks: ["x", " "] })).toBe(false)
    expect(isComplete(card("code-editor", { code: "a = 1" }), { text: "a = 1 " })).toBe(false)
  })

  it("counts an order as finished only when every item is placed", () => {
    expect(isComplete(order, {})).toBe(false)
    expect(isComplete(order, { order: ["b", "a"] })).toBe(false)
    expect(placedOrder(order, { order: ["b", "a"] })).toEqual(["b", "a"])
    expect(isComplete(order, { order: ["b", "a", "c"] })).toBe(true)
  })

  it("describes an answer for the chat", () => {
    expect(describeResponse(match, { matches: { Ice: "Solid" } })).toBe("Ice = Solid")
  })
})
