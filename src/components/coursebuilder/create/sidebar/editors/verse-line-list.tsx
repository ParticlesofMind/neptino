"use client"

import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Select, Textarea } from "@/components/ui/input"
import { readString } from "@/lib/student-work/card-content"
import type { Item } from "./card-text"

/** The lines of a poem, each with its rhyme letter, or with its beat. */
export function VerseLineList({ lines, listenFor, onChange, onRemove }: {
  lines: Item[]
  listenFor: "rhyme" | "beat"
  onChange: (lines: Item[]) => void
  onRemove: (index: number) => void
}) {
  const used = lines.map((line) => readString(line.rhyme))
  const last = Math.max(64, ...used.map((letter) => letter.charCodeAt(0) || 0))
  const letters = Array.from({ length: Math.min(26, last - 63) }, (_, index) => String.fromCharCode(65 + index))
  return (
    <div className="space-y-2">
      <ol className={listenFor === "beat" ? "space-y-6" : "space-y-2"}>
        {lines.map((line, index) => {
          const update = (changes: Item) => onChange(lines.with(index, { ...line, ...changes }))
          const rhyme = readString(line.rhyme)
          return (
            <li key={index} role="group" aria-label={`Line ${index + 1}`} className="space-y-1.5">
              <div className="flex items-start gap-1.5">
              {listenFor === "rhyme" && <Select aria-label="Rhyme" className="w-[4.5rem] shrink-0" value={rhyme} onChange={(event) => update({ rhyme: event.target.value })}>
                <option value="">None</option>
                {[...new Set([...letters, ...(rhyme ? [rhyme] : [])])].map((letter) => <option key={letter} value={letter}>{letter}</option>)}
              </Select>}
              {/* A long line wraps, so the word that rhymes stays in sight on a phone. */}
              <Textarea aria-label="Words" rows={1} className="min-h-0 min-w-0 flex-1 resize-none [field-sizing:content] max-sm:min-h-[4.25rem]" value={readString(line.text)} onChange={(event) => update({ text: event.target.value.replace(/\n/g, " ") })} />
              <button
                type="button"
                aria-label={`Remove line ${index + 1}`}
                onClick={() => onRemove(index)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:h-11 pointer-coarse:w-11"
              >
                <Trash2 aria-hidden className="h-4 w-4" />
              </button>
              </div>
              {listenFor === "beat" && (
                <>
                  <Input aria-label="Beat" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="but SOFT what LIGHT through YON-der" value={readString(line.beat)} onChange={(event) => update({ beat: event.target.value })} />
                  <Textarea aria-label="What students learn from it" rows={2} placeholder="What students learn from it" value={readString(line.note)} onChange={(event) => update({ note: event.target.value })} />
                </>
              )}
            </li>
          )
        })}
      </ol>
      <Button variant="outline" onClick={() => onChange([...lines, { by: readString(lines.at(-1)?.by), text: "", rhyme: "" }])}><Plus aria-hidden className="h-4 w-4" /> Add line</Button>
    </div>
  )
}
