"use client"

import { Component, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import dynamic from "next/dynamic"
import { ArrowLeft, ArrowRight, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NAME_CLASS } from "@/components/student/material/parts"
import { readString } from "@/lib/student-work/card-content"
import { readStops, type SceneStop } from "./scene"
import type { SceneHandle } from "./playhouse-scene"
import { useNearScreen } from "./use-near-screen"

const PlayhouseScene = dynamic(() => import("./playhouse-scene"), { ssr: false })

let webgl: boolean | null = null
function canDraw3D() {
  webgl ??= Boolean(document.createElement("canvas").getContext("webgl2"))
  return webgl
}

/** Whether this device can draw 3D. */
export function use3D() {
  return useSyncExternalStore(() => () => {}, canDraw3D, () => true)
}

export class DrawingBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function StopList({ stops }: { stops: SceneStop[] }) {
  return (
    <ol className="space-y-4">
      {stops.map((stop, index) => (
        <li key={index}>
          <p className="text-[17px] font-semibold">{index + 1}. {stop.label}</p>
          <p className="mt-1 text-[17px] leading-relaxed">{stop.description}</p>
        </li>
      ))}
    </ol>
  )
}

const CONTROL_CLASS = "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-primary"

/** A place to look around in 3D, with stops the teacher wrote about. */
export function SceneView({ content }: { content: Record<string, unknown> }) {
  const stops = readStops(content)
  const [active, setActive] = useState<number | null>(null)
  const [frame, near] = useNearScreen<HTMLDivElement>()
  const handle = useRef<SceneHandle>(null)
  const drawable = use3D()
  const title = readString(content.title).trim() || "An Elizabethan playhouse"
  // Shown once above the card by the lesson. Under the model only what the student chose changes.
  const prompt = readString(content.prompt).trim()
  const stop = active === null ? null : stops[active]
  const list = <StopList stops={stops} />

  return (
    <div className="space-y-4">
      {prompt && <p className="whitespace-pre-wrap text-[17px] leading-relaxed [overflow-wrap:anywhere]">{prompt}</p>}
      {drawable ? (
        <DrawingBoundary fallback={list}>
          <div className="overflow-hidden rounded-2xl border border-border bg-background paper:-mx-4 paper:rounded-none paper:border-0">
            <div ref={frame} className="relative isolate h-[min(62dvh,26rem)] paper:h-[68dvh]! bg-[#dfe9f3] bg-[url(/lesson-cards/playhouse.webp)] bg-cover bg-center sm:h-[min(70dvh,34rem)]">
              {near && <PlayhouseScene stops={stops} active={active} onChoose={setActive} handle={handle} label={title} />}
              <div className="absolute bottom-3 right-3 z-30 flex gap-2">
                <button type="button" aria-label="Turn left" className={CONTROL_CLASS} onClick={() => handle.current?.turn(-30)}><ArrowLeft aria-hidden className="h-5 w-5" /></button>
                <button type="button" aria-label="Turn right" className={CONTROL_CLASS} onClick={() => handle.current?.turn(30)}><ArrowRight aria-hidden className="h-5 w-5" /></button>
                <button type="button" aria-label="Move closer" className={CONTROL_CLASS} onClick={() => handle.current?.zoom(0.75)}><Plus aria-hidden className="h-5 w-5" /></button>
                <button type="button" aria-label="Move back" className={CONTROL_CLASS} onClick={() => handle.current?.zoom(1.33)}><Minus aria-hidden className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="border-t border-border px-4 py-4 sm:px-6">
              {stop && (
                <div key={active} className="min-h-24 animate-fade-up pages:min-h-0!" aria-live="polite">
                  <p className={NAME_CLASS}>{stop.label}</p>
                  <p className="mt-1.5 text-[17px] leading-relaxed pages:text-base!">{stop.description}</p>
                </div>
              )}
              <div className={`flex flex-wrap items-center gap-2 ${stop ? "mt-3" : ""}`}>
                {active === null || !stop ? (
                  <>
                    <Button type="button" onClick={() => setActive(0)}>Start the tour</Button>
                    <span className="px-1 font-sans text-sm text-muted-foreground">{stops.length} stops</span>
                  </>
                ) : (
                  <>
                    <Button type="button" variant="outline" disabled={active === 0} onClick={() => setActive(active - 1)}>Back</Button>
                    <Button type="button" disabled={active === stops.length - 1} onClick={() => setActive(active + 1)}>Next</Button>
                    <span className="px-1 font-sans text-sm tabular-nums text-muted-foreground">{active + 1} of {stops.length}</span>
                    <Button type="button" variant="ghost" className="ml-auto" onClick={() => setActive(null)}>See it all</Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </DrawingBoundary>
      ) : list}
    </div>
  )
}
