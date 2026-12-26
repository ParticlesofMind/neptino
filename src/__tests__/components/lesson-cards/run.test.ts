import { describe, expect, it } from "vitest"
import { compileModel, readModel } from "@/components/lesson-cards/model"
import { startValues } from "@/components/lesson-cards/model-controls"
import { createRun } from "@/components/lesson-cards/run"
import { SIMULATION_EXAMPLES } from "@/components/lesson-cards/sample-simulation"

const FRAME = 1 / 60

function start(name: string, sliders: Record<string, number> = {}) {
  const model = readModel(SIMULATION_EXAMPLES.find((example) => example.name === name)!.content)
  const values = { ...startValues(model), ...sliders }
  return createRun(model, compileModel(model), values)
}

describe("a simulation that runs over time", () => {
  it("swings a pendulum in the time physics says, without losing height", () => {
    const run = start("A pendulum", { length: 1, gravity: 9.8, pull: 5 })
    const turns: number[] = []
    let [before, highest] = [run.scope.angle, 0]
    while (run.advance(FRAME)) {
      if (before < 0 && run.scope.angle >= 0) turns.push(run.scope.time)
      if (run.scope.time > 15) highest = Math.max(highest, run.scope.angle)
      before = run.scope.angle
    }
    expect((turns.at(-1)! - turns[0]) / (turns.length - 1)).toBeCloseTo(2.008, 2)
    expect(highest).toBeCloseTo(5, 2)
    expect(run.scope.time).toBeCloseTo(20, 6)
  })

  it("lands a throw where the formula says and stops there", () => {
    const run = start("A throw", { strength: 20, aim: 45 })
    while (run.advance(FRAME));
    expect(run.scope.distance).toBeCloseTo((20 * 20) / 9.8, 0)
    expect(run.scope.time).toBeLessThan(3)
    expect(run.history.trails[3].x.length).toBeGreaterThan(100)
  })

  it("keeps everyone in an outbreak accounted for, and vaccination stops it", () => {
    const run = start("An outbreak")
    while (run.advance(FRAME));
    expect(run.scope.well + run.scope.ill + run.scope.over).toBeCloseTo(1000, 0)
    expect(run.scope.all).toBeGreaterThan(800)
    const stopped = start("An outbreak", { vaccinated: 80 })
    while (stopped.advance(FRAME));
    expect(stopped.scope.all).toBeLessThan(20)
  })

  it("follows a slider that moves during the run, and goes back to the start", () => {
    const run = start("Foxes and rabbits")
    run.advance(1)
    const { rabbits } = run.scope
    run.change({ births: 5, hunger: 30 })
    expect(run.scope.rabbits).toBe(rabbits)
    run.reset({ births: 5, hunger: 30 })
    expect(run.scope).toMatchObject({ time: 0, rabbits: 300, foxes: 30 })
    expect(run.history.time).toEqual([0])
  })

  it("stops instead of going on with numbers that broke", () => {
    const model = readModel({ time: { end: 10 }, changes: [{ id: "big", start: "10", rate: "big ^ 9" }] })
    const run = createRun(model, compileModel(model), {})
    let frames = 0
    while (run.advance(FRAME)) frames += 1
    expect(frames).toBeLessThan(600)
  })
})
