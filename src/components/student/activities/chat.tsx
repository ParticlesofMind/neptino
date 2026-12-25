"use client"

import { useEffect, useRef, useState } from "react"
import { Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import type { LessonContext } from "@/lib/lesson-chat/lesson-context"
import { buildRestingNotice, type RestingReason } from "@/lib/lesson-chat/resting-notice"
import { readNumber, readString } from "@/lib/student-work/card-content"
import type { ChatTurn } from "@/lib/student-work/response"
import type { ActivityProps } from "./activity-props"

const KEPT_TURNS = 200

function Bubble({ turn, persona }: { turn: ChatTurn; persona: string }) {
  const mine = turn.role === "user"
  return (
    <div className={mine ? "ml-8 flex justify-end" : "mr-8"}>
      <div className={`w-fit max-w-full whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-base leading-relaxed [overflow-wrap:anywhere] ${mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted"}`}>
        <span className="sr-only">{mine ? "Student" : persona}: </span>
        {turn.content}
      </div>
    </div>
  )
}

export function Chat({ card, response, onChange, readOnly, getContext }: ActivityProps & { getContext?: () => LessonContext | null }) {
  const { content } = card
  const persona = readString(content.aiPersona) || "AI Tutor"
  const opening = readString(content.openingMessage) || "Hello. What would you like to explore?"
  const starters = Array.isArray(content.conversationStarters) ? content.conversationStarters.map(String).filter(Boolean).slice(0, 3) : []
  const maxTurns = readNumber(content.maxTurns, 20)

  const turns = response.messages ?? []
  const [input, setInput] = useState("")
  const [asking, setAsking] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null)
  // A reply can land after the student has gone on to another task.
  const latest = useRef({ turns, onChange })
  useEffect(() => { latest.current = { turns, onChange } })

  const asked = turns.filter((turn) => turn.role === "user").length
  const finished = maxTurns > 0 && asked >= maxTurns

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [turns.length, asking])

  async function ask(text: string) {
    const question = text.trim()
    if (!question || asking || finished) return
    setAsking(question)
    setInput("")
    setNotice(null)
    const context = getContext?.() ?? null
    const history: ChatTurn[] = [{ role: "assistant", content: opening }, ...turns, { role: "user", content: question }]
    let reason: RestingReason = "unavailable"
    try {
      const reply = await fetch("/api/lesson-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: readString(content.model),
          settings: {
            persona,
            mode: content.chatMode,
            difficulty: content.difficulty,
            topic: content.topic,
            learningObjectives: content.learningObjectives,
          },
          context,
          messages: history,
        }),
      })
      if (reply.status === 429) reason = "daily-limit"
      const { message } = await reply.json() as { message?: string }
      if (!reply.ok || !message) throw new Error("No reply")
      const next: ChatTurn[] = [...latest.current.turns, { role: "user", content: question }, { role: "assistant", content: message }]
      latest.current.onChange({ messages: next.slice(-KEPT_TURNS) })
    } catch {
      // Give the question back, so nothing is lost and no turn is used up.
      setInput(question)
      setNotice(buildRestingNotice(context, reason))
    }
    setAsking(null)
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <p className="border-b border-border px-4 py-3 font-sans text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{persona}</span>
        {readOnly ? null : " is an AI and can be wrong. Your teacher can read this chat."}
      </p>
      <div ref={list} className="max-h-[60dvh] min-h-40 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite" tabIndex={0} role="log" aria-label={`Chat with ${persona}`}>
        <Bubble turn={{ role: "assistant", content: opening }} persona={persona} />
        {turns.map((turn, index) => <Bubble key={index} turn={turn} persona={persona} />)}
        {asking && <Bubble turn={{ role: "user", content: asking }} persona={persona} />}
        {asking && <p className="font-sans text-sm text-muted-foreground">Thinking…</p>}
        {!readOnly && turns.length === 0 && !asking && starters.map((starter) => (
          <button
            key={starter}
            type="button"
            onClick={() => void ask(starter)}
            className="block min-h-11 w-fit cursor-pointer rounded-2xl border border-border px-4 py-2.5 text-left text-base leading-snug text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary"
          >
            {starter}
          </button>
        ))}
      </div>
      {!readOnly && (
        <div className="space-y-2 border-t border-border p-3">
          {notice && <p role="status" className="text-[15px] leading-relaxed text-muted-foreground">{notice}</p>}
          {finished ? (
            <p className="px-1 text-[15px] leading-relaxed text-muted-foreground">You have used all {maxTurns} questions for this chat. You can still read it here.</p>
          ) : (
            <div className="flex items-end gap-2">
              <Textarea
                aria-label={`Message to ${persona}`}
                value={input}
                placeholder="Ask a question"
                maxLength={4000}
                className="max-h-40 min-h-12 text-base"
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  // On a phone keyboard, Enter starts a new line and the button sends.
                  if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return
                  event.preventDefault()
                  void ask(input)
                }}
              />
              <Button size="lg" aria-label="Send" className="h-12 w-12 shrink-0 px-0" disabled={!input.trim() || Boolean(asking)} onClick={() => void ask(input)}>
                <Send aria-hidden className="h-5 w-5" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
