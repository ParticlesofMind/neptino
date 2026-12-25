import { describe, expect, it } from "vitest"
import { filterOptions } from "@/components/coursebuilder/searchable-select"
import { CURRICULAR_FRAMEWORKS } from "@/lib/curriculum/frameworks"

const search = (query: string) => filterOptions(CURRICULAR_FRAMEWORKS, query).map((option) => option.value)

describe("CURRICULAR_FRAMEWORKS", () => {
  it("has no duplicate values", () => {
    const values = CURRICULAR_FRAMEWORKS.map((option) => option.value)
    expect(new Set(values).size).toBe(values.length)
  })

  it("keeps each group in one run, so its heading appears once", () => {
    const headings = CURRICULAR_FRAMEWORKS.map((option) => option.group).filter((group, i, all) => group !== all[i - 1])
    expect(new Set(headings).size).toBe(headings.length)
  })

  it("covers every state, Land, province and autonomous community", () => {
    const places = (prefix: string) =>
      new Set(search(prefix).filter((v) => v.startsWith(`${prefix} — `)).map((v) => v.split(":")[0])).size
    expect(places("United States")).toBe(51)
    expect(places("Germany")).toBe(16)
    expect(places("Canada")).toBe(13)
    expect(places("Spain")).toBe(18)
  })
})

describe("filterOptions", () => {
  it.each([
    ["quebec secondary", "Canada — Québec: Québec Education Program (Secondary)"],
    ["Bayern", "Germany — Bavaria: LehrplanPLUS"],
    ["teks", "United States — Texas: Texas Essential Knowledge and Skills (TEKS)"],
    ["한국 high", "South Korea: 2022 Revised National Curriculum (High School)"],
    ["日本", "Japan: Course of Study for Elementary School"],
    ["myp", "IB (International Baccalaureate): Middle Years Programme (MYP)"],
  ])("finds %s", (query, expected) => {
    expect(search(query)).toContain(expected)
  })

  it("returns everything for a blank query and nothing for a miss", () => {
    expect(search("  ")).toHaveLength(CURRICULAR_FRAMEWORKS.length)
    expect(search("zzzz")).toEqual([])
  })
})
