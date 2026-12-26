"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, RotateCcw } from "lucide-react"
import type { StudentResponse } from "@/lib/student-work/response"
import { chosen, isDirected, readScene, sceneAsks, stageAt, type Ask } from "@/lib/student-work/scene"
import type { ActivityProps } from "../activity-props"
import { Closeness } from "./closeness"
import { speakerColour, Stage } from "./stage"

const WORD_MS = { slow: 420, even: 260, quick: 150 }
const BUTTON =
  "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 font-sans text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6ead6]"
const LIGHT_BUTTON = `${BUTTON} bg-[#f6ead6] text-[#1b120d] hover:bg-white`
const QUIET_BUTTON = `${BUTTON} border border-[#f6ead6]/40 text-[#f6ead6] hover:bg-[#f6ead6]/10`

type Phase = "opening" | "playing" | "answered" | "silence" | "closing"

interface SceneProps extends ActivityProps {
  /** Reads the student's answer to another card, for a scene that builds on an earlier one. */
  responseOf?: (cardId: string) => StudentResponse | undefined
}

/** A scene the student directs. It stops at set moments, plays on the way they choose, and the text answers back. */
export function Scene({ card, response, onChange, readOnly, responseOf }: SceneProps) {
  const script = useMemo(() => readScene(card.content), [card.content])
  const directions = useMemo(() => response.directions ?? {}, [response.directions])
  const [phase, setPhase] = useState<Phase>(readOnly || isDirected(script, directions) ? "closing" : "opening")
  const [index, setIndex] = useState(0)
  /** Playing the finished scene without stopping. */
  const [isWatching, setIsWatching] = useState(false)
  const frame = useRef<HTMLDivElement>(null)

  const step = script.steps[index]
  const { distance, pace } = stageAt(script, directions, phase === "opening" ? -1 : phase === "closing" ? script.steps.length : index)
  const speaker = phase === "playing" && step?.kind === "line" ? step.by : ""
  const earlier = responseOf?.(script.basedOn)?.directions ?? {}

  const goTo = (next: number) => {
    setIndex(next)
    setPhase(next >= script.steps.length ? "closing" : "playing")
    if (next >= script.steps.length) setIsWatching(false)
  }
  const start = (watching: boolean) => {
    setIsWatching(watching)
    goTo(0)
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    frame.current?.scrollIntoView({ block: "start", behavior: isStill ? "auto" : "smooth" })
  }

  const option = step?.kind === "ask" ? chosen(step, directions) : undefined
  const afterAnswer = () => (option && option.hold > 0 ? setPhase("silence") : goTo(index + 1))

  useEffect(() => {
    if (phase === "silence") {
      const timer = setTimeout(() => goTo(index + 1), (option?.hold ?? 0) * 1000)
      return () => clearTimeout(timer)
    }
    if (!isWatching || phase !== "playing" || !step) return
    const wait = step.kind === "line" ? step.text.split(/\s+/).length * WORD_MS[pace] + 1500 : 0
    const timer = setTimeout(step.kind === "line" ? () => goTo(index + 1) : afterAnswer, wait)
    return () => clearTimeout(timer)
    // The scene moves on when its step or phase changes, not when these functions are made again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index, isWatching])

  function choose(ask: Ask, id: string) {
    onChange({ ...response, directions: { ...directions, [ask.id]: id } })
    setPhase("answered")
  }

  const daylight = script.stage === "daylight"
  const panel = "border-t border-[#e0b070]/25 bg-[#120c09] px-5 pb-6 pt-5 sm:px-8 sm:pb-8 paper:px-4"

  return (
    <div ref={frame} className="relative flex min-h-[min(44rem,82dvh)] paper:min-h-dvh paper:pb-24 scroll-mt-16 paper:scroll-mt-[calc(-1*env(safe-area-inset-top,0px))] flex-col overflow-hidden bg-[#0d0907] text-[#f6ead6] sm:rounded-2xl">
      <div aria-hidden className="absolute inset-x-0 top-0 z-20 h-1 bg-white/10">
        <div className="h-full bg-[#e0b070] transition-[width] duration-500" style={{ width: `${phase === "closing" ? 100 : phase === "opening" ? 0 : (index / script.steps.length) * 100}%` }} />
      </div>

      <div className="relative min-h-[17rem] flex-1 sm:min-h-[24rem] paper:sm:min-h-[70dvh]">
        <Stage script={script} distance={distance} speaker={speaker} isSilent={phase === "silence"} />
      {phase === "playing" && step?.kind === "line" && (
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          className={`absolute inset-0 flex w-full cursor-pointer flex-col px-5 pb-4 pt-6 text-left paper:px-4 paper:pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#e0b070] sm:px-10 sm:pt-10 ${daylight ? "bg-gradient-to-b from-[#f4f1e6] from-35% to-transparent to-65% text-[#211a14]" : "bg-gradient-to-b from-[#120b07] from-25% to-transparent to-70%"}`}
        >
          <span aria-live="polite" className={`block w-full max-w-3xl ${script.cast?.[1].id === step.by ? "self-end sm:text-right" : ""}`}>
            <span className="block font-sans text-sm font-semibold" style={{ color: speakerColour(script, step.by) }}>
              {script.cast?.find(({ id }) => id === step.by)?.name}
            </span>
            <span key={index} className="mt-2 block font-voice text-[1.4rem] leading-snug sm:text-[1.9rem] sm:leading-[1.3]">
              {step.text.split("\n").map((row, rowIndex, rows) => {
                const before = rows.slice(0, rowIndex).join(" ").split(/\s+/).filter(Boolean).length
                return (
                  <span key={rowIndex} className={`block ${rows.length > 1 ? "pl-6 -indent-6" : ""}`}>
                    {row.split(/\s+/).map((word, position) => (
                      <span key={position}>
                        <span className="inline-block indent-0 motion-safe:animate-[fade-in_0.5s_ease-out_both]" style={{ animationDelay: `${(before + position) * WORD_MS[pace]}ms` }}>{word}</span>{" "}
                      </span>
                    ))}
                  </span>
                )
              })}
            </span>
          </span>
          {!isWatching && <span className={`mt-auto self-center rounded-full px-4 py-2 font-sans text-sm font-medium ${daylight ? "bg-[#211a14] text-[#f6ead6]" : "bg-black/50"}`}>Tap to go on</span>}
        </button>
      )}
      </div>

      {phase === "opening" && (
        <div className={panel}>
          {script.place && <p className="font-sans text-sm font-semibold text-[#e0b070]">{script.place}</p>}
          <p className="mt-2 max-w-2xl whitespace-pre-wrap text-lg leading-relaxed">{script.opening}</p>
          <button type="button" className={`${LIGHT_BUTTON} mt-5`} onClick={() => start(false)}>Begin <ArrowRight aria-hidden className="h-4 w-4" /></button>
        </div>
      )}

      {phase === "playing" && step?.kind === "ask" && !isWatching && (
        <fieldset className={panel}>
          <legend className="sr-only">{step.question}</legend>
          <p aria-hidden className="max-w-2xl text-xl font-semibold leading-snug">{step.question}</p>
          {step.recall?.notes[earlier[step.recall.ask] ?? ""] && (
            <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#e0b070]">{step.recall.notes[earlier[step.recall.ask]!]}</p>
          )}
          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            {step.options.map((entry) => (
              <button key={entry.id} type="button" onClick={() => choose(step, entry.id)} className={`${QUIET_BUTTON} justify-start py-3 text-left font-medium leading-snug`}>
                {entry.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {phase === "answered" && option && (
        <div className={panel} role="status">
          <p className="font-sans text-sm font-semibold text-[#e0b070]">The text answers</p>
          {option.evidence && <p className="mt-2 max-w-2xl font-voice text-2xl leading-snug">‘{option.evidence}’</p>}
          <p className="mt-2 max-w-2xl text-[17px] leading-relaxed">{option.answer}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" className={LIGHT_BUTTON} onClick={afterAnswer}>Play on <ArrowRight aria-hidden className="h-4 w-4" /></button>
            <button type="button" className={QUIET_BUTTON} onClick={() => setPhase("playing")}>Choose again</button>
          </div>
        </div>
      )}

      {phase === "closing" && (
        <div className={panel}>
          <p className="max-w-2xl whitespace-pre-wrap text-lg leading-relaxed">{script.closing}</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <dl className="space-y-3">
              {sceneAsks(script).map((ask) => (
                <div key={ask.id}>
                  <dt className="text-sm leading-snug text-[#cbb9a2]">{ask.question}</dt>
                  <dd className="text-base font-semibold leading-snug">{chosen(ask, directions)?.label ?? "Not decided"}</dd>
                </div>
              ))}
            </dl>
            <Closeness script={script} directions={directions} />
          </div>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {isDirected(script, directions) && <button type="button" className={LIGHT_BUTTON} onClick={() => start(true)}>Watch your scene</button>}
            {!readOnly && <button type="button" className={QUIET_BUTTON} onClick={() => start(false)}><RotateCcw aria-hidden className="h-4 w-4" /> Direct it again</button>}
          </div>
        </div>
      )}
    </div>
  )
}
