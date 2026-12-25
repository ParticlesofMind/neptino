"use client"

import { Stage } from "@/components/student/activities/scene/stage"
import { readString } from "@/lib/student-work/card-content"
import { readDebate } from "@/lib/student-work/debate"
import { readScene, sceneAsks } from "@/lib/student-work/scene"
import { lastWord, readVerse } from "@/lib/student-work/verse"
import type { CardType } from "../../types"

type Content = Record<string, unknown>

const count = (amount: number, word: string) => `${amount} ${word}${amount === 1 ? "" : "s"}`

function ScenePicture({ content }: { content: Content }) {
  const script = readScene(content)
  const asks = sceneAsks(script).length
  const first = script.steps.find((step) => step.kind === "line")
  const isNight = script.stage !== "daylight"
  return (
    <div className="relative h-full min-h-56 overflow-hidden bg-[#0d0907]">
      <Stage script={script} distance={Math.min(script.distance, 30)} speaker="" isSilent={false} />
      <div className={`relative px-4 pb-16 pt-3 ${isNight ? "bg-gradient-to-b from-[#120b07] to-transparent text-[#f6ead6]" : "bg-gradient-to-b from-[#f4f1e6] to-transparent text-[#211a14]"}`}>
        <p className="text-xs font-semibold">{count(script.steps.length - asks, "line")}, {count(asks, "decision")}</p>
        {first && <p className="mt-1 line-clamp-2 whitespace-pre-line text-base font-light leading-snug">{first.text}</p>}
      </div>
    </div>
  )
}

function VersePicture({ content }: { content: Content }) {
  const { lines } = readVerse(content)
  return (
    <ol className="space-y-1 px-4 py-3 text-[13px] leading-snug">
      {lines.map(({ text, rhyme, beat }, index) => {
        const { before, word, after } = lastWord(text)
        return (
          <li key={index} className="flex justify-between gap-4">
            <span className="min-w-0 [overflow-wrap:anywhere]">{before}<span className={rhyme ? "font-semibold" : ""}>{word}</span>{after}</span>
            <span className="shrink-0 text-muted-foreground">{beat.length > 0 ? count(beat.filter(({ isStrong }) => isStrong).length, "beat") : rhyme}</span>
          </li>
        )
      })}
    </ol>
  )
}

function DebatePicture({ content }: { content: Content }) {
  const { positions } = readDebate(content)
  return (
    <div className="space-y-3 px-4 py-3">
      <p className="text-base font-semibold leading-snug">{readString(content.prompt)}</p>
      <ul className="space-y-1.5">
        {positions.map(({ id, label }) => <li key={id} className="rounded-lg border border-border px-3 py-2 text-[13px] leading-snug">{label}</li>)}
      </ul>
    </div>
  )
}

/** A scene, poem or debate on the lesson page: a still picture of what students can open and use. */
export function ActivityPicture({ cardType, content }: { cardType: CardType; content: Content }) {
  if (cardType === "scene") return <ScenePicture content={content} />
  if (cardType === "verse") return <VersePicture content={content} />
  return <DebatePicture content={content} />
}
