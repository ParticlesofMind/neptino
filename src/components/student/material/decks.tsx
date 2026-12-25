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
    <div className="@container ink stage flex flex-col">
      <div key={index} aria-live="polite" className={`grid min-h-[19rem] animate-fade-in items-stretch @2xl:min-h-[30rem] pages:min-h-60! ${image ? "@3xl:grid-cols-2" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image && <img src={image} alt={readString(slide.alt)} className="h-full max-h-[34rem] w-full object-cover" />}
        <div className="flex flex-col justify-center px-5 py-8 paper:@max-2xl:px-4! @2xl:px-12">
          <p className="text-[clamp(1.875rem,6cqi,3.75rem)] font-bold leading-[1.05] tracking-[-0.03em] [text-wrap:balance] [overflow-wrap:anywhere]">{readString(slide.title)}</p>
          {readString(slide.body) && <p className="mt-5 max-w-[56ch] whitespace-pre-wrap text-lg leading-relaxed text-muted-foreground @2xl:text-xl">{readString(slide.body)}</p>}
        </div>
      </div>
      <div className="border-t border-border px-4 py-4 @2xl:px-8"><Stepper index={index} count={slides.length} onChange={setIndex} noun="slide" /></div>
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
      <div className="@container flex min-h-80 flex-col items-start justify-center gap-5 bg-surface px-5 py-8 @2xl:px-12">
        <p className="text-3xl font-bold leading-tight">You knew all {pairs.length}.</p>
        <button type="button" onClick={() => { setQueue(pairs.map((_, index) => index)); setTurns(0) }} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg font-sans text-base font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"><RotateCw aria-hidden className="h-4 w-4" />Go again</button>
      </div>
    )
  }
  const face = "absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl p-6 text-left backface-hidden @2xl:p-10"
  return (
    <div className="@container bg-surface px-4 py-6 @2xl:px-10 @2xl:py-10 pages:p-4!">
      <div className="mx-auto max-w-2xl">
        <button
          key={turns}
          type="button"
          onClick={() => setTurned(!turned)}
          className="relative block h-72 pages:h-48! w-full animate-fade-up cursor-pointer rounded-2xl perspective-[1600px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary @2xl:h-80"
        >
          <span className="absolute inset-0 transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] transform-3d" style={{ transform: turned ? "rotateX(180deg)" : "none" }}>
            <span aria-hidden={turned} className={`${face} border border-border bg-background`}>
              <span className="text-[clamp(1.75rem,8cqi,3.25rem)] font-bold leading-[1.05] tracking-[-0.03em] [overflow-wrap:anywhere]">{pair.term}</span>
              <span className="font-sans text-[15px] text-muted-foreground">Say what it means, then turn the card.</span>
            </span>
            <span aria-hidden={!turned} className={`${face} ink rotate-x-180`}>
              <span className="text-[clamp(1.375rem,5cqi,2.125rem)] font-semibold leading-tight [overflow-wrap:anywhere]">{pair.match}</span>
              <span className="font-sans text-[15px] text-muted-foreground">{pair.term}</span>
            </span>
          </span>
        </button>
        <div className="mt-5 flex min-h-12 items-center justify-between gap-3 font-sans">
          {turned ? (
            <>
              <button type="button" onClick={() => answer(false)} className="min-h-12 flex-1 cursor-pointer rounded-lg border border-border bg-background px-4 text-base font-semibold hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-primary">Not yet</button>
              <button type="button" onClick={() => answer(true)} className="min-h-12 flex-1 cursor-pointer rounded-lg bg-foreground px-4 text-base font-semibold text-background hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">I knew it</button>
            </>
          ) : <p className="text-[15px] text-muted-foreground">{queue.length === 1 ? "Last card" : `${queue.length} cards to go`}</p>}
        </div>
      </div>
    </div>
  )
}
