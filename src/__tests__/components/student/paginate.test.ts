import { describe, expect, it } from "vitest"
import { paginate } from "@/components/student/paginate"

const size = { width: 800, height: 1000, sideways: { width: 1000, height: 800 }, margins: { top: 100, right: 50, bottom: 100, left: 50 } }
const item = (key: string, height: number, more = {}) => ({ key, height, wide: false, ...more })
const starts = (items: Parameters<typeof paginate>[0], breaks?: Set<string>) => paginate(items, size, breaks).pages.map(({ firstKey }) => firstKey)

describe("paginate", () => {
  it("fills a page before it starts the next", () => {
    expect(starts([item("a", 400), item("b", 300), item("c", 200)])).toEqual(["a", "c"])
  })

  it("makes a page longer instead of cutting a card", () => {
    const { pages, tops, height } = paginate([item("a", 1500), item("b", 100)], size)
    expect(pages[0]!.height).toBe(1700)
    expect(tops[1]).toBeGreaterThan(1700)
    expect(height).toBe(pages[1]!.top + 1000)
  })

  it("turns the page sideways for a wide card, and back after it", () => {
    const { pages } = paginate([item("a", 100), item("b", 300, { wide: true }), item("c", 100)], size)
    expect(pages.map(({ wide, height }) => [wide, height])).toEqual([[false, 1000], [true, 800], [false, 1000]])
  })

  it("keeps cards on their page once a student has started answering", () => {
    const grown = [item("a", 700), item("b", 300), item("c", 200)]
    expect(starts(grown)).toEqual(["a", "b"])
    expect(starts(grown, new Set(["a", "c"]))).toEqual(["a", "c"])
  })

  it("has nothing to show for no cards", () => {
    expect(paginate([], size)).toEqual({ tops: [], pages: [], height: 0 })
  })
})
