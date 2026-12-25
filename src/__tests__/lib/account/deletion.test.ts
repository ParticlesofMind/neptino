import { describe, expect, it } from "vitest"
import { describeDeletion } from "@/lib/account/deletion"

describe("describeDeletion", () => {
  it("only mentions the profile for a student", () => {
    expect(describeDeletion({ institutions: [], courses_deleted: 0, students_losing_access: 0, courses_kept: 0, files: [] })).toHaveLength(1)
  })

  it("says what happens to courses, students and institutions", () => {
    const lines = describeDeletion({
      institutions: [
        { name: "Sam Studio", action: "delete", new_owner: null },
        { name: "Example School", action: "leave", new_owner: "Ada" },
        { name: "Other School", action: "leave", new_owner: null },
      ],
      courses_deleted: 1,
      students_losing_access: 2,
      courses_kept: 3,
      files: [],
    }).join(" ")

    expect(lines).toContain("1 course is deleted, with all lessons. 2 students lose access, and their work in it is deleted too.")
    expect(lines).toContain("Sam Studio is deleted")
    expect(lines).toContain("Example School stays, and Ada becomes its owner.")
    expect(lines).not.toContain("Other School")
    expect(lines).toContain("3 courses stay with the institution")
  })
})
