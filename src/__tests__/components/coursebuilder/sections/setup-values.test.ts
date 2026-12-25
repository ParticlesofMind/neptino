import { describe, expect, it } from "vitest"
import { formatMargin, parseMargin, readPageSettings, writePageSettings } from "@/components/coursebuilder/sections/page-settings"
import { addToRoster, withStudents, type RosterStudent } from "@/components/coursebuilder/sections/roster-file"

const student = (email: string): RosterStudent => ({ first: "A", last: "B", email, id: email })

describe("page settings", () => {
  it("reads margins in either unit, with a comma or a point", () => {
    expect(parseMargin("2,5", "cm")).toBe(25)
    expect(parseMargin("1", "in")).toBe(25.4)
    expect(parseMargin("2.", "cm")).toBe(20)
    expect(parseMargin("", "cm")).toBeNull()
    expect(parseMargin("-1", "cm")).toBeNull()
    expect(formatMargin(25.4, "in")).toBe("1")
  })

  it("saves what it read", () => {
    const saved = { page_size: "us-letter", page_orientation: "landscape", page_count: 2, margins_mm: { top: 1, right: 2, bottom: 3, left: 4 } }
    expect(writePageSettings(readPageSettings(saved))).toEqual(saved)
  })
})

describe("roster", () => {
  it("skips students already listed, whatever the capitals", () => {
    expect(addToRoster([student("a@x.org")], [student("A@x.org"), student("b@x.org"), student("b@x.org")])).toHaveLength(2)
  })

  it("moves the class size with the list, but keeps a larger expected size", () => {
    const list = [student("a@x.org")]
    expect(withStudents({ method: "manual", total: 1, students: list }, [...list, student("b@x.org")]).total).toBe(2)
    expect(withStudents({ method: "manual", total: 25, students: list }, []).total).toBe(25)
  })
})
