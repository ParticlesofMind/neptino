"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import type { StudentResponse } from "@/lib/student-work/response"
import { allFound, hasBeats, lastWord, nextPair, readVerse } from "@/lib/student-work/verse"
import type { ActivityProps } from "./activity-props"
import { Beats } from "./beats"

/** One quiet colour for each rhyme, dark enough to read as text. */
const COLOURS = ["#2f6690", "#9a4f3f", "#3f7355", "#7a5c99", "#8a6a1f", "#a3466b", "#3d7680", "#5d6470"]

/** A passage to take apart, by its beat or by its rhymes. */
export function Verse(props: ActivityProps) {
  return hasBeats(readVerse(props.card.content)) ? <Beats {...props} /> : <Rhymes {...props} />
}

/** Find the lines that rhyme, see the shape they make, then change a line and see it break. */
function Rhymes({ card, response, onChange, readOnly }: ActivityProps) {
  const verse = useMemo(() => readVerse(card.content), [card.content])
  const found = response.found ?? []
  const isFound = allFound(verse, response)
  const [picked, setPicked] = useState<number | null>(null)
  const [message, setMessage] = useState("")

  const letters = [...new Set(verse.lines.map((line) => line.rhyme))]
  const colourOf = (index: number) => COLOURS[letters.indexOf(verse.lines[index]!.rhyme) % COLOURS.length]
  const swapped = verse.swap?.options.find((option) => option.id === response.swap)
  const broken = swapped && !swapped.keepsRhyme ? verse.lines[verse.swap!.line]?.rhyme : undefined

  const save = (change: Partial<StudentResponse>) => onChange({ ...response, ...change })

  function pick(index: number) {
    if (picked === null || picked === index) {
      setPicked(picked === index ? null : index)
      setMessage("")
      return
    }
    const [first, second] = [verse.lines[picked]!, verse.lines[index]!]
    const words = `‘${lastWord(first.text).word}’ and ‘${lastWord(second.text).word}’`
    if (first.rhyme && first.rhyme === second.rhyme) {
      save({ found: [...new Set([...found, picked, index])] })
      setMessage(`Yes: ${words}.`)
    } else {
      setMessage(`${words} don’t rhyme. Say them both aloud and listen to how they end.`)
    }
    setPicked(null)
  }

  function help() {
    const pair = nextPair(verse, found)
    if (!pair) return
    setPicked(pair[0])
    setMessage(`Here is one half. Which line ends with a sound like ‘${lastWord(verse.lines[pair[0]]!.text).word}’?`)
  }

  const partStarts = new Map<number, string>()
  verse.parts.reduce((start, part) => { partStarts.set(start, part.label); return start + part.lines }, 0)

  return (
    <div>
      <ol className="mx-auto max-w-2xl">
        {verse.lines.map((line, index) => {
          const isSwapped = index === verse.swap?.line && swapped
          const text = isSwapped ? swapped.text : line.text
          const { before, word, after } = lastWord(text)
          const isLoose = broken !== undefined && line.rhyme === broken
          const shown = found.includes(index) && !isLoose
          const startsPart = isFound && partStarts.has(index)
          const saysName = line.by && line.by !== verse.lines[index - 1]?.by
          return (
            <li key={index} className={`transition-[padding] duration-700 ease-out ${startsPart && index > 0 ? "pt-6" : ""}`}>
              {startsPart && <p className="pb-1 font-sans text-sm font-semibold text-muted-foreground">{partStarts.get(index)}</p>}
              <button
                type="button"
                disabled={readOnly || isFound}
                aria-pressed={picked === index}
                onClick={() => pick(index)}
                className={`block w-full rounded-r-lg border-l-4 px-3 py-2 pages:py-0.5! text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-primary ${
                  picked === index ? "bg-accent" : isFound || readOnly ? "" : "cursor-pointer hover:bg-muted"
                } ${isSwapped ? "bg-accent" : ""}`}
                style={{ borderColor: shown ? colourOf(index) : "transparent" }}
              >
                {saysName && <span className="block font-sans text-[13px] font-semibold text-muted-foreground">{line.by}</span>}
                <span className="font-voice text-[1.2rem] leading-relaxed sm:text-[1.4rem] pages:text-xl! pages:leading-normal!">
                  {before}
                  <span
                    className={`transition-colors duration-500 ${shown ? "font-bold" : isLoose ? "font-bold underline decoration-dashed decoration-2 underline-offset-4" : ""}`}
                    style={{ color: shown ? colourOf(index) : undefined }}
                  >{word}</span>
                  {after}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {!isFound && !readOnly && (
        <div className="mt-4 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="min-w-0 flex-1 basis-56 text-base leading-relaxed">
            {message || (picked === null ? "Tap a line, then the line it rhymes with." : `What rhymes with ‘${lastWord(verse.lines[picked]!.text).word}’?`)}
          </p>
          <Button variant="outline" onClick={help}>Help me</Button>
        </div>
      )}

      {isFound && (
        <div className="mt-8 border-t border-border pt-6 motion-safe:animate-fade-up">
          {verse.foundTitle && <p className="text-2xl font-semibold leading-tight">{verse.foundTitle}</p>}
          {verse.foundText && <p className="mt-2 whitespace-pre-wrap text-[17px] leading-relaxed">{verse.foundText}</p>}
        </div>
      )}

      {isFound && verse.swap && (
        <div className="mt-8">
          <p className="text-lg font-semibold leading-snug">{verse.swap.prompt}</p>
          <div className="mt-3 grid gap-2.5">
            {verse.swap.options.map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={readOnly}
                aria-pressed={option.id === response.swap}
                onClick={() => save({ swap: option.id })}
                className={`min-h-12 rounded-xl border px-4 py-3 text-left text-[17px] leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${option.id === response.swap ? "border-primary bg-accent" : "cursor-pointer border-border bg-background hover:border-foreground/25"}`}
              >
                {option.text}
              </button>
            ))}
          </div>
          {swapped && <p role="status" className="mt-4 text-[17px] leading-relaxed">{swapped.note}</p>}
        </div>
      )}
    </div>
  )
}
