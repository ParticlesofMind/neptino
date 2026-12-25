import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { AnimationEditor } from "@/components/coursebuilder/create/sidebar/editors/AnimationEditor"

describe("AnimationEditor", () => {
  it("only offers looping where students get it", () => {
    const { rerender } = render(<AnimationEditor content={{ url: "https://example.com/a.json" }} onChange={vi.fn()} />)
    expect(screen.getByText("Play again and again")).toBeInTheDocument()
    rerender(<AnimationEditor content={{ url: "https://example.com/a.gif" }} onChange={vi.fn()} />)
    expect(screen.queryByText("Play again and again")).toBeNull()
  })

  it("works out the format from the address", () => {
    const onChange = vi.fn()
    render(<AnimationEditor content={{}} onChange={onChange} />)
    fireEvent.change(screen.getByPlaceholderText("https://"), { target: { value: "https://example.com/a.svg" } })
    expect(onChange).toHaveBeenCalledWith("format", "svg")
  })
})
