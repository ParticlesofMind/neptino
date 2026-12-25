"use client"

import { useCallback } from "react"
import { useCourseStore } from "../store/courseStore"
import type { CardId, CardType, DroppedCard } from "../types"
import {
  buildDroppedCard,
  findOpenSlot,
  findTask,
  needsLayout,
  orderBetween,
  type AreaTarget,
  type CardSource,
  type PlacementTarget,
} from "../utils/lesson-placement"

/** A card on the lesson and the place it sits in. */
export interface PlacedCard {
  card: DroppedCard
  at: PlacementTarget
}

function areaCards(target: AreaTarget): DroppedCard[] {
  const session = useCourseStore.getState().sessions.find((entry) => entry.id === target.sessionId)
  return (findTask(session, target.taskId)?.droppedCards ?? [])
    .filter((card) => card.areaKind === target.areaKind && (!card.blockKey || card.blockKey === target.blockKey))
    .sort((a, b) => a.order - b.order)
}

/** Every way to change a lesson's cards by tapping. Reads the store when called, so callers never hold stale cards. */
export function useLessonPlacement() {
  const addDroppedCard = useCourseStore((s) => s.addDroppedCard)
  const removeDroppedCard = useCourseStore((s) => s.removeDroppedCard)
  const updateDroppedCard = useCourseStore((s) => s.updateDroppedCard)
  const addCardToLayoutSlot = useCourseStore((s) => s.addCardToLayoutSlot)
  const removeCardFromLayoutSlot = useCourseStore((s) => s.removeCardFromLayoutSlot)

  const put = useCallback(({ card, at }: PlacedCard) => {
    if (at.kind === "slot") addCardToLayoutSlot(at.sessionId, at.taskId, at.layoutCardId, at.slotIndex, card)
    else addDroppedCard(at.sessionId, at.taskId, card)
  }, [addCardToLayoutSlot, addDroppedCard])

  const remove = useCallback(({ card, at }: PlacedCard) => {
    if (at.kind === "slot") removeCardFromLayoutSlot(at.sessionId, at.taskId, at.layoutCardId, at.slotIndex, card.id)
    else removeDroppedCard(at.sessionId, at.taskId, card.id)
  }, [removeCardFromLayoutSlot, removeDroppedCard])

  /** Returns false when the card needs a layout first. Nothing is placed in that case. */
  const add = useCallback((source: CardSource, target: PlacementTarget): boolean => {
    const putInSlot = (slot: PlacementTarget) => {
      put({ card: buildDroppedCard(source, slot, Date.now()), at: slot })
      return true
    }
    if (target.kind === "slot") return putInSlot(target)
    const existing = areaCards(target)
    const session = useCourseStore.getState().sessions.find((entry) => entry.id === target.sessionId)
    const task = findTask(session, target.taskId) ?? { droppedCards: [] }
    if (needsLayout(task, source.cardType)) {
      const layout = existing.find((card) => findOpenSlot(card, source.cardType) >= 0)
      if (!layout) return false
      return putInSlot({
        kind: "slot",
        sessionId: target.sessionId,
        taskId: target.taskId,
        layoutCardId: layout.id,
        slotIndex: findOpenSlot(layout, source.cardType),
      })
    }
    put({ card: buildDroppedCard(source, target, orderBetween(existing.at(-1)?.order) ?? Date.now()), at: target })
    return true
  }, [put])

  /** Places a new layout with the card already in the slot that suits it best. */
  const addInLayout = useCallback((source: CardSource, target: AreaTarget, layoutType: CardType, title: string) => {
    const layout = buildDroppedCard(
      { cardId: `layout-${crypto.randomUUID()}` as CardId, cardType: layoutType, content: { title, slots: {} } },
      target,
      orderBetween(areaCards(target).at(-1)?.order) ?? Date.now(),
    )
    const slotIndex = findOpenSlot(layout, source.cardType)
    if (slotIndex < 0) return
    const inner = buildDroppedCard(source, { ...target, kind: "slot", layoutCardId: layout.id, slotIndex }, Date.now())
    put({ card: { ...layout, content: { ...layout.content, slots: { [slotIndex]: [inner] } } }, at: target })
  }, [put])

  const move = useCallback((placed: PlacedCard, target: PlacementTarget) => {
    const last = target.kind === "area" ? areaCards(target).at(-1)?.order : undefined
    remove(placed)
    put({ card: buildDroppedCard(placed.card, target, orderBetween(last) ?? Date.now(), placed.card.id), at: target })
  }, [put, remove])

  const shift = useCallback(({ card, at }: PlacedCard, by: -1 | 1) => {
    if (at.kind !== "area") return
    const others = areaCards(at)
    const index = others.findIndex((entry) => entry.id === card.id)
    const neighbour = others[index + by]
    if (!neighbour) return
    const beyond = others[index + 2 * by]
    const order = by < 0
      ? orderBetween(beyond?.order, neighbour.order)
      : orderBetween(neighbour.order, beyond?.order)
    if (order !== null) updateDroppedCard(at.sessionId, at.taskId, card.id, { order })
  }, [updateDroppedCard])

  const edit = useCallback(({ card, at }: PlacedCard, content: Record<string, unknown>) => {
    updateDroppedCard(at.sessionId, at.taskId, card.id, { content })
  }, [updateDroppedCard])

  return { add, addInLayout, move, shift, remove, restore: put, edit }
}
