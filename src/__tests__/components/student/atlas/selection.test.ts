// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { sentenceAround } from "@/components/student/atlas/selection"

describe("the sentence around pointed words", () => {
  it("finds the sentence that holds them", () => {
    const passage = "To be, or not to be, that is the question. Whether 'tis nobler in the mind to suffer. The slings and arrows of outrageous fortune."
    expect(sentenceAround(passage, "nobler")).toBe("Whether 'tis nobler in the mind to suffer.")
  })

  it("joins the sentences a highlight spans, and gives up when the words are not there", () => {
    const passage = "First sentence here. Second one follows."
    expect(sentenceAround(passage, "here. Second")).toBe("First sentence here. Second one follows.")
    expect(sentenceAround(passage, "absent")).toBe("")
  })
})
