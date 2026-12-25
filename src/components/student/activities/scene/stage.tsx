import type { SceneScript } from "@/lib/student-work/scene"
import { Backdrop, Crowd } from "./backdrop"
import { Figure } from "./figures"

const COLOURS = { candle: ["#f0b56b", "#eaa29a"], forest: ["#bcd6e6", "#d6c6e8"], daylight: ["#8a4f1d", "#8a3a3a"] } as const

export const speakerColour = (script: SceneScript, id: string) =>
  COLOURS[script.stage][script.cast?.[1].id === id ? 1 : 0]

/** Two people on a stage. At distance 0 raised palms meet in the middle. */
export function Stage({ script, distance, speaker, isSilent }: {
  script: SceneScript
  distance: number
  speaker: string
  isSilent: boolean
}) {
  const isNight = script.stage !== "daylight"
  const near = Math.max(0, 1 - distance / 40)
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden [--figure:6.75rem] sm:[--figure:9.5rem]">
      <Backdrop stage={script.stage} hasGuests={script.hasGuests} />
      {(["left", "right"] as const).map((who, index) => {
        const isLit = isSilent || speaker === "" || speaker === script.cast?.[index]?.id
        return (
          <div
            key={who}
            className="absolute bottom-[4%] h-[calc(var(--figure)*2)] w-[var(--figure)] transition-transform duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              // The palm sits at 94% of the drawing, so the two drawings overlap a little when they touch.
              [who === "left" ? "right" : "left"]: "calc(50% - var(--figure) * 0.055)",
              transform: `translateX(calc(${who === "left" ? -1 : 1} * ${distance / 100} * clamp(3.5rem, 22vw, 13rem)))`,
            }}
          >
            <Figure who={who} look={script.cast?.[index].look ?? (index ? "woman" : "gallant")} arms={script.arms} light={isNight ? COLOURS[script.stage][index]! : "#f7e8c6"} fill={isNight ? "#130b07" : index ? "#5b2f30" : "#33302f"} isLit={isLit} />
          </div>
        )
      })}
      {script.stage === "candle" && script.arms === "raised" && (
        <div
          className={`absolute bottom-[calc(4%+var(--figure)*1.55)] left-1/2 h-40 w-40 -translate-x-1/2 translate-y-1/2 rounded-full transition-opacity duration-[1600ms] ${isSilent ? "motion-safe:animate-pulse" : ""}`}
          style={{ background: "radial-gradient(closest-side, #ffe3b3, #f0b56b55 45%, transparent)", opacity: near * 0.75, mixBlendMode: "screen" }}
        />
      )}
      {!isNight && <Crowd />}
    </div>
  )
}
