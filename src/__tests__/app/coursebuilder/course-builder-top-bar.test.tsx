import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CourseBuilderTopBar } from "@/app/(coursebuilder)/teacher/coursebuilder/course-builder-top-bar"

describe("CourseBuilderTopBar", () => {
  it("shows every stage and marks the current one", () => {
    render(<CourseBuilderTopBar view="create" setView={vi.fn()} />)

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Setup", "Canvas", "Preview", "Launch"])
    expect(screen.getByRole("button", { current: "page" })).toHaveTextContent("Canvas")
    expect(screen.queryByRole("button", { name: /curate/i })).toBeNull()
  })

  it("names the course, or says it is new", () => {
    const { rerender } = render(<CourseBuilderTopBar view="setup" setView={vi.fn()} courseTitle="Marine biology" />)
    expect(screen.getByText("Marine biology")).toBeInTheDocument()

    rerender(<CourseBuilderTopBar view="setup" setView={vi.fn()} />)
    expect(screen.getByText("New course")).toBeInTheDocument()
  })

  it("switches views with command number shortcuts", () => {
    const setView = vi.fn()
    render(<CourseBuilderTopBar view="create" setView={setView} />)

    fireEvent.keyDown(window, { key: "3", metaKey: true })

    expect(setView).toHaveBeenCalledWith("preview")
  })

  it("ignores plain number keys", () => {
    const setView = vi.fn()
    render(<CourseBuilderTopBar view="create" setView={setView} />)

    fireEvent.keyDown(window, { key: "3" })

    expect(setView).not.toHaveBeenCalled()
  })
})
