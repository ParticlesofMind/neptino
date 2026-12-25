import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { useLessonPlacement } from "@/components/coursebuilder/create/phone/use-lesson-placement"
import { useCourseStore } from "@/components/coursebuilder/create/store/courseStore"
import type { CardId, CardType, CourseId, CourseSession, DroppedCard, SessionId } from "@/components/coursebuilder/create/types"
import {
  findOpenSlot,
  needsLayout,
  orderBetween,
  outlineLesson,
  type AreaTarget,
  type CardSource,
} from "@/components/coursebuilder/create/utils/lesson-placement"

const SESSION = "s1" as SessionId

function session(): CourseSession {
  const task = (id: string) => ({ id, objectiveId: "o1", label: id, order: 0, droppedCards: [] })
  return {
    id: SESSION,
    courseId: "c1" as CourseId,
    order: 1,
    title: "Tides",
    canvases: [],
    templateType: "lesson",
    topics: [{ id: "t1", sessionId: SESSION, label: "Shore", order: 0, objectives: [{ id: "o1", topicId: "t1", label: "Zones", order: 0, tasks: [task("k1"), task("k2")] }] }],
  } as unknown as CourseSession
}

const current = () => useCourseStore.getState().sessions[0]
const cardsOf = (task: string): DroppedCard[] =>
  current().topics[0].objectives[0].tasks.find((entry) => entry.id === task)!.droppedCards
const area = (task = "k1", blockKey: AreaTarget["blockKey"] = "content"): AreaTarget => {
  const block = outlineLesson(current()).find((entry) => entry.key === blockKey)!
  return block.tasks.find((entry) => entry.id === task)!.areas[0].target
}
const source = (cardType: string, title = cardType, content: Record<string, unknown> = {}): CardSource =>
  ({ cardId: `lib-${title}` as CardId, cardType: cardType as CardType, title, content: { title, ...content } })

beforeEach(() => useCourseStore.setState({ sessions: [session()], activeSessionId: SESSION }))

describe("placing cards by tap", () => {
  const setup = () => renderHook(() => useLessonPlacement()).result.current

  it("asks for a layout before a first plain card, then puts the card inside it", () => {
    const placement = setup()
    let placed = true
    act(() => { placed = placement.add(source("text"), area()) })
    expect(placed).toBe(false)
    expect(cardsOf("k1")).toHaveLength(0)

    act(() => placement.addInLayout(source("text"), area(), "layout-split", "Split"))
    const [layout] = cardsOf("k1")
    expect(layout.cardType).toBe("layout-split")
    expect((layout.content.slots as Record<string, DroppedCard[]>)[0][0].cardType).toBe("text")
  })

  it("fills the open spot of a layout already in the area", () => {
    const placement = setup()
    act(() => {
      placement.addInLayout(source("text", "one"), area(), "layout-split", "Split")
      placement.add(source("image", "two"), area())
    })
    const [layout] = cardsOf("k1")
    expect(cardsOf("k1")).toHaveLength(1)
    expect((layout.content.slots as Record<string, DroppedCard[]>)[1][0].content.title).toBe("two")
  })

  it("moves a card out of a layout to another task and keeps its content", () => {
    const placement = setup()
    act(() => placement.addInLayout(source("text", "one"), area(), "layout-split", "Split"))
    const layout = cardsOf("k1")[0]
    const inner = (layout.content.slots as Record<string, DroppedCard[]>)[0][0]
    act(() => placement.move(
      { card: inner, at: { kind: "slot", sessionId: SESSION, taskId: layout.taskId, layoutCardId: layout.id, slotIndex: 0 } },
      area("k2", "assignment"),
    ))
    expect((cardsOf("k1")[0].content.slots as Record<string, DroppedCard[]>)[0]).toEqual([])
    expect(cardsOf("k2")[0]).toMatchObject({ id: inner.id, blockKey: "assignment", taskId: "k2", content: { title: "one" } })
  })

  it("reorders, removes and restores in place", () => {
    const placement = setup()
    act(() => {
      for (const title of ["a", "b", "c"]) placement.add(source("layout-split", title), area())
    })
    const titles = () => cardsOf("k1").map((card) => card.content.title)
    expect(titles()).toEqual(["a", "b", "c"])
    act(() => placement.shift({ card: cardsOf("k1")[2], at: area() }, -1))
    expect(titles()).toEqual(["a", "c", "b"])
    act(() => placement.shift({ card: cardsOf("k1")[0], at: area() }, 1))
    expect(titles()).toEqual(["c", "a", "b"])

    const removed = { card: cardsOf("k1")[1], at: area() }
    act(() => placement.remove(removed))
    expect(titles()).toEqual(["c", "b"])
    act(() => placement.restore(removed))
    expect(titles()).toEqual(["c", "a", "b"])
  })

  it("gives each copy of a ready-made layout its own inner cards", () => {
    const placement = setup()
    const ready = source("layout-split", "Ready", { slots: { 0: [{ id: "shared", cardType: "text", content: { title: "in" } }] } })
    act(() => { placement.add(ready, area()); placement.add(ready, area()) })
    const ids = cardsOf("k1").map((card) => (card.content.slots as Record<string, DroppedCard[]>)[0][0].id)
    expect(new Set(ids).size).toBe(2)
    expect(ids).not.toContain("shared")
  })

  it("saves edits to a card inside a layout", () => {
    const placement = setup()
    act(() => placement.addInLayout(source("text", "one"), area(), "layout-split", "Split"))
    const layout = cardsOf("k1")[0]
    const inner = (layout.content.slots as Record<string, DroppedCard[]>)[0][0]
    act(() => placement.edit(
      { card: inner, at: { kind: "slot", sessionId: SESSION, taskId: layout.taskId, layoutCardId: layout.id, slotIndex: 0 } },
      { title: "renamed" },
    ))
    expect((cardsOf("k1")[0].content.slots as Record<string, DroppedCard[]>)[0][0].content.title).toBe("renamed")
  })
})

describe("placement rules", () => {
  it("never puts a layout inside a layout, or a type into a slot that refuses it", () => {
    const card = (cardType: string) => ({ cardType, content: {} }) as unknown as DroppedCard
    expect(findOpenSlot(card("layout-split"), "layout-stack")).toBe(-1)
    expect(findOpenSlot(card("layout-comparison"), "image")).toBe(2)
    expect(findOpenSlot(card("layout-hero"), "chart")).toBe(-1)
  })

  it("only insists on a layout while the task has no plain card", () => {
    const task = (...types: string[]) => ({ droppedCards: types.map((cardType) => ({ cardType })) as DroppedCard[] })
    expect(needsLayout(task(), "text")).toBe(true)
    expect(needsLayout(task("layout-split"), "text")).toBe(true)
    expect(needsLayout(task("layout-split", "text"), "image")).toBe(false)
    expect(needsLayout(task(), "layout-split")).toBe(false)
  })

  it("orders between neighbours", () => {
    expect(orderBetween(1, 2)).toBe(1.5)
    expect(orderBetween(4)).toBe(5)
    expect(orderBetween(undefined, 4)).toBe(3)
    expect(orderBetween()).toBeNull()
  })
})
