"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { inApp, listenInApp, tellApp, type AtlasAnswer } from "@/lib/app/host"
import type { AtlasRequest } from "@/lib/lesson-chat/atlas"
import type { ChatTurn } from "@/lib/student-work/response"
import { cardInView, readSelection, type Pointed } from "./selection"
import { usePointing } from "./use-pointing"

export type AtlasSight = Pick<AtlasRequest, "lesson" | "card"> & Partial<Pick<AtlasRequest, "courseId">>

interface Talk {
  id: number
  pointed: Pointed | null
  cardId: string | null
  turns: ChatTurn[]
}

const PROBLEMS = {
  limit: "Atlas has reached its limit for today and will be back tomorrow.",
  unavailable: "Atlas can't answer right now. Your lesson carries on without it.",
}

let connection: Promise<boolean> | null = null

/** Asked once per page load. Without an AI there is no Atlas to summon. */
export function useAtlasConnected(): boolean {
  const [connected, setConnected] = useState(false)
  useEffect(() => {
    let open = true
    connection ??= fetch("/api/atlas/ask")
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

async function ask(request: AtlasSight & Pick<AtlasRequest, "selection" | "messages">): Promise<AtlasAnswer> {
  try {
    const reply = await fetch("/api/atlas/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    })
    if (reply.status === 429) return { problem: "limit" }
    const { message } = await reply.json() as { message?: string }
    return reply.ok && message ? { message } : { problem: "unavailable" }
  } catch {
    return { problem: "unavailable" }
  }
}

/** Keeps the words in question marked while the talk about them is open, also when the cursor moves away. */
function useMarkedWords(range: Range | undefined) {
  useEffect(() => {
    if (!range || typeof Highlight === "undefined") return
    CSS.highlights.set("atlas", new Highlight(range))
    return () => { CSS.highlights.delete("atlas") }
  }, [range])
}

/**
 * Atlas over a lesson. Nothing shows until a student holds a word, highlights something, or calls it.
 * `look` tells what Atlas can see from a card: the lesson around it and the student's work on it.
 * While someone makes a course, holding things means dragging them, so `isMaking` leaves the pointing out.
 */
export function Atlas({ look, isMaking = false }: { look: (cardId: string | null) => AtlasSight; isMaking?: boolean }) {
  const [talk, setTalk] = useState<Talk | null>(null)
  const [thinking, setThinking] = useState(false)
  const [problem, setProblem] = useState<"" | keyof typeof PROBLEMS>("")
  const [input, setInput] = useState("")
  const current = useRef<Talk | null>(null)
  const returnTo = useRef<HTMLElement | null>(null)

  const show = useCallback((next: Talk | null) => {
    current.current = next
    setTalk(next)
  }, [])

  const say = useCallback(async (open: Talk, words: string): Promise<AtlasAnswer> => {
    const asked: ChatTurn[] = words ? [...open.turns, { role: "user", content: words }] : open.turns
    show({ ...open, turns: asked })
    setProblem("")
    setThinking(true)
    const { pointed } = open
    const answer = await ask({
      ...look(open.cardId),
      selection: pointed && { text: pointed.text, sentence: pointed.sentence, isMine: pointed.isMine },
      messages: asked,
    })
    // The student may have closed Atlas or pointed at something else in the meantime.
    if (current.current?.id !== open.id) return answer
    setThinking(false)
    if ("message" in answer) show({ ...open, turns: [...asked, { role: "assistant", content: answer.message }] })
    else {
      show(open)
      setProblem(answer.problem)
      setInput(words)
    }
    return answer
  }, [look, show])

  const summon = useCallback((pointed: Pointed | null, words = ""): Promise<AtlasAnswer> => {
    const open = current.current
    const isSame = open && (!pointed || pointed.text === open.pointed?.text)
    if (isSame && (words || open.turns.length > 0)) return words ? say(open, words) : Promise.resolve({ message: "" })
    if (!open) returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const next: Talk = { id: (open?.id ?? 0) + Date.now(), pointed, cardId: pointed ? pointed.cardId : cardInView(), turns: [] }
    setInput("")
    setProblem("")
    setThinking(false)
    if (pointed || words) return say(next, words)
    show(next)
    return Promise.resolve({ message: "" })
  }, [say, show])

  const dismiss = useCallback(() => {
    show(null)
    setThinking(false)
    returnTo.current?.focus({ preventScroll: true })
  }, [show])

  const { pointed, isTouch } = usePointing(!isMaking, (held) => void summon(held))
  useMarkedWords(talk?.pointed?.range)

  const isOpen = talk !== null
  useEffect(() => {
    if (inApp()) tellApp({ type: "atlas", open: isOpen })
  }, [isOpen])
  useEffect(() => {
    const summonAtlas = ({ words }: { words?: string } = {}) => summon(readSelection(), words?.trim())
    window.neptino = { ...window.neptino, summonAtlas, dismissAtlas: dismiss }
    return () => {
      delete window.neptino?.summonAtlas
      delete window.neptino?.dismissAtlas
    }
  }, [dismiss, summon])
  useEffect(() => {
    if (!isOpen) return
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") dismiss() }
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [dismiss, isOpen])

  const offers = pointed && pointed.text !== talk?.pointed?.text
  return (
    <div data-atlas>
      {offers && (
        <Beside range={pointed.range} isTouch={isTouch} isRaised={isOpen}>
          <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => void summon(pointed)} className="min-h-9 cursor-pointer border border-foreground bg-background px-3 font-sans text-[15px] font-medium text-foreground hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-12 pointer-coarse:px-6 pointer-coarse:text-base">
            Atlas
          </button>
        </Beside>
      )}
      {talk && (
        <Panel key={talk.id} talk={talk} thinking={thinking} problem={problem && PROBLEMS[problem]} input={input} onInput={setInput} onAsk={(words) => { setInput(""); void say(talk, words) }} onClose={dismiss} suggestion={isMaking ? "What is this lesson missing?" : look(talk.cardId).card?.isTask ? "Help me take the next step" : "Explain this card"} />
      )}
    </div>
  )
}

const EDGE = 12

/** Puts Atlas's name next to highlighted text. For a finger it stays at the bottom, clear of the phone's own menu. */
function Beside({ range, isTouch, isRaised, children }: { range: Range; isTouch: boolean; isRaised: boolean; children: React.ReactNode }) {
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    if (isTouch) return
    const follow = () => {
      const box = [...range.getClientRects()].at(-1) ?? range.getBoundingClientRect()
      setPlace({ left: Math.min(box.right, window.innerWidth - 90), top: Math.min(box.bottom + 6, window.innerHeight - 48) })
    }
    follow()
    window.addEventListener("scroll", follow, { passive: true })
    return () => window.removeEventListener("scroll", follow)
  }, [isTouch, range])
  if (!isTouch) return place && <div className="fixed z-50 animate-fade-in" style={place}>{children}</div>
  return <div className={`fixed inset-x-0 z-50 flex justify-center animate-fade-in ${isRaised ? "top-[calc(4.5rem+env(safe-area-inset-top,0px))]" : "bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"}`}>{children}</div>
}

const PANEL_WIDTH = 384

/** On a wide screen, beside the words and never over them. On a phone, CSS puts it along the bottom. */
function placeFor(range: Range | undefined): React.CSSProperties {
  if (!range || window.innerWidth < 640) return {}
  const box = range.getBoundingClientRect()
  const left = Math.max(EDGE, Math.min(box.left, window.innerWidth - PANEL_WIDTH - EDGE))
  const hasRoomBelow = window.innerHeight - box.bottom > 340 || box.top < window.innerHeight / 2
  return hasRoomBelow
    ? { left, right: "auto", top: box.bottom + EDGE, bottom: "auto", maxHeight: Math.max(240, window.innerHeight - box.bottom - 2 * EDGE) }
    : { left, right: "auto", bottom: window.innerHeight - box.top + EDGE, maxHeight: box.top - 2 * EDGE }
}

function Panel({ talk, thinking, problem, input, suggestion, onInput, onAsk, onClose }: {
  talk: Talk
  thinking: boolean
  problem: string
  input: string
  suggestion: string
  onInput: (text: string) => void
  onAsk: (words: string) => void
  onClose: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [place] = useState(() => placeFor(talk.pointed?.range))
  const { pointed, turns } = talk
  const words = pointed?.text ?? ""
  useEffect(() => { panel.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { if (turns.length > 1) end.current?.scrollIntoView({ block: "nearest" }) }, [turns.length])

  const send = () => { if (input.trim() && !thinking) onAsk(input.trim()) }
  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Atlas"
      tabIndex={-1}
      style={place}
      className="fixed inset-x-0 bottom-0 z-40 flex max-h-[60dvh] flex-col border-t border-foreground bg-background pb-[env(safe-area-inset-bottom,0px)] text-foreground outline-none animate-fade-in sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96 sm:border sm:pb-0"
    >
      <div className="flex items-start gap-3 pl-5 pr-2 pt-2 paper:pl-4">
        <p className={`min-w-0 flex-1 pt-2.5 leading-snug [overflow-wrap:anywhere] ${words ? "font-voice text-xl paper:font-sans paper:font-semibold" : "font-sans text-[15px] font-semibold"}`}>{words ? (words.length > 90 ? `${words.slice(0, 90).trimEnd()}…` : words) : "Atlas"}</p>
        <button type="button" aria-label="Close Atlas" onClick={onClose} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"><X aria-hidden className="h-5 w-5" /></button>
      </div>
      <div role="log" aria-live="polite" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-1 paper:px-4 pt-1 text-[17px] leading-relaxed">
        {turns.map((turn, index) => (
          <p key={index} className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${turn.role === "user" ? "text-muted-foreground" : ""}`}>
            <span className="sr-only">{turn.role === "user" ? "You: " : "Atlas: "}</span>
            {turn.content}
          </p>
        ))}
        {thinking && <p role="status" className="text-muted-foreground"><span className="sr-only">Atlas is thinking</span><span aria-hidden className="inline-block h-[1.1em] w-px animate-pulse bg-foreground align-middle" /></p>}
        {problem && <p role="status" className="text-base text-muted-foreground">{problem}</p>}
        {!pointed && turns.length === 0 && !thinking && (
          <button type="button" onClick={() => onAsk(suggestion)} className="min-h-11 cursor-pointer text-left underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-primary">{suggestion}</button>
        )}
        <div ref={end} />
      </div>
      <form className="flex items-end gap-1 px-3 pt-2 paper:px-4" onSubmit={(event) => { event.preventDefault(); send() }}>
        <Textarea
          aria-label="Ask Atlas"
          rows={1}
          value={input}
          maxLength={2000}
          placeholder="Ask"
          className="max-h-32 min-h-11 rounded-none border-0 border-b border-input bg-transparent px-2 text-base paper:px-0 shadow-none [field-sizing:content] focus-visible:border-foreground focus-visible:ring-0"
          onChange={(event) => onInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            send()
          }}
        />
        {inApp() && !input && <Button variant="ghost" className="h-11 shrink-0" disabled={thinking} onClick={() => void listenInApp().then((heard) => { if (heard) onAsk(heard) })}>Speak</Button>}
        {input.trim() && <Button type="submit" variant="ghost" className="h-11 shrink-0" disabled={thinking}>Ask</Button>}
      </form>
      <p className="px-5 pb-3 pt-1.5 paper:px-4 font-sans text-[13px] text-muted-foreground">Atlas is a program and can be wrong. Nothing here is saved.</p>
    </div>
  )
}
