import { describe, expect, it } from "vitest"
import { compileFormula } from "@/components/lesson-cards/formula"
import { compileModel, formatAmount, readModel } from "@/components/lesson-cards/model"
import { SAMPLE_SIMULATION, SIMULATION_EXAMPLES } from "@/components/lesson-cards/sample-simulation"
import { PLAYHOUSE_PLACES, readStops } from "@/components/lesson-cards/scene"

const work = (text: string, scope: Record<string, number> = {}) => compileFormula(text, Object.keys(scope))(scope)

describe("compileFormula", () => {
  it.each([
    ["2 + 3 * 4", 14],
    ["(2 + 3) * 4", 20],
    ["10 - 4 - 3", 3],
    ["100 / 10 / 2", 5],
    ["2 ^ 3 ^ 2", 512],
    ["-2 ^ 2", -4],
    ["2 ^ -1", 0.5],
    ["3 - -2", 5],
    ["max(1, 2 * 3, 4)", 6],
    ["round(2.5) + floor(1.9)", 4],
    ["1 + 1 >= 2", 1],
    ["3 < 2", 0],
    ["2 == 2", 1],
  ])("works out %s", (text, expected) => expect(work(text)).toBe(expected))

  it("uses names", () => expect(work("price * people_2", { price: 3, people_2: 4 })).toBe(12))

  it.each([
    ["price *", "not finished"],
    ["(1 + 2", "missing"],
    ["cost + 1", '"cost" is not one of your names'],
    ["alert(1)", "not a function"],
    ["constructor(1)", "not a function"],
    ["1 2", "wrong place"],
    ["price; 1", "can't be used"],
    ["", "not finished"],
  ])("explains what is wrong with %j", (text, message) => expect(() => compileFormula(text, ["price"])).toThrow(message))
})

describe("models", () => {
  it("lets results build on the ones above, and marks challenges", () => {
    const model = readModel({
      variables: [{ id: "people", min: 0, max: 100, value: 500 }],
      results: [{ id: "takings", formula: "people * 2" }, { id: "left", formula: "takings - 50" }, { id: "broken", formula: "nothing" }],
      challenges: [{ text: "", formula: "left > 100" }, { text: "", formula: "" }],
    })
    const compiled = compileModel(model)
    expect(model.variables[0].value).toBe(100)
    expect(compiled.evaluate({ people: 100 })).toMatchObject({ takings: 200, left: 150, broken: Number.NaN })
    expect(compiled.isMet(0, compiled.evaluate({ people: 100 }))).toBe(true)
    expect(compiled.isMet(0, compiled.evaluate({ people: 10 }))).toBe(false)
    expect(compiled.isMet(1, {})).toBe(false)
    expect(compiled.resultErrors).toEqual([null, null, '"nothing" is not one of your names'])
  })

  it("survives content that isn't a model", () => {
    expect(readModel({ variables: "x", results: [null, 3], graph: [] })).toEqual({ variables: [], results: [], graph: null, challenges: [], time: null, changes: [], picture: null })
  })

  it.each(SIMULATION_EXAMPLES)("begins without mistakes: $name", ({ content }) => {
    const model = readModel(content)
    const compiled = compileModel(model)
    const errors = [compiled.resultErrors, compiled.challengeErrors, compiled.stopError, compiled.changeErrors.flatMap(Object.values), compiled.shapeErrors.flatMap(Object.values)].flat()
    expect(errors.filter(Boolean)).toEqual([])
    expect(model.picture?.shapes).toHaveLength(content.picture.shapes.length)
  })

  it("works out the first sample", () => {
    expect(compileModel(readModel(SAMPLE_SIMULATION)).evaluate({ length: 1, gravity: 9.8, pull: 30 }).swing).toBeCloseTo(2.007, 3)
  })

  it.each([
    [1200, "£", 0, "£1,200"],
    [-3.5, "£", 2, "−£3.50"],
    [35, "%", 0, "35%"],
    [3000, "people", 0, "3,000 people"],
    [-0.2, "", 0, "0"],
    [Number.NaN, "£", 0, "–"],
  ])("writes %d %s", (value, unit, decimals, text) => expect(formatAmount(value, unit, decimals)).toBe(text))
})

describe("readStops", () => {
  it("offers every place when the teacher chose none", () => expect(readStops({})).toHaveLength(Object.keys(PLAYHOUSE_PLACES).length))
  it("keeps the teacher's words, fills gaps and skips places that don't exist", () => {
    expect(readStops({ stops: [{ place: "yard", label: "Stand here", description: "Noisy" }, { place: "flag" }, { place: "toString" }] })).toEqual([
      { place: "yard", label: "Stand here", description: "Noisy" },
      { place: "flag", label: "The flag", description: PLAYHOUSE_PLACES.flag.description },
    ])
  })
})

describe("figures in a picture", () => {
  const figureOf = (figure: unknown) => readModel({ time: { unit: "s" }, picture: { shapes: [{ kind: "crowd", figure, count: "3" }] } }).picture?.shapes[0].figure

  it("keeps a figure it can draw, and falls back to a plain dot", () => {
    expect(figureOf("fox")).toBe("fox")
    expect(figureOf("unicorn")).toBeNull()
    expect(figureOf("toString")).toBeNull()
    expect(figureOf(undefined)).toBeNull()
  })
})
