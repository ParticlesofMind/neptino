"use client"

import { readRecords } from "@/components/lesson-cards/model"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { ItemList } from "./item-list"
import { StudioFieldGrid, StudioNumberInput, StudioSection, StudioTextarea } from "./studio-primitives"

const percent = (part: number, whole: number) => Math.round(Math.min(100, Math.max(0, (part / whole) * 100)) * 10) / 10

/** Places on a picture that students tap to read about. x and y are percentages of the picture. */
export function ImageSpots({ url, value, onChange }: { url: string; value: unknown; onChange: (spots: Record<string, unknown>[]) => void }) {
  const spots = readRecords(value)
  return (
    <StudioSection label="Spots to tap" description="Tap the picture where you want a spot. Students tap it to read more.">
      <div className="relative w-fit max-w-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- "Add spot" below does the same from a keyboard. */}
        <img
          src={url}
          alt="Your picture. Tap it to add a spot."
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect()
            onChange([...spots, { x: percent(event.clientX - box.left, box.width), y: percent(event.clientY - box.top, box.height), label: "", description: "" }])
          }}
          className="max-h-[60dvh] max-w-full cursor-crosshair rounded-lg"
        />
        {spots.map((spot, index) => (
          <span
            key={index}
            aria-hidden
            className="pointer-events-none absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary font-sans text-[13px] font-semibold text-white shadow-md"
            style={{ left: `${readNumber(spot.x, 50)}%`, top: `${readNumber(spot.y, 50)}%` }}
          >
            {index + 1}
          </span>
        ))}
      </div>
      <ItemList noun="spot" items={spots} onChange={onChange} create={() => ({ x: 50, y: 50, label: "", description: "" })}>
        {(spot, update) => (
          <>
            <Field label="Name"><Input value={readString(spot.label)} onChange={(event) => update({ label: event.target.value })} /></Field>
            <StudioTextarea label="What to say" value={readString(spot.description)} onChange={(event) => update({ description: event.target.value })} />
            <StudioFieldGrid className="grid-cols-2">
              <StudioNumberInput label="From the left, %" value={readNumber(spot.x, 50)} max={100} onChange={(x) => update({ x })} />
              <StudioNumberInput label="From the top, %" value={readNumber(spot.y, 50)} max={100} onChange={(y) => update({ y })} />
            </StudioFieldGrid>
          </>
        )}
      </ItemList>
    </StudioSection>
  )
}
