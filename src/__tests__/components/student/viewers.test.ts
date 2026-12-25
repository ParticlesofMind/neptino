import { describe, expect, it } from "vitest"
import { chartData, niceScale } from "@/components/student/material/chart-data"
import { eventPositions, yearOf } from "@/components/student/material/timeline"

describe("chart numbers", () => {
  it("reads a table, with thousands separators and percent signs", () => {
    expect(chartData({ columns: ["Play", "Lines"], rows: [["Hamlet", "4,024"], ["", ""], ["Macbeth", "61%"]] }))
      .toEqual({ labelName: "Play", labels: ["Hamlet", "Macbeth"], series: [{ name: "Lines", values: [4024, 61] }] })
  })

  it("reads stored chart rows, and never invents numbers", () => {
    expect(chartData({ chartData: [{ year: "1592", deaths: 3 }] })?.series).toEqual([{ name: "deaths", values: [3] }])
    expect(chartData({})).toBeNull()
    expect(chartData({ columns: ["Play", "Lines"], rows: [] })).toBeNull()
  })

  it("covers every value with round steps", () => {
    for (const values of [[4024, 1787], [0, 0], [-5, 12], [98, 101], [0.02, 0.07]]) {
      const { low, high, ticks } = niceScale(values)
      expect(low).toBeLessThanOrEqual(Math.min(...values))
      expect(high).toBeGreaterThanOrEqual(Math.max(...values))
      expect(ticks.length).toBeLessThan(12)
    }
  })
})

describe("timeline dates", () => {
  it("finds the year in the ways teachers write dates", () => {
    expect(["26 April 1564", "44 BC", "c. 1600", "Once upon a time"].map(yearOf)).toEqual([1564, -44, 1600, null])
  })

  it("spaces events by their real distance, or evenly when a date has no year", () => {
    expect(eventPositions(["1500", "1510", "1600"])).toEqual([0, 0.1, 1])
    expect(eventPositions(["1500", "later", "1600"])).toEqual([0, 0.5, 1])
    expect(eventPositions(["1600"])).toEqual([0])
  })
})
