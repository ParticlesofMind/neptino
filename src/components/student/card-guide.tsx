"use client"

import { useEffect, useRef, useState } from "react"
import { Send, Sparkles } from "lucide-react"
import { useStore } from "zustand"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { buildCardFocus, hasGuide, isWorthNoticing } from "@/lib/lesson-chat/card-focus"
import { guideStore, newGuideTalk } from "@/lib/lesson-chat/guide-store"
import type { LessonContext } from "@/lib/lesson-chat/lesson-context"
import { checkResponse, describeResponse, type ChatTurn, type StudentResponse } from "@/lib/student-work/response"

/** Long enough that the guide waits for a pause and does not talk over someone typing. */
const PAUSE_MS = 5_000
const MAX_UNASKED = 2

interface CardGuideProps {
  card: DroppedCard
  response: StudentResponse
  status: "draft" | "handed_in"
  studentId: string
  getContext: () => LessonContext | null
}

let connection: Promise<boolean> | null = null

/** Asked once per page load. Without an AI there is no guide, and it takes up no space. */
function useAiConnected(): boolean {
  const [connected, setConnected] = useState(false)
  useEffect(() => {
    let open = true
    connection ??= fetch("/api/lesson-chat")
      .then(async (reply) => reply.ok && ((await reply.json()) as { connected?: boolean }).connected === true)
      .catch(() => {
        connection = null
        return false
      })
    void connection.then((value) => { if (open) setConnected(value) })
    return () => { open = false }
  }, [])
  return connected
}

/** The AI inside a task card. It responds to the student's work there, and the student can answer back. */
export function CardGuide(props: CardGuideProps) {
  const connected = useAiConnected()
  return connected && hasGuide(props.card) ? <Guide {...props} /> : null
}

function Guide({ card, response, status, studentId, getContext }: CardGuideProps) {
  const key = `${studentId}:${card.id}`
  const handedIn = status === "handed_in"
  const talk = useStore(guideStore, (state) => state.talks[key]) ?? newGuideTalk
  const [input, setInput] = useState("")
  const [thinking, setThinking] = useState(false)
  const [notice, setNotice] = useState("")
  const busy = useRef(false)

  async function respond(question: string, unasked: boolean) {
    if (busy.current) return
    busy.current = true
    setThinking(true)
    setNotice("")
    const { update, talks } = guideStore.getState()
    const { turns } = talks[key] ?? newGuideTalk
    const asked: ChatTurn[] = question ? [{ role: "user", content: question }] : []
    try {
      const reply = await fetch("/api/lesson-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: getContext(),
          focus: buildCardFocus(card, response, handedIn, handedIn ? checkResponse(card, response) : null),
          messages: [...turns, ...asked],
        }),
      })
      if (reply.status === 429) throw new Error("daily-limit")
      const { message } = await reply.json() as { message?: string }
      if (!reply.ok || !message) throw new Error("unavailable")
      update(key, (current) => ({
        turns: [...current.turns, ...asked, { role: "assistant", content: message }],
        seen: describeResponse(card, response),
        unasked: current.unasked + (unasked ? 1 : 0),
      }))
      if (question) setInput("")
    } catch (error) {
      if (unasked) {
        // Nobody was waiting for this, so stay quiet and leave it to the student from here.
        update(key, (current) => ({ ...current, unasked: MAX_UNASKED }))
      } else {
        setNotice(error instanceof Error && error.message === "daily-limit"
          ? "The guide has reached its limit for today and will be back tomorrow. You can carry on with the task."
          : "The guide can't answer right now. You can carry on with the task.")
      }
    } finally {
      busy.current = false
      setThinking(false)
    }
  }

  // The timer calls the newest version, so other renders do not restart the pause.
  const latest = useRef(respond)
  useEffect(() => { latest.current = respond })

  const waiting = !handedIn && talk.unasked < MAX_UNASKED && isWorthNoticing(card, response, talk.seen)
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => void latest.current("", true), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [waiting, response])

  const started = talk.turns.length > 0
  const hasWork = describeResponse(card, response) !== ""
  const invitation = handedIn ? "Talk it through" : hasWork ? "What do you notice?" : "Help me start"

  return (
    <section aria-label="AI guide" className="mt-4">
      <div role="log" aria-live="polite" className="space-y-3">
        {talk.turns.map((turn, index) => (
          <p
            key={index}
            className={`w-fit max-w-prose whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere] ${turn.role === "user" ? "ml-auto rounded-2xl bg-muted px-4 py-2" : "border-l-2 border-primary pl-4"}`}
          >
            <span className="sr-only">{turn.role === "user" ? "You: " : "Guide: "}</span>
            {turn.content}
          </p>
        ))}
      </div>
      {thinking && <p role="status" className="mt-3 font-sans text-sm text-muted-foreground">Reading your work…</p>}
      {notice && <p role="status" className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{notice}</p>}

      {started && (
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (input.trim()) void respond(input.trim(), false)
          }}
        >
          <Textarea aria-label="Answer the guide" rows={1} value={input} maxLength={2000} placeholder="Answer the guide" className="max-h-40 min-h-12 text-base" onChange={(event) => setInput(event.target.value)} />
          <Button type="submit" size="lg" aria-label="Send" className="h-12 w-12 shrink-0 px-0" disabled={thinking || !input.trim()}>
            <Send aria-hidden className="h-5 w-5" />
          </Button>
        </form>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-3">
        <Button variant="ghost" className="-ml-3 min-h-11 px-3 text-primary" disabled={thinking} onClick={() => void respond(started ? "Look at my work again. What do you notice now?" : "", false)}>
          <Sparkles aria-hidden className="h-4 w-4" />
          {started ? "Look again" : invitation}
        </Button>
        {started && <p className="font-sans text-sm text-muted-foreground">The guide is an AI and can be wrong. This talk isn&apos;t saved.</p>}
      </div>
    </section>
  )
}
