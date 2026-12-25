import { describe, expect, it } from "vitest"
import { meetsMinimumAge } from "@/lib/legal/config"

describe("meetsMinimumAge", () => {
  const today = new Date(2027, 2, 1)

  it("counts the birthday itself", () => {
    expect(meetsMinimumAge("2011-03-01", today)).toBe(true)
    expect(meetsMinimumAge("2011-03-02", today)).toBe(false)
    expect(meetsMinimumAge("1980-06-15", today)).toBe(true)
  })

  it("rejects dates that are not real past dates", () => {
    for (const value of ["", "2011-02-30", "2030-01-01", "0211-03-01", "yesterday"]) {
      expect(meetsMinimumAge(value, today)).toBeNull()
    }
  })
})
