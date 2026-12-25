import { stageAt, type SceneScript } from "@/lib/student-work/scene"

const WIDTH = 320
const HEIGHT = 96

/** The scene as a line: high where the two stand close, low where they are apart. */
export function Closeness({ script, directions }: { script: SceneScript; directions: Record<string, string> }) {
  const lines = script.steps.flatMap((step, index) => (step.kind === "line" ? [stageAt(script, directions, index).distance] : []))
  if (lines.length < 2) return null
  const points = lines.map((distance, index) => ({
    x: 8 + (index / (lines.length - 1)) * (WIDTH - 16),
    y: 10 + (distance / 100) * (HEIGHT - 20),
  }))
  const path = points.map(({ x, y }, index) => {
    const before = points[index - 1]
    if (!before) return `M${x} ${y}`
    const middle = (before.x + x) / 2
    return `C${middle} ${before.y} ${middle} ${y} ${x} ${y}`
  }).join(" ")

  return (
    <figure>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="How close they stand, line by line" className="h-auto w-full">
        <path d={path} fill="none" stroke="#e0b070" strokeWidth={2.5} strokeLinecap="round" />
        {points.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r={3.5} fill="#f6ead6" />)}
      </svg>
      <figcaption className="flex justify-between font-sans text-sm text-[#cbb9a2]">
        <span>First line</span><span>How close they stand</span><span>Last line</span>
      </figcaption>
    </figure>
  )
}
