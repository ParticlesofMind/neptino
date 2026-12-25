"use client"

import { useRef, useState, type PointerEvent } from "react"
import { ZoomIn, ZoomOut } from "lucide-react"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { Caption, records, RoundButton, Stepper, type ViewerProps } from "./parts"

interface Look { zoom: number; x: number; y: number }

const WHOLE: Look = { zoom: 1, x: 0, y: 0 }
const MAX_ZOOM = 5
const CLOSE_UP = 2.6

/** Offsets are fractions of the frame, so they hold at any size. The picture always covers its frame. */
const within = ({ zoom, x, y }: Look): Look => {
  const scale = Math.min(MAX_ZOOM, Math.max(1, zoom))
  const keep = (offset: number) => Math.min(0, Math.max(1 - scale, offset))
  return { zoom: scale, x: keep(x), y: keep(y) }
}
const centredOn = (px: number, py: number, zoom: number) => within({ zoom, x: 0.5 - px * zoom, y: 0.5 - py * zoom })

/** A picture to look into: pinch, drag or use the buttons, or tap a numbered spot to go there. */
export function Picture({ content }: ViewerProps) {
  const url = readString(content.url)
  const spots = records(content.hotspots).map((spot) => ({
    x: readNumber(spot.x, 50) / 100,
    y: readNumber(spot.y, 50) / 100,
    label: readString(spot.label),
    description: readString(spot.description),
  }))
  const [ratio, setRatio] = useState(1.5)
  const [look, setLook] = useState<Look>(WHOLE)
  const [spot, setSpot] = useState(-1)
  const [held, setHeld] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())

  if (!url) return null
  const zoomed = look.zoom > 1

  const show = (index: number) => {
    setSpot(index)
    const target = spots[index]
    setLook(target ? centredOn(target.x, target.y, CLOSE_UP) : WHOLE)
  }
  const zoomBy = (factor: number, cx = 0.5, cy = 0.5) =>
    setLook((now) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(1, now.zoom * factor))
      const change = zoom / now.zoom
      return within({ zoom, x: cx - (cx - now.x) * change, y: cy - (cy - now.y) * change })
    })

  function movePointer(event: PointerEvent) {
    const from = pointers.current.get(event.pointerId)
    const box = frame.current?.getBoundingClientRect()
    if (!from || !box) return
    const to = { x: event.clientX, y: event.clientY }
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
    pointers.current.set(event.pointerId, to)
    if (other) {
      const before = Math.hypot(from.x - other.x, from.y - other.y)
      const after = Math.hypot(to.x - other.x, to.y - other.y)
      if (before > 0) zoomBy(after / before, ((to.x + other.x) / 2 - box.left) / box.width, ((to.y + other.y) / 2 - box.top) / box.height)
    } else if (zoomed) {
      setLook((now) => within({ ...now, x: now.x + (to.x - from.x) / box.width, y: now.y + (to.y - from.y) / box.height }))
    }
  }
  const release = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId)
    setHeld(pointers.current.size > 0)
  }

  const current = spots[spot]
  return (
    <figure className="@container ink">
      <div className={spots.length > 0 ? "@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_21rem]" : ""}>
        <div className="relative flex justify-center overflow-hidden">
          <div
            ref={frame}
            className={`relative overflow-hidden ${zoomed ? "touch-none cursor-grab active:cursor-grabbing" : "touch-pan-y"}`}
            style={{ aspectRatio: ratio, width: `min(100%, calc(var(--picture-height, 82dvh) * ${ratio}))` }}
            onPointerDown={(event) => {
              if ((event.target as Element).closest("button")) return
              pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
              event.currentTarget.setPointerCapture(event.pointerId)
              setHeld(true)
            }}
            onPointerMove={movePointer}
            onPointerUp={release}
            onPointerCancel={release}
          >
            <div
              className={`absolute inset-0 origin-top-left will-change-transform ${held ? "" : "transition-transform duration-900 ease-[cubic-bezier(0.22,1,0.36,1)]"}`}
              style={{ transform: `translate(${look.x * 100}%, ${look.y * 100}%) scale(${look.zoom})` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={readString(content.alt) || readString(content.title)}
                loading="lazy"
                draggable={false}
                onLoad={({ currentTarget: image }) => { if (image.naturalWidth) setRatio(image.naturalWidth / image.naturalHeight) }}
                className="h-full w-full select-none object-cover"
              />
              {spots.map((entry, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={entry.label || `Spot ${index + 1}`}
                  aria-pressed={index === spot}
                  onClick={() => show(index === spot ? -1 : index)}
                  className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
                  style={{ left: `${entry.x * 100}%`, top: `${entry.y * 100}%`, scale: String(1 / look.zoom) }}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full font-sans text-sm font-semibold shadow-[0_0_0_3px_rgb(0_0_0/0.35)] transition-colors ${index === spot ? "bg-primary text-primary-foreground" : "bg-white text-[#0e1116]"}`}>{index + 1}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="absolute bottom-3 right-3 flex gap-2">
            {zoomed && <RoundButton label="Show the whole picture" onClick={() => show(-1)}><ZoomOut aria-hidden className="h-5 w-5" /></RoundButton>}
            <RoundButton label="Look closer" disabled={look.zoom >= MAX_ZOOM} onClick={() => zoomBy(1.7)}><ZoomIn aria-hidden className="h-5 w-5" /></RoundButton>
          </div>
        </div>
        {spots.length > 0 && (
          <div className="flex min-h-44 flex-col gap-5 border-border px-4 py-5 @2xl:px-6 @4xl:justify-between @4xl:border-l">
            <div aria-live="polite" key={spot} className="animate-fade-up">
              <p className="text-xl font-semibold leading-snug">{current ? current.label : "Look closely"}</p>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                {current ? current.description : `Tap a number, or step through the ${spots.length === 1 ? "one detail" : `${spots.length} details`}.`}
              </p>
            </div>
            {spots.length > 1 ? <Stepper index={spot} count={spots.length} onChange={show} noun="detail" /> : null}
          </div>
        )}
      </div>
      <Caption content={content} />
    </figure>
  )
}
