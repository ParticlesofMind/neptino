"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, ChevronDown, GitFork, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { readString } from "@/lib/student-work/card-content"
import type { Ask } from "@/lib/student-work/scene"
import { cn } from "@/lib/utils"
import { isLine, newDecision, type Item } from "./card-text"
import { DecisionFields } from "./decision-fields"
import { StudioSelect, StudioTextarea } from "./studio-primitives"

/** The scene in order. One step is open at a time, so a long scene stays readable on a phone. */
export function SceneScriptList({ steps, cast, earlier, onChange }: {
  steps: Item[]
  cast: Item[]
  earlier: Ask[]
  onChange: (steps: Item[]) => void
}) {
  const [open, setOpen] = useState<number | null>(null)
  const [removed, setRemoved] = useState<{ step: Item; index: number } | null>(null)
  const spoken = steps.map((step) => readString(step.text)).join("\n")
  const nameOf = (id: string) => readString(cast.find((person) => person.id === id)?.name) || "Someone"

  function insert(step: Item, index: number) {
    setRemoved(null)
    onChange(steps.toSpliced(index, 0, step))
    setOpen(index)
  }

  function move(index: number, by: number) {
    onChange(steps.toSpliced(index, 1).toSpliced(index + by, 0, steps[index]!))
    setOpen(index + by)
  }

  /** The other person usually speaks next. */
  function newLine(index: number): Item {
    const before = steps.slice(0, index).findLast(isLine)
    const next = cast.find((person) => person.id !== before?.say) ?? cast[0]
    return { say: next?.id ?? "", text: "" }
  }

  const addButtons = (index: number) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => insert(newDecision(), index)}><Plus aria-hidden className="h-4 w-4" /> Decision</Button>
      <Button variant="outline" onClick={() => insert(newLine(index), index)}><Plus aria-hidden className="h-4 w-4" /> Line</Button>
    </div>
  )

  return (
    <div className="space-y-3">
      {steps.length > 0 && (
        <ol className="overflow-hidden rounded-xl border border-border bg-background">
          {steps.map((step, index) => {
            const line = isLine(step)
            const isOpen = open === index
            const heading = line ? nameOf(readString(step.say)) : "Decision"
            const text = readString(line ? step.text : step.question)
            return (
              <li key={index} className={cn("border-b border-border last:border-b-0", !line && "bg-accent/60")}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : index)}
                  className="flex min-h-12 w-full cursor-pointer items-start gap-3 px-4 py-2.5 text-left hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("flex items-center gap-1.5 text-[13px] font-semibold", line ? "text-muted-foreground" : "text-accent-foreground")}>
                      {!line && <GitFork aria-hidden className="h-3.5 w-3.5" />}{heading}
                    </span>
                    {!isOpen && <span className="mt-0.5 line-clamp-2 block text-[15px] leading-snug [overflow-wrap:anywhere]">{text || (line ? "Empty line" : "No question yet")}</span>}
                  </span>
                  <ChevronDown aria-hidden className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <div role="group" aria-label={line ? `Line ${index + 1}` : `Decision at ${index + 1}`} className="space-y-4 px-4 pb-4">
                    {line ? (
                      <>
                        <StudioSelect label="Who speaks" value={readString(step.say)} onChange={(event) => onChange(steps.with(index, { ...step, say: event.target.value }))}>
                          {cast.map((person, at) => <option key={readString(person.id)} value={readString(person.id)}>{readString(person.name) || `Character ${at + 1}`}</option>)}
                        </StudioSelect>
                        <StudioTextarea label="Line" rows={4} value={text} onChange={(event) => onChange(steps.with(index, { ...step, text: event.target.value }))} />
                      </>
                    ) : (
                      <DecisionFields step={step} earlier={earlier} spoken={spoken} update={(changes) => onChange(steps.with(index, { ...step, ...changes }))} />
                    )}
                    <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                      <Button variant="ghost" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp aria-hidden className="h-4 w-4" /> Earlier</Button>
                      <Button variant="ghost" disabled={index === steps.length - 1} onClick={() => move(index, 1)}><ArrowDown aria-hidden className="h-4 w-4" /> Later</Button>
                      <Button variant="ghost" onClick={() => { setRemoved({ step, index }); setOpen(null); onChange(steps.toSpliced(index, 1)) }}><Trash2 aria-hidden className="h-4 w-4" /> Remove</Button>
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-medium">Add after this</p>
                      {addButtons(index + 1)}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {removed && (
        <Button variant="ghost" onClick={() => { onChange(steps.toSpliced(removed.index, 0, removed.step)); setRemoved(null) }}>Undo remove</Button>
      )}
      {open === null && addButtons(steps.length)}
    </div>
  )
}
