import { describe, expect, it } from "vitest"

import { parseRosterTable, rosterStudentFromRecord } from "@/components/coursebuilder/sections/roster-file"

describe("parseRosterTable", () => {
  it("parses a headed csv and keeps learning fields", () => {
    const parsed = parseRosterTable([
      "first,last,email,learningStyle,learningDifferences,accommodations",
      "Ada,Lovelace,ada@example.com,visual,identified,extended time",
    ].join("\n"))

    expect(parsed).toEqual({
      students: [
        expect.objectContaining({
          first: "Ada",
          last: "Lovelace",
          email: "ada@example.com",
          learningStyle: "visual",
          learningDifferences: "identified",
          accommodations: "extended time",
        }),
      ],
    })
  })

  it("parses a headerless tsv row", () => {
    const parsed = parseRosterTable("Grace\tHopper\tgrace@example.com\tS-1")

    expect(parsed).toEqual({
      students: [
        expect.objectContaining({
          first: "Grace",
          last: "Hopper",
          email: "grace@example.com",
          id: "S-1",
        }),
      ],
    })
  })

  it("rejects the file when an email is invalid", () => {
    expect(parseRosterTable("Ada,Lovelace,not-an-email")).toEqual({
      error: "Check the email address on 1 line.",
    })
  })

  it("keeps quoted commas inside a name", () => {
    const parsed = parseRosterTable("\"Ada\",\"Lovelace, Jr\",ada@example.com")

    expect(parsed).toEqual({
      students: [
        expect.objectContaining({
          first: "Ada",
          last: "Lovelace, Jr",
          email: "ada@example.com",
        }),
      ],
    })
  })
})

describe("rosterStudentFromRecord", () => {
  it("preserves learning fields stored on the course row", () => {
    expect(rosterStudentFromRecord({
      first: "Ada",
      last: "Lovelace",
      email: "ada@example.com",
      id: "S-1",
      learningStyle: "visual",
      learningDifferences: "identified",
      accommodations: "extended time",
    })).toEqual({
      first: "Ada",
      last: "Lovelace",
      email: "ada@example.com",
      id: "S-1",
      learningStyle: "visual",
      learningDifferences: "identified",
      accommodations: "extended time",
    })
  })
})
