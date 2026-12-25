"use client"

import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { Textarea } from "@/components/ui/input"
import type { DraftKind } from "@/lib/card-draft/draft"
import { DraftWithAi } from "./draft-with-ai"
import { StudioSection } from "./studio-primitives"
import type { EditorProps } from "./types"

type Content = Record<string, unknown>
type Way = "paste" | "draft"
interface Pasted { changes: Content; note?: string }

/** Pastes a text, or has a first version drafted from it. What it replaces can be put back. */
export function StartingPoint({ content, onChange, hasContent, draftKind, paste }: EditorProps & {
  hasContent: boolean
  draftKind?: DraftKind
  paste?: { label: string; placeholder: string; button: string; read: (text: string) => Pasted | Promise<Pasted> }
}) {
  const [isOpen, setIsOpen] = useState(!hasContent)
  const [way, setWay] = useState<Way>(paste ? "paste" : "draft")
  const [text, setText] = useState("")
  const [reading, setReading] = useState(false)
  const [note, setNote] = useState("")
  const [replaced, setReplaced] = useState<Content | null>(null)

  function replace(changes: Content) {
    setReplaced(hasContent ? Object.fromEntries(Object.keys(changes).map((key) => [key, content[key]])) : null)
    for (const [key, value] of Object.entries(changes)) onChange(key, value)
  }

  function use({ changes, note: said }: Pasted) {
    replace(changes)
    setNote(said ?? "")
    setIsOpen(false)
    setText("")
  }

  const undo = replaced && (
    <Button variant="outline" onClick={() => {
      for (const [key, value] of Object.entries(replaced)) onChange(key, value)
      setReplaced(null)
      setNote("")
    }}>
      Undo, bring back what I had
    </Button>
  )

  const body: ReactNode = way === "draft" && draftKind ? (
    <DraftWithAi kind={draftKind} onDraft={replace} />
  ) : paste ? (
    <div className="space-y-3">
      <Textarea aria-label={paste.label} rows={7} value={text} placeholder={paste.placeholder} onChange={(event) => setText(event.target.value)} />
      <Button loading={reading} disabled={!text.trim()} onClick={() => {
        const pasted = paste.read(text)
        if (!(pasted instanceof Promise)) return use(pasted)
        setReading(true)
        void pasted.then(use).finally(() => setReading(false))
      }}>
        {paste.button}
      </Button>
    </div>
  ) : null

  return (
    <StudioSection
      label={hasContent ? "Start from another text" : "Start from a text"}
      action={hasContent && <Button variant="outline" size="sm" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>{isOpen ? "Close" : "Open"}</Button>}
    >
      {isOpen && (
        <>
          {paste && draftKind && (
            <Segmented<Way>
              label="How to start"
              value={way}
              options={[{ value: "paste", label: paste.label }, { value: "draft", label: "Draft with AI" }]}
              onChange={setWay}
            />
          )}
          {body}
        </>
      )}
      {note && <p role="status" className="text-sm leading-relaxed">{note}</p>}
      {undo}
    </StudioSection>
  )
}
