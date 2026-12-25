"use client"

import { useEffect, useMemo, useState } from "react"
import { Drum } from "lucide-react"
import { Button } from "@/components/ui/button"
import { beatKey, readVerse, type Syllable, type VerseLine } from "@/lib/student-work/verse"
import type { ActivityProps } from "./activity-props"
import { BEAT_MS, playBeats } from "./drum"

const NUMBERS = ["No", "One", "Two", "Three", "Four"]

/** The syllables with their places in the line, a word at a time, so a word never splits across two rows. */
function byWord(beat: Syllable[]) {
  const words: { syllable: Syllable; index: number }[][] = [[]]
  beat.forEach((syllable, index) => {
    words.at(-1)!.push({ syllable, index })
    if (syllable.endsWord && index < beat.length - 1) words.push([])
  })
  return words
}

/** One line of verse. The student marks the strong syllables, hears their own version, and checks it. */
function BeatLine({ line, given, isSolved, readOnly, onMark, onSolve }: {
  line: VerseLine
  given: string
  isSolved: boolean
  readOnly: boolean
  onMark: (beats: string) => void
  onSolve: () => void
}) {
  const [playing, setPlaying] = useState<number | null>(null)
  const [message, setMessage] = useState("")
  /** Shown from the second wrong check on: where to listen again. */
  const [doubtful, setDoubtful] = useState<number[]>([])
  const [checks, setChecks] = useState(0)
  const key = beatKey(line.beat)
  const words = byWord(line.beat)

  useEffect(() => {
    if (playing === null) return
    const timer = setTimeout(() => setPlaying(playing + 1 < line.beat.length ? playing + 1 : null), BEAT_MS)
    return () => clearTimeout(timer)
  }, [playing, line.beat.length])

  function play() {
    playBeats([...given].map((beat) => beat === "1"))
    setPlaying(0)
  }

  function mark(index: number) {
    onMark([...given].map((beat, place) => (place === index ? (beat === "1" ? "0" : "1") : beat)).join(""))
    setDoubtful((places) => places.filter((place) => place !== index))
    setMessage("")
  }

  function check() {
    const wrong = [...key].flatMap((beat, index) => (beat === given[index] ? [] : [index]))
    if (wrong.length === 0) {
      setMessage("")
      onSolve()
      return
    }
    setChecks(checks + 1)
    setDoubtful(checks > 0 ? wrong : [])
    const amount = `${NUMBERS[wrong.length] ?? wrong.length} ${wrong.length === 1 ? "syllable doesn’t" : "syllables don’t"} sit right yet.`
    setMessage(checks > 0 ? `${amount} They’re underlined. Say the line as if you meant it.` : `${amount} Play it, and say the line along with the drum.`)
  }

  return (
    <li className="border-t border-border py-7 first:border-t-0 first:pt-0">
      <p className="font-voice text-[1.5rem] leading-snug sm:text-[1.9rem]">{line.text}</p>
      {line.by && <p className="mt-1 text-[15px] text-muted-foreground">{line.by}</p>}
      <div role="group" aria-label="Syllables. Choose the strong ones." className="mt-5 flex flex-wrap gap-x-2 gap-y-3">
        {words.map((word) => (
          <span key={word[0]!.index} className="inline-flex">
            {word.map(({ syllable, index }) => {
              const isStrong = given[index] === "1"
              return (
                <button
                  key={index}
                  type="button"
                  disabled={readOnly || isSolved}
                  aria-pressed={isStrong}
                  onClick={() => mark(index)}
                  className="flex min-h-16 min-w-11 flex-col items-center justify-end gap-1.5 rounded-lg px-1.5 pb-1 focus-visible:outline-2 focus-visible:outline-primary enabled:cursor-pointer enabled:hover:bg-muted"
                >
                  <span aria-hidden className="flex h-8 items-center">
                    <span className={`rounded-full transition-all duration-200 ${isStrong ? "h-7 w-7 bg-primary" : "h-2.5 w-2.5 bg-foreground/25"} ${playing === index ? "scale-125 ring-4 ring-primary/25" : ""}`} />
                  </span>
                  <span className={`text-[17px] leading-tight ${isStrong ? "font-bold" : ""} ${doubtful.includes(index) ? "underline decoration-dashed decoration-2 underline-offset-4" : ""}`}>
                    {syllable.text}{syllable.endsWord ? "" : "-"}
                  </span>
                </button>
              )
            })}
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={play} disabled={!given.includes("1")}><Drum aria-hidden className="h-4 w-4" /> {isSolved ? "Play it" : "Play my version"}</Button>
        {!isSolved && !readOnly && <Button onClick={check} disabled={!given.includes("1")}>Check</Button>}
      </div>
      <p role="status" className={`mt-3 max-w-2xl text-[17px] leading-relaxed ${message || isSolved ? "" : "sr-only"}`}>{isSolved ? line.note || "That’s the beat." : message}</p>
    </li>
  )
}

/** Verse to hear: mark where the beat falls, and listen to it on a drum. A new line opens when the last one is right. */
export function Beats({ card, response, onChange, readOnly }: ActivityProps) {
  const verse = useMemo(() => readVerse(card.content), [card.content])
  const lines = verse.lines.flatMap((line, index) => (line.beat.length > 0 ? [{ line, index }] : []))
  const found = response.found ?? []
  const next = lines.findIndex(({ index }) => !found.includes(index))
  const shown = readOnly || next === -1 ? lines : lines.slice(0, next + 1)

  return (
    <div>
      <ol>
        {shown.map(({ line, index }) => (
          <BeatLine
            key={index}
            line={line}
            given={(response.beats?.[index] ?? "").padEnd(line.beat.length, "0").slice(0, line.beat.length)}
            isSolved={found.includes(index)}
            readOnly={readOnly}
            onMark={(beats) => onChange({ ...response, beats: { ...response.beats, [index]: beats } })}
            onSolve={() => onChange({ ...response, found: [...found, index] })}
          />
        ))}
      </ol>
      {next === -1 && (verse.foundTitle || verse.foundText) && (
        <div className="border-t border-border pt-6 motion-safe:animate-fade-up">
          {verse.foundTitle && <p className="text-2xl font-semibold leading-tight">{verse.foundTitle}</p>}
          {verse.foundText && <p className="mt-2 whitespace-pre-wrap text-[17px] leading-relaxed">{verse.foundText}</p>}
        </div>
      )}
      {next !== -1 && lines.length > 1 && !readOnly && <p className="text-[15px] text-muted-foreground">Line {next + 1} of {lines.length}</p>}
    </div>
  )
}
