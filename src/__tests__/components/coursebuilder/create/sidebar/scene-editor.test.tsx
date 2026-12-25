import { useState } from "react"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SceneEditor } from "@/components/coursebuilder/create/sidebar/editors/SceneEditor"
import { VerseEditor } from "@/components/coursebuilder/create/sidebar/editors/VerseEditor"
import { useCourseStore } from "@/components/coursebuilder/create/store/courseStore"
import type { CourseSession } from "@/components/coursebuilder/create/types"

type Content = Record<string, unknown>

function edit(Editor: React.ComponentType<{ content: Content; onChange: (key: string, value: unknown) => void }>, start: Content) {
  const shown = vi.fn<(content: Content) => void>()
  function Host() {
    const [content, setContent] = useState(start)
    shown(content)
    return <Editor content={content} onChange={(key, value) => setContent((current) => ({ ...current, [key]: value }))} />
  }
  render(<Host />)
  return () => shown.mock.lastCall?.[0] as Content
}

const cast = [{ id: "a", name: "Ann" }, { id: "b", name: "Bo" }]

describe("SceneEditor", () => {
  beforeEach(() => useCourseStore.setState({ sessions: [], activeSessionId: null }))

  it("puts a decision after a line and keeps fields it doesn't know", () => {
    const content = edit(SceneEditor, { mood: "keep", cast, script: [{ say: "a", text: "Hello.", cue: 1 }, { say: "b", text: "Go away." }] })
    fireEvent.click(screen.getByRole("button", { name: /Hello/ }))
    fireEvent.click(screen.getByRole("button", { name: "Decision" }))
    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), { target: { value: "How near?" } })
    expect(content()).toMatchObject({ mood: "keep", script: [{ cue: 1 }, { question: "How near?" }, { text: "Go away." }] })
  })

  it("brings back the old lines after another text is pasted", () => {
    const start = { cast, script: [{ say: "a", text: "Hello." }] }
    const content = edit(SceneEditor, start)
    fireEvent.click(screen.getByRole("button", { name: "Open" }))
    fireEvent.change(screen.getByRole("textbox", { name: "Paste the lines" }), { target: { value: "KIM: One.\nLEE: Two." } })
    fireEvent.click(screen.getByRole("button", { name: "Make the lines" }))
    expect(content().script).toHaveLength(2)
    fireEvent.click(screen.getByRole("button", { name: /Undo/ }))
    expect(content()).toEqual(start)
  })

  it("lets a decision look back at an earlier scene in the lesson", () => {
    const earlier = { id: "first", cardType: "scene", content: { title: "Night", cast, script: [{ ask: "hand", question: "Whose hand?", options: [{ id: "x", label: "His" }] }] } }
    useCourseStore.setState({
      sessions: [{ id: "s", topics: [{ objectives: [{ tasks: [{ droppedCards: [{ id: "l", cardType: "layout-split", content: { slots: { 0: [earlier] } } }] }] }] }] }] as unknown as CourseSession[],
      activeSessionId: "s" as CourseSession["id"],
    })
    const content = edit(SceneEditor, { cast, script: [{ ask: "sun", question: "By day?", options: [{ id: "y", label: "Yes" }] }] })
    fireEvent.change(screen.getByRole("combobox", { name: "Builds on" }), { target: { value: "first" } })
    fireEvent.click(within(screen.getByRole("list")).getByRole("button", { name: /By day/ }))
    fireEvent.change(screen.getByRole("combobox", { name: "Looks back at" }), { target: { value: "hand" } })
    fireEvent.change(screen.getByRole("textbox", { name: /If they chose “His”/ }), { target: { value: "Last night it was his." } })
    expect(content()).toMatchObject({ basedOn: "first", script: [{ recall: { ask: "hand", notes: { x: "Last night it was his." } } }] })
  })
})

describe("VerseEditor", () => {
  it("keeps the swap on its line when an earlier line goes, and undoes both", () => {
    const start = { lines: [{ text: "a day", rhyme: "A" }, { text: "I say", rhyme: "A" }, { text: "the end", rhyme: "" }], swap: { line: 2, prompt: "?", options: [{ id: "o", text: "the start" }] } }
    const content = edit(VerseEditor, start)
    fireEvent.click(screen.getByRole("button", { name: "Remove line 1" }))
    expect(content()).toMatchObject({ lines: [{ text: "I say" }, { text: "the end" }], swap: { line: 1 } })
    fireEvent.click(screen.getByRole("button", { name: "Undo remove" }))
    expect(content()).toEqual(start)
  })
})
