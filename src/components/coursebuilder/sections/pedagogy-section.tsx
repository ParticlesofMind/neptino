"use client"

import { useRef, type KeyboardEvent, type PointerEvent } from "react"
import { SetupColumn, SetupPanelLayout, SetupSection, mapPedagogyLayoutToPos, useCourseSetting } from "@/components/coursebuilder"
import { getPedagogyApproach } from "./pedagogy-approach"
import { SectionBody } from "./section-body"

type Position = { x: number; y: number }

const PRESETS = [
  { label: "Traditional", x: -75, y: -75 },
  { label: "Guided Discovery", x: -25, y: 75 },
  { label: "Balanced", x: 0, y: 0 },
  { label: "Progressive", x: 75, y: 75 },
]

const DETAILS = [
  ["Focus", "coreFocus"],
  ["The teacher", "teacherRole"],
  ["The students", "studentRole"],
  ["Working together", "interactions"],
  ["Activities", "activitiesMethods"],
  ["Assessment", "assessment"],
  ["The classroom", "classroomEnvironment"],
] as const

const AXIS_LABEL = "pointer-events-none absolute font-sans text-[13px] font-medium text-foreground/80"

const read = (layout: Record<string, unknown>) => ({ position: mapPedagogyLayoutToPos(layout) as Position | null })
const write = ({ position }: { position: Position | null }) => (position ? { pedagogy: position } : {})
const clamp = (value: number) => Math.round(Math.max(-100, Math.min(100, value)))

function ApproachMap({ position, onChange }: { position: Position | null; onChange: (position: Position) => void }) {
  const dragging = useRef(false)
  const { x, y } = position ?? { x: 0, y: 0 }

  function moveToPointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    onChange({
      x: clamp(((event.clientX - rect.left) / rect.width) * 200 - 100),
      y: clamp(100 - ((event.clientY - rect.top) / rect.height) * 200),
    })
  }

  function moveWithArrows(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 20 : 5
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key]
    if (!move) return
    event.preventDefault()
    onChange({ x: clamp(x + move[0]), y: clamp(y + move[1]) })
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Teaching approach"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={x}
      aria-valuetext={position ? `${getPedagogyApproach(x, y).title}. Essentialist to progressive ${x}, behaviorist to constructivist ${y}` : "Not chosen yet"}
      onKeyDown={moveWithArrows}
      onPointerDown={(event) => {
        dragging.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        moveToPointer(event)
      }}
      onPointerMove={(event) => { if (dragging.current) moveToPointer(event) }}
      onPointerUp={() => { dragging.current = false }}
      onPointerCancel={() => { dragging.current = false }}
      className="relative h-72 cursor-crosshair touch-none select-none rounded-2xl bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-80"
    >
      <span aria-hidden className="absolute inset-y-10 left-1/2 w-px bg-foreground/20" />
      <span aria-hidden className="absolute inset-x-3 top-1/2 h-px bg-foreground/20" />
      <span className={`${AXIS_LABEL} left-1/2 top-3 -translate-x-1/2`}>Constructivist</span>
      <span className={`${AXIS_LABEL} bottom-3 left-1/2 -translate-x-1/2`}>Behaviorist</span>
      <span className={`${AXIS_LABEL} bottom-[calc(50%+6px)] left-3`}>Essentialist</span>
      <span className={`${AXIS_LABEL} bottom-[calc(50%+6px)] right-3`}>Progressive</span>
      {position && (
        <span
          aria-hidden
          className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-background bg-primary shadow-md"
          style={{ left: `${(x + 100) / 2}%`, top: `${(100 - y) / 2}%` }}
        />
      )}
    </div>
  )
}

export function PedagogySection({ courseId }: { courseId: string | null }) {
  const { value, change } = useCourseSetting({ courseId, column: "course_layout", read, write })
  const position = value?.position ?? null
  const approach = position && getPedagogyApproach(position.x, position.y)

  return (
    <SetupSection title="Pedagogy" description="How you like to teach. The AI follows this when it drafts tasks.">
      {!value ? <SectionBody loading /> : <SetupPanelLayout>
        <SetupColumn className="space-y-5">
          <div role="group" aria-label="Starting points" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PRESETS.map(({ label, x, y }) => {
              const selected = position?.x === x && position.y === y
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => change({ position: { x, y } })}
                  className={`min-h-11 rounded-lg border px-2 font-sans text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary ${selected ? "border-primary bg-accent text-accent-foreground" : "border-border hover:bg-muted"}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <ApproachMap position={position} onChange={(next) => change({ position: next })} />
          <p className="text-[15px] leading-relaxed text-muted-foreground">Pick a starting point, or tap anywhere on the map.</p>
        </SetupColumn>

        <SetupColumn>
          {approach ? (
            <>
              <h3 className="text-xl">{approach.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{approach.mood}</p>
              <dl className="mt-5 space-y-4">
                {DETAILS.map(([label, key]) => (
                  <div key={key}>
                    <dt className="text-sm font-medium">{label}</dt>
                    <dd className="mt-0.5 text-base leading-relaxed text-foreground/85">{approach[key]}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="text-base text-muted-foreground">Choose an approach to see what it means in class.</p>
          )}
        </SetupColumn>
      </SetupPanelLayout>}
    </SetupSection>
  )
}
