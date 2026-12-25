"use client"

import { useState } from "react"
import { RotateCw } from "lucide-react"
import { parsePairs, readString } from "@/lib/student-work/card-content"
import { records, Stepper, type ViewerProps } from "./parts"

export function Slides({ content }: ViewerProps) {
  const slides = records(content.slides)
  const [index, setIndex] = useState(0)
  const slide = slides[Math.min(index, slides.length - 1)]
  if (!slide) return null
  const image = readString(slide.image) || readString(slide.imageUrl)
  return (
    <div className="@container flex flex-col border-t border-foreground">
      <div key={index} aria-live="polite" className={`grid min-h-[16rem] animate-fade-in items-start gap-5 py-5 pages:min-h-0! ${image ? "@3xl:grid-cols-2 @3xl:gap-8" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image && <img src={image} alt={readString(slide.alt)} className="w-full rounded-[2px] bg-surface object-cover @3xl:max-h-[30rem]" />}
        <div className="flex flex-col justify-center">
          <p className="text-[1.6em] font-semibold leading-[1.15] tracking-[-0.01em] [text-wrap:balance] [overflow-wrap:anywhere]">{readString(slide.title)}</p>
          {readString(slide.body) && <p className="mt-4 max-w-[56ch] whitespace-pre-wrap leading-relaxed">{readString(slide.body)}</p>}
        </div>
      </div>
      <div className="border-t border-border pt-3"><Stepper index={index} count={slides.length} onChange={setIndex} noun="slide" /></div>
    </div>
  )
}

/** One card at a time. Turn it, then say honestly whether you knew it: the ones you didn't come round again. */
export function Flashcards({ content }: ViewerProps) {
  const pairs = parsePairs(content.pairs)
  const [queue, setQueue] = useState(() => pairs.map((_, index) => index))
  const [turned, setTurned] = useState(false)
  const [turns, setTurns] = useState(0)
  const pair = pairs[queue[0] ?? -1]
  if (pairs.length === 0) return null

  const answer = (knewIt: boolean) => {
    setQueue(([first, ...rest]) => (knewIt || first === undefined ? rest : [...rest, first]))
    setTurned(false)
    setTurns(turns + 1)
  }
  if (!pair) {
    return (
      <div className="@container flex min-h-60 flex-col items-start justify-center gap-5 border-y border-border py-8">
        <p className="text-[1.5em] font-semibold leading-tight">You knew all {pairs.length}.</p>
        <button type="button" onClick={() => { setQueue(pairs.map((_, index) => index)); setTurns(0) }} className="flex min-h-11 cursor-pointer items-center gap-2 font-sans underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-primary"><RotateCw aria-hidden className="h-4 w-4" />Go again</button>
      </div>
    )
  }
  const face = "absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-[4px] border p-6 text-left backface-hidden @2xl:p-10"
  return (
    <div className="@container">
      <div className="mx-auto max-w-2xl">
        <button
          key={turns}
          type="button"
          onClick={() => setTurned(!turned)}
          className="relative block h-72 pages:h-48! w-full animate-fade-up cursor-pointer rounded-[4px] perspective-[1600px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary @2xl:h-80"
        >
          <span className="absolute inset-0 transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] transform-3d" style={{ transform: turned ? "rotateX(180deg)" : "none" }}>
            <span aria-hidden={turned} className={`${face} border-foreground bg-background`}>
              <span className="text-[clamp(1.5rem,6cqi,2.5rem)] font-semibold leading-[1.1] tracking-[-0.01em] [overflow-wrap:anywhere]">{pair.term}</span>
              <span className="font-sans text-[0.85em] text-muted-foreground">Say what it means, then turn the card.</span>
            </span>
            <span aria-hidden={!turned} className={`${face} rotate-x-180 border-foreground bg-foreground text-background`}>
              <span className="text-[clamp(1.25rem,4.5cqi,1.9rem)] font-normal leading-snug [overflow-wrap:anywhere]">{pair.match}</span>
              <span className="font-sans text-[0.85em] opacity-70">{pair.term}</span>
            </span>
          </span>
        </button>
        <div className="mt-5 flex min-h-12 items-center justify-between gap-3 font-sans">
          {turned ? (
            <>
              <button type="button" onClick={() => answer(false)} className="min-h-11 flex-1 cursor-pointer rounded-full border border-foreground px-4 text-base hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-primary">Not yet</button>
              <button type="button" onClick={() => answer(true)} className="min-h-11 flex-1 cursor-pointer rounded-full bg-foreground px-4 text-base text-background hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">I knew it</button>
            </>
          ) : <p className="text-[0.85em] text-muted-foreground">{queue.length === 1 ? "Last card" : `${queue.length} cards to go`}</p>}
        </div>
      </div>
    </div>
  )
}
