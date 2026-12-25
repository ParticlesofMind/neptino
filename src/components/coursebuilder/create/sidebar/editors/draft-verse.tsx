"use client"

import { useState } from "react"
import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Textarea } from "@/components/ui/input"
import { WISH_LIMIT, type CardDraft } from "@/lib/card-draft/draft"
import { loadRhymeBook } from "@/lib/card-draft/rhymes"
import { checkSwap } from "@/lib/card-draft/verse-draft"
import { readString } from "@/lib/student-work/card-content"
import { readVerse, type VerseLine, type VersePattern } from "@/lib/student-work/verse"
import type { EditorProps } from "./types"

type Content = Record<string, unknown>

/** The poem is there and its rhymes are marked. The AI writes the parts, what students find out, and a line to change. */
export function DraftVerse({ content, lines, parts, onChange }: EditorProps & { lines: VerseLine[]; parts: VersePattern["parts"] }) {
  const [wish, setWish] = useState("")
  const [working, setWorking] = useState(false)
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null)
  const [replaced, setReplaced] = useState<Content | null>(null)

  const apply = (changes: Content) => {
    for (const [key, value] of Object.entries(changes)) onChange(key, value)
  }

  async function draft() {
    setWorking(true)
    setNotice(null)
    try {
      const reply = await fetch("/api/draft-verse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines, parts: parts.map((part) => part.lines), wish }),
      })
      const data = await reply.json() as Partial<CardDraft> & { error?: string }
      if (!reply.ok || !data.content) throw new Error(data.error)
      const checked = checkSwap({ content: data.content, leftOut: data.leftOut ?? 0 }, lines, await loadRhymeBook())
      // A name or instruction the teacher already wrote stays.
      const changes = Object.fromEntries(Object.entries(checked.content).filter(([key]) => !["title", "prompt"].includes(key) || !readString(content[key]).trim()))
      setReplaced(Object.fromEntries(Object.keys(changes).map((key) => [key, content[key]])))
      apply(changes)
      const kept = readVerse({ ...content, ...checked.content }).swap?.options.length ?? 0
      const missing = kept === 0
        ? " None of its new lines passed the rhyme check, so there is no line to change yet. Add one yourself, or try again."
        : kept < 3 ? " One of its new lines didn’t pass the rhyme check and was left out. Add one yourself, or try again." : ""
      setNotice({ text: `Your draft is ready. Read it before your students do: the AI can get things wrong.${missing}`, failed: false })
    } catch (error) {
      setNotice({ text: (error instanceof Error && error.message) || "The draft could not be made. Try again in a moment.", failed: true })
    }
    setWorking(false)
  }

  return (
    <div className="space-y-4">
      <Field label="What should students hear?" optional>
        <Textarea rows={2} className="text-base" value={wish} maxLength={WISH_LIMIT} placeholder="The turn in the last two lines" onChange={(event) => setWish(event.target.value)} />
      </Field>
      <Button loading={working} onClick={() => void draft()}>
        <Sparkles aria-hidden className="h-4 w-4" />
        {working ? "Writing…" : "Write the rest"}
      </Button>
      {notice && <p role={notice.failed ? "alert" : "status"} className={`text-sm leading-relaxed ${notice.failed ? "text-destructive" : ""}`}>{notice.text}</p>}
      {replaced && !working && (
        <Button variant="outline" onClick={() => { apply(replaced); setReplaced(null); setNotice(null) }}>Undo, bring back what I had</Button>
      )}
    </div>
  )
}
