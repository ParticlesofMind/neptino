import type { Scope } from "./formula"
import type { CompiledModel, Model } from "./model"

/** Steps in one real second. Small enough that a swing keeps its height. */
const STEPS_A_SECOND = 240
/** How many moments of a whole run are kept, for the graph and the trails. */
const MOMENTS = 600

export type History = { time: number[]; lines: number[][]; trails: { x: number[]; y: number[] }[] }

/** The names drawn over time, first the main line. */
export const linesOverTime = (model: Model) => (model.graph?.x === "time" ? [model.graph.y, model.graph.also].filter(Boolean) : [])

/**
 * A simulation while it runs. One set of numbers is changed in place, so a frame leaves nothing behind to clean up.
 * Each step looks ahead four times (Runge-Kutta), which stays true to the formulas over thousands of steps.
 */
export function createRun(model: Model, compiled: CompiledModel, start: Scope) {
  const { changes, shapes } = compiled
  const { speed, end } = model.time ?? { speed: 1, end: 1 }
  const lines = linesOverTime(model)
  const count = changes.length
  const [before, sum] = [new Float64Array(count), new Float64Array(count)]
  const slopes = new Float64Array(count)
  const history: History = { time: [], lines: [], trails: [] }
  let scope: Scope = {}
  let owed = 0

  function remember() {
    history.time.push(scope.time)
    lines.forEach((name, index) => history.lines[index].push(scope[name]))
    model.picture?.shapes.forEach((shape, index) => {
      if (!shape.trail) return
      history.trails[index].x.push(shapes[index].x(scope))
      history.trails[index].y.push(shapes[index].y(scope))
    })
  }

  function look(ahead: number, weight: number) {
    for (let index = 0; index < count; index += 1) slopes[index] = changes[index].rate(scope)
    for (let index = 0; index < count; index += 1) {
      sum[index] += slopes[index] * weight
      scope[changes[index].id] = before[index] + slopes[index] * ahead
    }
  }

  function step(size: number) {
    const from = scope.time
    for (let index = 0; index < count; index += 1) {
      before[index] = scope[changes[index].id]
      sum[index] = 0
    }
    look(size / 2, 1)
    scope.time = from + size / 2
    compiled.settle(scope)
    look(size / 2, 2)
    compiled.settle(scope)
    look(size, 2)
    scope.time = from + size
    compiled.settle(scope)
    look(0, 1)
    for (let index = 0; index < count; index += 1) scope[changes[index].id] = before[index] + (sum[index] * size) / 6
    compiled.settle(scope)
  }

  const run = {
    history,
    get scope() { return scope },
    /** Back to the start, with these sliders. */
    reset(values: Scope) {
      scope = compiled.evaluate(values)
      owed = 0
      history.time = []
      history.lines = lines.map(() => [])
      history.trails = (model.picture?.shapes ?? []).map(() => ({ x: [], y: [] }))
      remember()
    },
    /** The sliders moved during the run. */
    change(values: Scope) {
      Object.assign(scope, values)
      compiled.settle(scope)
    },
    /** Lets real seconds pass. False when the run is over. */
    advance(seconds: number) {
      owed += seconds * STEPS_A_SECOND
      const size = speed / STEPS_A_SECOND
      for (; owed >= 1; owed -= 1) {
        step(Math.min(size, end - scope.time))
        const isOver = scope.time >= end - size * 1e-6 || compiled.isStopped(scope) || changes.some(({ id }) => !Number.isFinite(scope[id]))
        if (isOver || scope.time - history.time[history.time.length - 1] >= end / MOMENTS) remember()
        if (isOver) return false
      }
      return true
    },
  }
  run.reset(start)
  return run
}

export type Run = ReturnType<typeof createRun>
