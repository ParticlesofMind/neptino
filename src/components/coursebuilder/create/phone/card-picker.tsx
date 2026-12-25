"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { LAYOUT_DEFS, type LayoutKind } from "../cards/card-types/LayoutCard"
import { CreateAtlasSidebar } from "../sidebar/create-atlas-sidebar"
import { LIBRARY_ITEMS } from "../sidebar/files-browser-data"
import { SUBGROUPS } from "../sidebar/make-panel-data"
import { useCourseStore } from "../store/courseStore"
import { useMakeLibraryStore } from "../store/makeLibraryStore"
import type { CardId, CardType } from "../types"
import { getSampleCardContent } from "../utils/cardDefaults"
import {
  findTask,
  layoutSlots,
  slotTakesType,
  type CardSource,
  type PlacementTarget,
} from "../utils/lesson-placement"
import { CardRow } from "./card-row"

type Tab = "mine" | "ready" | "atlas"

const TABS: Array<{ value: Tab; label: string }> = [
  { value: "mine", label: "My cards" },
  { value: "ready", label: "Ready-made" },
  { value: "atlas", label: "Atlas" },
]

/** Full-screen list of cards to put in one spot of the lesson. */
export function CardPicker({
  target,
  label,
  onPick,
  onMakeNew,
  onClose,
}: {
  target: PlacementTarget
  label: string
  onPick: (source: CardSource) => void
  onMakeNew: () => void
  onClose: () => void
}) {
  const mine = useMakeLibraryStore((s) => s.cards)
  const removeMine = useMakeLibraryStore((s) => s.removeCard)
  const inSlot = target.kind === "slot"
  const [tab, setTab] = useState<Tab>(mine.length > 0 || inSlot ? "mine" : "ready")
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const matches = (...values: string[]) => values.some((value) => value.toLowerCase().includes(query))

  const slot = useCourseStore((s) => {
    if (target.kind !== "slot") return undefined
    const session = s.sessions.find((entry) => entry.id === target.sessionId)
    const layout = findTask(session, target.taskId)?.droppedCards.find((card) => card.id === target.layoutCardId)
    return layout ? layoutSlots(layout.cardType)[target.slotIndex] : undefined
  })
  const fits = (type: CardType) => !slot || slotTakesType(slot, type)
  const usable = mine.filter((card) => fits(card.cardType))
  const visibleMine = usable.filter((card) => matches(card.title, card.cardType))

  return (
    <Dialog open onClose={onClose} title={`Add to ${label}`} footer={<Button variant="outline" onClick={onClose}>Cancel</Button>}>
      <Button variant="outline" size="lg" onClick={onMakeNew} className="mb-4 w-full">
        <Plus size={18} aria-hidden />
        Make a new card
      </Button>
      <Segmented
        label="Where to look"
        value={tab}
        // Ready-made cards are layouts, and a layout cannot go inside another one.
        options={inSlot ? TABS.filter((entry) => entry.value !== "ready") : TABS}
        onChange={setTab}
        className="mb-3"
      />
      {tab === "atlas" ? (
        <div className="-mx-5 h-[60dvh] border-t border-border"><CreateAtlasSidebar /></div>
      ) : (
        <Input type="search" aria-label="Search cards" placeholder="Search" value={search} onChange={(event) => setSearch(event.target.value)} />
      )}

      {tab === "mine" && (
        <div className="-mx-2 mt-2 divide-y divide-border">
          {visibleMine.map((card) => (
            <div key={card.id} className="flex items-center">
              <CardRow
                type={card.cardType}
                title={card.title}
                trailing={null}
                className="min-w-0 flex-1"
                onClick={() => onPick({ cardId: card.id as CardId, cardType: card.cardType, title: card.title, content: card.content })}
              />
              <button
                type="button"
                aria-label={`Delete ${card.title} from My cards`}
                onClick={() => removeMine(card.id)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-destructive/10 active:text-destructive focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Trash2 size={18} aria-hidden />
              </button>
            </div>
          ))}
          {visibleMine.length === 0 && (
            <p className="px-2 py-8 text-center text-[15px] leading-relaxed text-muted-foreground">
              {query && usable.length > 0
                ? "No card matches that search."
                : mine.length > 0 ? "None of your cards fit this spot. Make a new one." : "You have not made any cards yet."}
            </p>
          )}
        </div>
      )}

      {tab === "ready" && SUBGROUPS.compositions.map((group) => {
        const items = LIBRARY_ITEMS.filter((item) => item.subgroup === group.id && matches(item.title, item.description))
        if (items.length === 0) return null
        return (
          <section key={group.id} className="mt-5">
            <h3 className="text-[15px] font-semibold">{group.label}</h3>
            <div className="-mx-2 mt-1 divide-y divide-border">
              {items.map((item) => (
                <CardRow
                  key={item.id}
                  type={item.cardType}
                  title={item.title}
                  detail={item.description}
                  trailing={null}
                  onClick={() => onPick({
                    cardId: item.id,
                    cardType: item.cardType,
                    title: item.title,
                    content: item.content ?? getSampleCardContent(item.cardType, item.title),
                  })}
                />
              ))}
            </div>
          </section>
        )
      })}
    </Dialog>
  )
}

/** Shown when a card needs a layout to sit in. Each choice is a small drawing of the layout. */
export function LayoutPicker({
  source,
  onPick,
  onClose,
}: {
  source: CardSource
  onPick: (layoutType: CardType, title: string) => void
  onClose: () => void
}) {
  const kinds = (Object.keys(LAYOUT_DEFS) as LayoutKind[])
    .filter((kind) => LAYOUT_DEFS[kind].slots.some((slot) => slotTakesType(slot, source.cardType)))
  return (
    <Dialog open onClose={onClose} title="Choose a layout" footer={<Button variant="outline" onClick={onClose}>Cancel</Button>}>
      <p className="mb-4 text-[15px] leading-relaxed text-muted-foreground">
        Cards sit inside a layout. Pick one now, and fill its other spots whenever you like.
      </p>
      <div className="grid grid-cols-2 gap-3 pb-4 sm:grid-cols-3">
        {kinds.map((kind) => {
          const def = LAYOUT_DEFS[kind]
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onPick(`layout-${kind}` as CardType, def.label)}
              className="rounded-xl border border-border p-3 text-left transition-colors active:border-primary active:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span aria-hidden className="h-20 w-full" style={{ ...def.gridStyle, display: "grid", gap: 4, padding: 0, height: 80, minHeight: 0 }}>
                {def.slots.map((slot, index) => (
                  <span key={index} className="min-h-3 min-w-0 rounded bg-primary/15" style={{ gridArea: slot.gridArea }} />
                ))}
              </span>
              <span className="mt-2.5 block text-[15px] font-medium">{def.label}</span>
              <span className="block text-[13px] text-muted-foreground">{def.slots.length} spots</span>
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}
