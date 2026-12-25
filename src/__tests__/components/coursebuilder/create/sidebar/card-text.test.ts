import { describe, expect, it } from "vitest"
import { sceneFromPassage, verseFromPoem } from "@/components/coursebuilder/create/sidebar/editors/card-text"
import { suggestRhymes } from "@/lib/card-draft/rhymes"
import { readScene } from "@/lib/student-work/scene"

describe("sceneFromPassage", () => {
  it("gives each speaker their lines and leaves a third one out", () => {
    const { leftOut, ...content } = sceneFromPassage("ROMEO: Have not saints lips?\nAnd palmers too?\nJULIET: Ay, pilgrim.\nNURSE: Madam!\nROMEO: Is she a Capulet?", [{ id: "a", name: "" }, { id: "b", name: "" }])
    const { cast, steps } = readScene(content)
    expect(leftOut).toBe(1)
    expect(cast?.map(({ name }) => name)).toEqual(["Romeo", "Juliet"])
    expect(steps).toEqual([
      { kind: "line", by: "a", text: "Have not saints lips?\nAnd palmers too?" },
      { kind: "line", by: "b", text: "Ay, pilgrim." },
      { kind: "line", by: "a", text: "Is she a Capulet?" },
    ])
  })

  it("lets the two take turns when nobody is named", () => {
    const { script } = sceneFromPassage("Who is there?\n\nNobody.\n\nThen who spoke?", [{ id: "a" }, { id: "b" }])
    expect(script.map(({ say }) => say)).toEqual(["a", "b", "a"])
  })
})

describe("verse", () => {
  it("suggests a letter for lines that rhyme and none for the rest", () => {
    expect(suggestRhymes(["my unworthiest hand", "the gentle sin is this:", "ready stand", "a tender kiss.", "the open sea"])).toEqual(["A", "B", "A", "B", ""])
  })

  it("turns stanzas into parts", () => {
    const { lines, parts } = verseFromPoem("One day\nI say\n\nA cat\nA hat\nThe end")
    expect(lines).toHaveLength(5)
    expect(parts.map(({ lines: size }) => size)).toEqual([2, 3])
  })
})
