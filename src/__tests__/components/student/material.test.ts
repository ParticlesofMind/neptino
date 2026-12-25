import { describe, expect, it } from "vitest"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { showsTitle } from "@/components/student/material"

const text = (title: string, body = "<p>Water moves.</p>") => ({ id: "a", cardType: "text", content: { title, text: body } }) as unknown as DroppedCard

describe("the heading of a text card", () => {
  it("shows what the teacher wrote", () => {
    expect(showsTitle(text("Before you start"))).toBe(true)
  })

  it("is left out when there is none, or when the text opens with it", () => {
    expect(showsTitle(text(" "))).toBe(false)
    expect(showsTitle(text("The water cycle", "<h2>The water cycle</h2><p>Water moves.</p>"))).toBe(false)
  })
})
