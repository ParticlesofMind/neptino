"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { CAPTION_CLASS, CREDIT_CLASS, records, type ViewerProps } from "./parts"

const SPEEDS = [1, 0.75, 1.25, 1.5]
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

/** A recording with its words, which light up as they are spoken. Tap a line to hear it again. */
export function Sound({ content }: ViewerProps) {
  const audio = useRef<HTMLAudioElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [speed, setSpeed] = useState(1)
  const url = readString(content.url)
  const transcript = readString(content.transcript)
  const lines = records(content.transcriptSegments)
    .map((line) => ({ start: readNumber(line.start, 0), text: readString(line.text), speaker: readString(line.speaker) }))
    .filter(({ text }) => text)
  // One untimed line is the whole transcript, not something to follow.
  const follows = lines.length > 1
  const current = follows ? lines.findLastIndex(({ start }) => start <= time + 0.05) : -1

  useEffect(() => {
    const box = list.current
    const line = box?.children[current] as HTMLElement | undefined
    if (box && line && playing) box.scrollTo({ top: line.offsetTop - box.clientHeight / 2 + line.clientHeight / 2, behavior: "smooth" })
  }, [current, playing])

  if (!url && !transcript) return null
  const seek = (to: number) => {
    if (!audio.current) return
    audio.current.currentTime = to
    setTime(to)
  }
  const toggle = () => {
    if (!audio.current) return
    if (playing) audio.current.pause()
    else void audio.current.play().catch(() => setPlaying(false))
  }
  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!
    setSpeed(next)
    if (audio.current) audio.current.playbackRate = next
  }

  const caption = readString(content.caption)
  const attribution = readString(content.attribution)
  return (
    <div className="@container grid gap-4 pages:gap-3">
      {caption && <p className={`${CAPTION_CLASS} italic text-[1.05em]`}>{caption}</p>}
      {url && (
        <div className="flex items-center gap-4 border-y border-border py-2.5 @2xl:gap-5">
          <audio
            ref={audio}
            src={url}
            preload="metadata"
            onLoadedMetadata={(event) => { if (Number.isFinite(event.currentTarget.duration)) setLength(event.currentTarget.duration) }}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-foreground text-foreground transition-colors hover:bg-foreground hover:text-background active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary">
            {playing ? <Pause aria-hidden className="h-4 w-4 fill-current" /> : <Play aria-hidden className="ml-0.5 h-4 w-4 fill-current" />}
          </button>
          <div className="min-w-0 flex-1">
            <input
              type="range"
              aria-label="Position"
              aria-valuetext={`${clock(time)} of ${clock(length)}`}
              min={0}
              max={length || 1}
              step={0.1}
              value={Math.min(time, length || 1)}
              onChange={(event) => seek(Number(event.target.value))}
              className="folio-range block h-8 w-full cursor-pointer accent-foreground"
            />
            <div className="flex items-center justify-between font-sans text-[0.8em] tabular-nums text-muted-foreground">
              <span>{clock(time)}</span>
              <button type="button" onClick={changeSpeed} aria-label={`Speed ${speed}, change`} className="-my-2 min-h-11 min-w-11 cursor-pointer px-3 text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-primary">{speed}×</button>
              <span>{length ? clock(length) : ""}</span>
            </div>
          </div>
        </div>
      )}
      {follows ? (
        <ol ref={list} className="no-scrollbar relative max-h-[26rem] overflow-y-auto py-1">
          {lines.map((line, index) => (
            <li key={index} className="relative">
              <button
                type="button"
                onClick={() => { seek(line.start); if (!playing) toggle() }}
                aria-current={index === current}
                className={`w-full cursor-pointer py-1 pl-4 text-left text-[1.12em] leading-[1.5] transition-colors duration-300 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary ${index === current ? "text-foreground" : "text-muted-foreground"}`}
              >
                {index === current && <span aria-hidden className="absolute left-0 top-1 h-[1.5em] w-[3px] bg-foreground" />}
                {line.speaker && <span className="block font-sans text-[0.75em] uppercase tracking-[0.08em] text-muted-foreground">{line.speaker}</span>}
                {line.text}
              </button>
            </li>
          ))}
        </ol>
      ) : transcript && (
        url ? (
          <details open={!url}>
            <summary className="flex min-h-11 w-fit cursor-pointer items-center font-sans text-[0.9em] underline decoration-border underline-offset-4 hover:decoration-foreground">Read the words</summary>
            <p className="max-w-[60ch] whitespace-pre-wrap py-3 text-[1.12em] leading-[1.5]">{transcript}</p>
          </details>
        ) : <p className="max-w-[60ch] whitespace-pre-wrap text-[1.12em] leading-[1.5]">{transcript}</p>
      )}
      {attribution && <p className={CREDIT_CLASS}>{attribution}</p>}
    </div>
  )
}
