"use client"

import { useState, type ReactNode } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type Item = Record<string, unknown>

const ICON_BUTTON = "flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-30 pointer-coarse:h-11 pointer-coarse:w-11"

/** An ordered list of things in a card. Fields the editor doesn't know about stay on each item. */
export function ItemList({ noun, items, onChange, create, children, empty }: {
  /** "place", "event": used for the buttons and numbering. */
  noun: string
  items: Item[]
  onChange: (items: Item[]) => void
  create: () => Item
  children: (item: Item, update: (changes: Item) => void, index: number) => ReactNode
  empty?: string
}) {
  const [removed, setRemoved] = useState<{ item: Item; index: number } | null>(null)
  const name = noun.charAt(0).toUpperCase() + noun.slice(1)

  function move(index: number, by: number) {
    const next = [...items]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item)
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {items.length === 0 && empty && <p className="font-sans text-sm text-muted-foreground">{empty}</p>}
      {items.map((item, index) => (
        <div key={index} role="group" aria-label={`${name} ${index + 1}`} className="rounded-xl border border-border bg-background">
          <div className="flex items-center border-b border-border py-1 pl-4 pr-1">
            <p className="flex-1 font-sans text-sm font-semibold">{name} {index + 1}</p>
            <button type="button" aria-label={`Move ${noun} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)} className={ICON_BUTTON}><ArrowUp aria-hidden className="h-4 w-4" /></button>
            <button type="button" aria-label={`Move ${noun} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)} className={ICON_BUTTON}><ArrowDown aria-hidden className="h-4 w-4" /></button>
            <button
              type="button"
              aria-label={`Remove ${noun} ${index + 1}`}
              onClick={() => {
                setRemoved({ item, index })
                onChange(items.filter((_, at) => at !== index))
              }}
              className={ICON_BUTTON}
            >
              <Trash2 aria-hidden className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4">
            {children(item, (changes) => onChange(items.map((current, at) => (at === index ? { ...current, ...changes } : current))), index)}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => { setRemoved(null); onChange([...items, create()]) }}>
          <Plus aria-hidden className="h-4 w-4" /> Add {noun}
        </Button>
        {removed && (
          <Button variant="ghost" onClick={() => { onChange(items.toSpliced(removed.index, 0, removed.item)); setRemoved(null) }}>
            Undo remove
          </Button>
        )}
      </div>
    </div>
  )
}
