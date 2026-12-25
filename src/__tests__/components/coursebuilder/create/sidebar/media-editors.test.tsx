import { useEffect, useState } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/components/coursebuilder/create/sidebar/editors/student-preview", () => ({ StudentPreview: () => null }))

import { AudioEditor } from "@/components/coursebuilder/create/sidebar/editors/AudioEditor"
import { ChartEditor } from "@/components/coursebuilder/create/sidebar/editors/ChartEditor"
import { SlidesEditor } from "@/components/coursebuilder/create/sidebar/editors/SlidesEditor"
import type { EditorProps } from "@/components/coursebuilder/create/sidebar/editors/types"

function open(Editor: (props: EditorProps) => React.ReactNode, start: Record<string, unknown>) {
  const latest = { content: start }
  const keep = (content: Record<string, unknown>) => { latest.content = content }
  function Page() {
    const [content, setContent] = useState(start)
    useEffect(() => keep(content), [content])
    return <Editor content={content} onChange={(key, value) => setContent((now) => ({ ...now, [key]: value }))} />
  }
  render(<Page />)
  return latest
}

describe("ChartEditor", () => {
  const chart = { chartType: "bar", columns: ["Play", "Lines"], rows: [["Hamlet", "4000"]] }

  it("spreads cells pasted from a spreadsheet over rows and columns", () => {
    const latest = open(ChartEditor, chart)
    fireEvent.paste(screen.getByLabelText("Row 1, name"), { clipboardData: { getData: () => "Hamlet\t4042\t31\nOthello\t3551\t26\n" } })
    expect(latest.content.rows).toEqual([["Hamlet", "4042", "31"], ["Othello", "3551", "26"]])
    expect(latest.content.columns).toEqual(["Play", "Lines", "Amount 2"])
  })

  it("offers guessing first for bars only", () => {
    const latest = open(ChartEditor, chart)
    fireEvent.click(screen.getByRole("switch"))
    expect(latest.content.predict).toBe(true)
    fireEvent.change(screen.getByLabelText("Shown as"), { target: { value: "line" } })
    expect(screen.queryByRole("switch")).toBeNull()
  })

  it("keeps the numbers of a chart that was stored as points", () => {
    const latest = open(ChartEditor, { chartData: [{ play: "Hamlet", lines: 4042 }], chartType: "bar" })
    fireEvent.click(screen.getByRole("button", { name: "Row" }))
    expect(latest.content.chartData).toBeUndefined()
    expect(latest.content.rows).toEqual([["Hamlet", "4042"], ["", ""]])
  })
})

describe("AudioEditor", () => {
  it("keeps the speaker, and a line that has no words yet", () => {
    const latest = open(AudioEditor, { url: "a.mp3", transcriptSegments: [{ id: "1", start: 3, end: 5, text: "Hello", speaker: "Romeo" }] })
    fireEvent.click(screen.getByRole("button", { name: /add line/i }))
    expect(latest.content.transcriptSegments).toMatchObject([{ speaker: "Romeo", text: "Hello" }, { start: 0, text: "" }])
    expect(latest.content.transcript).toBe("[0:03] Hello")
  })
})

describe("SlidesEditor", () => {
  it("keeps fields it doesn't show", () => {
    const latest = open(SlidesEditor, { slides: [{ title: "One", theme: "dark" }] })
    fireEvent.change(screen.getByLabelText("Heading"), { target: { value: "First" } })
    expect(latest.content.slides).toEqual([{ title: "First", theme: "dark" }])
  })
})
