import { describe, expect, it } from "vitest"
import { safeNextPath } from "@/lib/safe-next-path"

describe("safeNextPath", () => {
  it("keeps pages inside Neptino", () => {
    for (const path of ["/", "/account", "/join/abc?source=link#top", "/invite/token"]) {
      expect(safeNextPath(path)).toBe(path)
    }
  })

  it("refuses anything that leads to another site", () => {
    const bad = ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n\\evil.com", "/.//evil.com", "/a/..//evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "", null, undefined]
    for (const value of bad) expect(safeNextPath(value)).toBeNull()
  })
})
