import { describe, expect, it } from "vitest"
import { computePageConfig } from "@/lib/page-config"
import { pageOf } from "@/lib/student-work/api"

describe("the paper a lesson is on", () => {
  it("is A4 when the teacher has not chosen", () => {
    expect(pageOf({})).toEqual(computePageConfig("a4", "portrait"))
    expect(pageOf({ page_size: "parchment", margins_mm: { top: "wide" } })).toEqual(computePageConfig("a4", "portrait"))
  })

  it("follows the size, direction and margins the teacher chose", () => {
    const page = pageOf({ page_size: "us-letter", page_orientation: "landscape", margins_mm: { top: 10, right: 10, bottom: 10, left: 10 } })
    expect(page.widthPx).toBeGreaterThan(page.heightPx)
    expect(page.margins.left).toBe(28)
  })
})
