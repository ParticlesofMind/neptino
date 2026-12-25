"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { records, type ViewerProps } from "./parts"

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

  return (
    <div className="@container ink">
      {url && (
        <div className="flex items-center gap-4 px-4 py-6 @2xl:gap-6 @2xl:px-8">
          <audio
            ref={audio}
            src={url}
            preload="metadata"
            onLoadedMetadata={(event) => { if (Number.isFinite(event.currentTarget.duration)) setLength(event.currentTarget.duration) }}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle} className="flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground text-background transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary @2xl:h-20 @2xl:w-20">
            {playing ? <Pause aria-hidden className="h-7 w-7 fill-current" /> : <Play aria-hidden className="ml-1 h-7 w-7 fill-current" />}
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
              className="block h-11 w-full cursor-pointer accent-primary"
            />
            <div className="flex items-center justify-between font-sans text-sm tabular-nums text-muted-foreground">
              <span>{clock(time)}</span>
              <button type="button" onClick={changeSpeed} aria-label={`Speed ${speed}, change`} className="-my-2 min-h-11 min-w-11 cursor-pointer rounded-lg px-3 font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">{speed}×</button>
              <span>{length ? clock(length) : ""}</span>
            </div>
          </div>
        </div>
      )}
      {follows ? (
        <ol ref={list} className="no-scrollbar relative max-h-[26rem] space-y-1 overflow-y-auto border-t border-border px-2 py-6 font-voice @2xl:px-6">
          {lines.map((line, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => { seek(line.start); if (!playing) toggle() }}
                aria-current={index === current}
                className={`w-full cursor-pointer rounded-lg px-2 py-1.5 text-left text-[clamp(1.375rem,3.6cqi,2rem)] leading-[1.3] transition-colors duration-300 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary ${index === current ? "text-foreground" : "text-muted-foreground/70"}`}
              >
                {line.speaker && <span className="block font-sans text-sm text-primary">{line.speaker}</span>}
                {line.text}
              </button>
            </li>
          ))}
        </ol>
      ) : transcript && (
        <details open={!url} className="border-t border-border px-4 @2xl:px-8">
          <summary className="flex min-h-14 cursor-pointer items-center font-sans text-base font-medium">Read the words</summary>
          <p className="max-w-[60ch] whitespace-pre-wrap pb-6 text-[17px] leading-relaxed">{transcript}</p>
        </details>
      )}
    </div>
  )
}
