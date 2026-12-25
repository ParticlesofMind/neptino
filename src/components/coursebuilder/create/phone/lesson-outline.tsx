"use client"

import { useMemo, useState } from "react"
import { Segmented } from "@/components/ui/segmented"
import type { CourseSession, DroppedCard } from "../types"
import {
  cardTitle,
  isLayoutType,
  layoutSlots,
  outlineLesson,
  slotCards,
  slotHasRoom,
  type LessonArea,
  type PlacementTarget,
} from "../utils/lesson-placement"
import { AddRow, CardRow, cardTypeLabel } from "./card-row"
import type { PlacedCard } from "./use-lesson-placement"

interface OutlineActions {
  onAdd: (target: PlacementTarget, label: string) => void
  onOpen: (placed: PlacedCard) => void
}

/** One lesson as a readable list. Every spot that can hold a card has its own Add button. */
export function LessonOutline({ session, ...actions }: { session: CourseSession } & OutlineActions) {
  const blocks = useMemo(() => outlineLesson(session), [session])
  const [blockKey, setBlockKey] = useState<string>("")
  const block = blocks.find((entry) => entry.key === blockKey) ?? blocks[0]

  if (!block) {
    return (
      <p className="px-5 py-10 text-center text-[15px] leading-relaxed text-muted-foreground">
        This template has no place for cards. Choose another template for the lesson in Setup.
      </p>
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      {blocks.length > 1 && (
        <Segmented
          label="Part of the lesson"
          value={block.key}
          options={blocks.map((entry) => ({ value: entry.key as string, label: entry.label }))}
          onChange={setBlockKey}
          className="mb-5"
        />
      )}
      {block.tasks.map((task, index) => {
        const previous = block.tasks[index - 1]
        const newTopic = task.topic && task.topic !== previous?.topic
        const newObjective = task.objective && (newTopic || task.objective !== previous?.objective)
        return (
          <section key={task.id} className="mb-7" aria-label={task.label || block.label}>
            {newTopic && <h2 className="mb-3 text-xl font-semibold leading-tight">{task.topic}</h2>}
            {newObjective && <p className="mb-1 text-[13px] leading-snug text-muted-foreground in-app:mb-5">{task.objective}</p>}
            {task.label && <h3 className="mb-2.5 text-[17px] font-semibold leading-snug">{task.label}</h3>}
            <div className="space-y-3">
              {task.areas.map((area) => <Area key={area.target.areaKind} area={area} task={task.label} {...actions} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Area({ area, task, onAdd, onOpen }: { area: LessonArea; task: string } & OutlineActions) {
  return (
    <div>
      <p className="mb-1.5 px-1 text-[13px] in-app:px-0 font-medium text-muted-foreground">{area.label}</p>
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background in-app:rounded-none in-app:border-x-0">
        {area.cards.map((card) => (
          <Placed key={card.id} placed={{ card, at: area.target }} onAdd={onAdd} onOpen={onOpen} />
        ))}
        <AddRow
          label="Add a card"
          name={`Add a card to ${area.label}${task ? `, ${task}` : ""}`}
          onClick={() => onAdd(area.target, area.label)}
        />
      </div>
    </div>
  )
}

function Placed({ placed, onAdd, onOpen }: { placed: PlacedCard } & OutlineActions) {
  const { card, at } = placed
  if (!isLayoutType(card.cardType)) return <Row placed={placed} onOpen={onOpen} />

  const title = cardTitle(card, cardTypeLabel(card.cardType))
  return (
    <div>
      <Row placed={placed} onOpen={onOpen} />
      <ul className="mb-2 ml-8 border-l border-border">
        {layoutSlots(card.cardType).map((slot, slotIndex) => {
          const target: PlacementTarget = { kind: "slot", sessionId: at.sessionId, taskId: at.taskId, layoutCardId: card.id, slotIndex }
          const cards = slotCards(card, slotIndex)
          return (
            <li key={slotIndex}>
              {cards.map((inner) => <Row key={inner.id} placed={{ card: inner, at: target }} place={slot.label} onOpen={onOpen} />)}
              {slotHasRoom(slot, cards.length) && (
                <AddRow label={`Add to ${slot.label.toLowerCase()}`} name={`Add a card to ${slot.label} of ${title}`} onClick={() => onAdd(target, slot.label)} />
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Row({ placed, place, onOpen }: { placed: PlacedCard; place?: string; onOpen: OutlineActions["onOpen"] }) {
  const { card } = placed
  const type = cardTypeLabel(card.cardType)
  const kind = isLayoutType(card.cardType) ? "Layout" : type
  return (
    <CardRow
      type={card.cardType}
      title={cardTitle(card, type)}
      detail={place ? `${kind}, ${place.toLowerCase()}` : kind}
      imageUrl={imageOf(card)}
      onClick={() => onOpen(placed)}
    />
  )
}

function imageOf(card: DroppedCard): string | undefined {
  return card.cardType === "image" && typeof card.content.url === "string" && card.content.url ? card.content.url : undefined
}
