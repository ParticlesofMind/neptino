"use client"

import { useState, type ReactNode } from "react"
import { ArrowDown, ArrowUp, CornerUpRight, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Sheet } from "@/components/ui/sheet"
import { Select } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { CardRenderer } from "../cards/CardRenderer"
import { EditorShell } from "../sidebar/editors/EditorShell"
import { EditorPaneSwitch, hasEditorPanes, type EditorPane } from "../sidebar/editors/editor-pane-switch"
import type { CourseSession } from "../types"
import {
  cardTitle,
  isLayoutType,
  layoutSlots,
  outlineLesson,
  slotCards,
  slotHasRoom,
  slotTakesType,
  type PlacementTarget,
} from "../utils/lesson-placement"
import { cardTypeLabel } from "./card-row"
import type { PlacedCard } from "./use-lesson-placement"

/** What a card looks like, and everything that can be done with it. */
export function PlacedCardSheet({
  placed,
  position,
  onClose,
  onEdit,
  onMove,
  onShift,
  onRemove,
}: {
  placed: PlacedCard
  /** Where the card is among the cards of its area. Null inside a layout. */
  position: { index: number; count: number } | null
  onClose: () => void
  onEdit: () => void
  onMove: () => void
  onShift: (by: -1 | 1) => void
  onRemove: () => void
}) {
  const { card } = placed
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose() }} title={cardTitle(card, cardTypeLabel(card.cardType))}>
      <div className="px-5">
        <div className="max-h-[42dvh] overflow-y-auto overscroll-contain rounded-xl bg-surface p-3">
          <CardRenderer card={card} mode="preview" draggable={false} className="mx-auto max-w-full" />
        </div>
        <div className="mt-3 divide-y divide-border">
          {!isLayoutType(card.cardType) && <Action icon={<Pencil size={18} />} onClick={onEdit}>Edit</Action>}
          {position && position.index > 0 && <Action icon={<ArrowUp size={18} />} onClick={() => onShift(-1)}>Move up</Action>}
          {position && position.index < position.count - 1 && <Action icon={<ArrowDown size={18} />} onClick={() => onShift(1)}>Move down</Action>}
          <Action icon={<CornerUpRight size={18} />} onClick={onMove}>Move to another place</Action>
          <Action icon={<Trash2 size={18} />} onClick={onRemove} destructive>Remove from lesson</Action>
        </div>
      </div>
    </Sheet>
  )
}

function Action({ icon, onClick, destructive, children }: { icon: ReactNode; onClick: () => void; destructive?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-13 w-full items-center gap-3 px-1 text-left font-sans text-base font-medium active:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary",
        destructive && "text-destructive",
      )}
    >
      <span aria-hidden>{icon}</span>
      {children}
    </button>
  )
}

/** Edits a placed card with the same editor that makes new ones. */
export function PlacedCardEditor({ placed, onSave, onClose }: { placed: PlacedCard; onSave: (content: Record<string, unknown>) => void; onClose: () => void }) {
  const { card } = placed
  const [content, setContent] = useState(card.content)
  const [pane, setPane] = useState<EditorPane>("content")
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit ${cardTypeLabel(card.cardType).toLowerCase()}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(content)}>Save</Button>
        </>
      }
    >
      <div className="-mx-5 flex h-full min-h-[60dvh] flex-col">
        {hasEditorPanes(card.cardType) && <EditorPaneSwitch pane={pane} onChange={setPane} />}
        <div className="min-h-0 flex-1">
          <EditorShell
            cardType={card.cardType}
            content={content}
            onChange={(key, value) => setContent((current) => ({ ...current, [key]: value }))}
            phonePane={pane}
          />
        </div>
      </div>
    </Dialog>
  )
}

const samePlace = (a: PlacementTarget, b: PlacementTarget) =>
  a.taskId === b.taskId && (
    a.kind === "area" && b.kind === "area" ? a.areaKind === b.areaKind && a.blockKey === b.blockKey
    : a.kind === "slot" && b.kind === "slot" && a.layoutCardId === b.layoutCardId && a.slotIndex === b.slotIndex
  )

/** Every place the card can move to, one lesson at a time. */
export function MoveCardDialog({
  placed,
  sessions,
  onMove,
  onClose,
}: {
  placed: PlacedCard
  sessions: CourseSession[]
  onMove: (target: PlacementTarget) => void
  onClose: () => void
}) {
  const { card, at } = placed
  const [sessionId, setSessionId] = useState<string>(at.sessionId)
  const session = sessions.find((entry) => entry.id === sessionId) ?? sessions[0]

  return (
    <Dialog open onClose={onClose} title="Move to" footer={<Button variant="outline" onClick={onClose}>Cancel</Button>}>
      {sessions.length > 1 && (
        <Select aria-label="Lesson" value={session.id} onChange={(event) => setSessionId(event.target.value)}>
          {sessions.map((entry) => <option key={entry.id} value={entry.id}>{entry.order}. {entry.title}</option>)}
        </Select>
      )}
      {outlineLesson(session).map((block) => (
        <section key={block.key} className="mt-5">
          <h3 className="text-[17px] font-semibold">{block.label}</h3>
          {block.tasks.map((task) => (
            <div key={task.id} className="mt-2">
              {task.label && <p className="text-[13px] text-muted-foreground">{task.label}</p>}
              <div className="divide-y divide-border">
                {task.areas.map((area) => (
                  <div key={area.target.areaKind}>
                    <Place label={area.label} here={samePlace(area.target, at)} onClick={() => onMove(area.target)} />
                    {area.cards.filter((layout) => isLayoutType(layout.cardType) && layout.id !== card.id).flatMap((layout) =>
                      layoutSlots(layout.cardType).map((slot, slotIndex) => {
                        const target: PlacementTarget = { kind: "slot", sessionId: session.id, taskId: task.id, layoutCardId: layout.id, slotIndex }
                        const here = samePlace(target, at)
                        if (!here && (!slotTakesType(slot, card.cardType) || !slotHasRoom(slot, slotCards(layout, slotIndex).length))) return null
                        return (
                          <Place
                            key={`${layout.id}-${slotIndex}`}
                            label={`${cardTitle(layout, cardTypeLabel(layout.cardType))}: ${slot.label.toLowerCase()}`}
                            here={here}
                            nested
                            onClick={() => onMove(target)}
                          />
                        )
                      }),
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </Dialog>
  )
}

function Place({ label, here, nested, onClick }: { label: string; here: boolean; nested?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={here}
      onClick={onClick}
      className={cn(
        "flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-base active:bg-muted/60 disabled:text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary",
        nested && "pl-5",
      )}
    >
      {label}
      {here && <span className="text-[13px]">Here now</span>}
    </button>
  )
}
