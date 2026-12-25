"use client"

import { useState } from "react"
import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Textarea } from "@/components/ui/input"
import { PASSAGE_LIMIT, WISH_LIMIT, type CardDraft, type DraftKind } from "@/lib/card-draft/draft"

const WORDS: Record<DraftKind, { card: string; passage: string; wish: string }> = {
  scene: {
    card: "scene",
    passage: "Romeo: If I profane with my unworthiest hand…\nJuliet: Good pilgrim, you do wrong your hand too much…",
    wish: "Students should notice that she is teasing him",
  },
  debate: {
    card: "debate",
    passage: "Paste the text that students will argue about",
    wish: "Was it right to remove the dam? For age 13",
  },
  verse: {
    card: "poem card",
    passage: "Tyger Tyger, burning bright,\nIn the forests of the night…",
    wish: "Students should hear that the last pair doesn’t quite rhyme",
  },
}

/** A passage and one sentence become a draft card. The editor around it decides what to do with the draft. */
export function DraftWithAi({ kind, onDraft }: { kind: DraftKind; onDraft: (content: Record<string, unknown>) => void }) {
  const words = WORDS[kind]
  const [passage, setPassage] = useState("")
  const [wish, setWish] = useState("")
  const [working, setWorking] = useState(false)
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null)

  async function draft() {
    setWorking(true)
    setNotice(null)
    try {
      const reply = await fetch("/api/draft-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, passage, wish }),
      })
      const data = await reply.json() as Partial<CardDraft> & { error?: string }
      if (!reply.ok || !data.content) throw new Error(data.error)
      onDraft(data.content)
      const leftOut = data.leftOut
        ? ` ${data.leftOut === 1 ? "One part was" : `${data.leftOut} parts were`} left out, because ${data.leftOut === 1 ? "it" : "they"} didn’t match your text.`
        : ""
      setNotice({ text: `Your draft is ready. Read it before your students do: the AI can get things wrong.${kind === "verse" ? " Say the rhymes aloud and correct the letters: students are told they are wrong when a letter is." : ""}${leftOut}`, failed: false })
    } catch (error) {
      setNotice({ text: (error instanceof Error && error.message) || "The draft could not be made. Try again in a moment.", failed: true })
    }
    setWorking(false)
  }

  return (
    <section aria-label="Draft with AI" className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <Field label="Passage">
        <Textarea rows={6} className="text-base" value={passage} maxLength={PASSAGE_LIMIT} placeholder={words.passage} onChange={(event) => setPassage(event.target.value)} />
      </Field>
      <Field label="What should students get out of it?" optional>
        <Textarea rows={2} className="text-base" value={wish} maxLength={WISH_LIMIT} placeholder={words.wish} onChange={(event) => setWish(event.target.value)} />
      </Field>
      <Button size="lg" loading={working} disabled={!passage.trim()} onClick={() => void draft()}>
        <Sparkles aria-hidden className="h-4 w-4" />
        {working ? `Drafting your ${words.card}…` : `Draft a ${words.card}`}
      </Button>
      {notice && <p role={notice.failed ? "alert" : "status"} className={`text-sm leading-relaxed ${notice.failed ? "text-destructive" : "text-foreground"}`}>{notice.text}</p>}
    </section>
  )
}
