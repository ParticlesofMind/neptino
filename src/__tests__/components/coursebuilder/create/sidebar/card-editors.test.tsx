import { useState } from "react"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ImageSpots } from "@/components/coursebuilder/create/sidebar/editors/image-spots"
import { MapEditorInner } from "@/components/coursebuilder/create/sidebar/editors/map-editor-inner"
import { RichSimEditor, formulaName } from "@/components/coursebuilder/create/sidebar/editors/RichSimEditor"
import { TimelineEditor } from "@/components/coursebuilder/create/sidebar/editors/TimelineEditor"

vi.mock("@/components/coursebuilder/create/cards/card-types/leaflet-map-view", () => ({ LeafletMapView: () => null }))
vi.mock("@/components/coursebuilder/create/sidebar/editors/generic-editor-preview", () => ({ GenericEditorPreview: () => null }))
vi.mock("@/components/lesson-cards", () => ({ SimulationView: () => null }))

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

const type = (group: string, field: RegExp, value: string) =>
  fireEvent.change(within(screen.getByRole("group", { name: group })).getByRole("textbox", { name: field }), { target: { value } })

describe("card editors keep what they don't know", () => {
  it("on the places of a map", () => {
    const content = edit(MapEditorInner, { cells: [1], points: [{ label: "London", lat: 51.5, lng: -0.1, note: "keep" }, { label: "Kent", lat: 51, lng: 0.5 }] })
    type("Place 1", /^Name/, "Southwark")
    type("Place 1", /What happened here/, "Playhouses")
    fireEvent.click(screen.getByRole("switch", { name: "Join the places with a line" }))
    expect(content()).toMatchObject({ cells: [1], route: true, points: [{ label: "Southwark", lat: 51.5, lng: -0.1, note: "keep", description: "Playhouses" }, { label: "Kent" }] })
  })

  it("on the events of a timeline", () => {
    const content = edit(TimelineEditor, { events: [{ date: "1599", label: "Globe", color: "red" }] })
    type("Event 1", /Picture address/, "https://example.com/globe.jpg")
    type("Event 1", /What the picture shows/, "The Globe")
    expect(content().events).toEqual([{ date: "1599", label: "Globe", color: "red", image: "https://example.com/globe.jpg", alt: "The Globe" }])
  })
})

it("removes an item and puts it back where it was", () => {
  const content = edit(TimelineEditor, { events: [{ label: "a" }, { label: "b" }, { label: "c" }] })
  fireEvent.click(screen.getByRole("button", { name: "Remove event 2" }))
  expect(content().events).toEqual([{ label: "a" }, { label: "c" }])
  fireEvent.click(screen.getByRole("button", { name: "Undo remove" }))
  expect(content().events).toEqual([{ label: "a" }, { label: "b" }, { label: "c" }])
  fireEvent.click(screen.getByRole("button", { name: "Move event 3 up" }))
  expect(content().events).toEqual([{ label: "a" }, { label: "c" }, { label: "b" }])
})

it("puts a spot where the picture is tapped, as percentages", () => {
  const onChange = vi.fn()
  render(<ImageSpots url="/x.png" value={[]} onChange={onChange} />)
  const picture = screen.getByRole("img")
  picture.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 200 }) as DOMRect
  fireEvent.click(picture, { clientX: 200, clientY: 150 })
  expect(onChange).toHaveBeenCalledWith([{ x: 25, y: 50, label: "", description: "" }])
})

describe("simulation editor", () => {
  it("renames a slider in every formula that uses it", () => {
    const content = edit(RichSimEditor, {
      variables: [{ id: "price", label: "Price", min: 0, max: 5, value: 1, step: 1 }],
      results: [{ id: "takings", label: "Takings", formula: "price * 10 + price_list" }],
      challenges: [{ text: "", formula: "price > 2" }],
      graph: { x: "price", y: "takings" },
    })
    type("Slider 1", /^Name/, "Ticket price")
    expect(content()).toMatchObject({
      variables: [{ id: "ticket_price", label: "Ticket price" }],
      results: [{ formula: "ticket_price * 10 + price_list" }],
      challenges: [{ formula: "ticket_price > 2" }],
      graph: { x: "ticket_price", y: "takings" },
    })
  })

  it("makes names formulas can use", () => {
    expect(formulaName("Prix d'entrée", [])).toBe("prix_d_entree")
    expect(formulaName("2nd price", [])).toBe("value_2nd_price")
    expect(formulaName("", ["value"])).toBe("value_2")
  })
})
