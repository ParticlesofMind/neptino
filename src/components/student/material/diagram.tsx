"use client"

import { useState, type CSSProperties } from "react"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { records, type ViewerProps } from "./parts"
import { useInView } from "./use-in-view"

const NODE = { width: 168, height: 72 }
const PADDING = 28
/** Up to two boxes side by side fit a phone. Wider diagrams scroll sideways instead of becoming too small to read. */
const FITS_PHONE = 540
const SHORT_LABEL = 14

const LETTER = 8
const LINE = 18

/** Breaks the words on an arrow so that they fit between two boxes. */
function wrap(text: string, room: number): string[] {
  const letters = Math.max(9, Math.floor(room / LETTER))
  return text.split(/\s+/).reduce<string[]>((lines, word) => {
    const last = lines.at(-1)
    return last !== undefined && `${last} ${word}`.length <= letters ? [...lines.slice(0, -1), `${last} ${word}`] : [...lines, word]
  }, [])
}

const SHAPES: Record<string, string> = {
  rect: "rounded-xl",
  oval: "rounded-full",
  diamond: "[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)] px-8",
  hex: "[clip-path:polygon(12%_0,88%_0,100%_50%,88%_100%,12%_100%,0_50%)] px-6",
}

/** Ideas and how they connect. Tap one to see only what it touches. */
export function Diagram({ content }: ViewerProps) {
  const { ref, seen } = useInView<HTMLDivElement>()
  const [picked, setPicked] = useState<string | null>(null)
  const nodes = records(content.nodes).map((node) => ({ id: String(node.id), label: readString(node.label), x: readNumber(node.x, 0), y: readNumber(node.y, 0), shape: readString(node.shape, "rect") }))
  if (nodes.length === 0) return null
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const edges = records(content.edges).flatMap((edge) => {
    const from = byId.get(String(edge.from))
    const to = byId.get(String(edge.to))
    return from && to ? [{ from, to, label: readString(edge.label) }] : []
  })
  /** Two arrows between the same boxes share a line, so the way back has its words under it. */
  const isWayBack = (index: number) => edges.slice(0, index).some(({ from, to }) => from === edges[index]!.to && to === edges[index]!.from)
  const left = Math.min(...nodes.map(({ x }) => x)) - PADDING
  const top = Math.min(...nodes.map(({ y }) => y)) - PADDING
  const width = Math.max(...nodes.map(({ x }) => x)) + NODE.width + PADDING - left
  const height = Math.max(...nodes.map(({ y }) => y)) + NODE.height + PADDING - top
  const fits = width <= FITS_PHONE
  const isShort = fits && nodes.every(({ label }) => label.length <= SHORT_LABEL)
  const touches = (id: string) => !picked || id === picked || edges.some(({ from, to }) => (from.id === picked && to.id === id) || (to.id === picked && from.id === id))

  /** Where a line towards another node leaves this one, so arrowheads meet the edge. */
  const border = (from: { x: number; y: number }, to: { x: number; y: number }, gap: number) => {
    const [dx, dy] = [to.x - from.x, to.y - from.y]
    const scale = Math.min(1, 1 / Math.max(Math.abs(dx) / (NODE.width / 2 + gap), Math.abs(dy) / (NODE.height / 2 + gap), 0.001))
    return { x: from.x + NODE.width / 2 + dx * scale - left, y: from.y + NODE.height / 2 + dy * scale - top }
  }

  return (
    <div ref={ref} className="@container overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto block w-full min-w-(--least) @max-md:min-w-(--least-on-phone)" style={{ "--least": fits ? "0" : `${Math.min(width, 620)}px`, "--least-on-phone": fits ? "0" : `${Math.round(width * 0.85)}px`, maxWidth: width * 1.5 } as CSSProperties} role="group" aria-label={readString(content.title) || "Diagram"}>
        <defs><marker id="diagram-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1L9,5L0,9Z" className="fill-foreground" /></marker></defs>
        {edges.map(({ from, to, label }, index) => {
          const [start, end] = [border(from, to, 2), border(to, from, 5)]
          const isLevel = Math.abs(end.x - start.x) > Math.abs(end.y - start.y)
          const lines = isLevel ? wrap(label, Math.abs(end.x - start.x)) : [label]
          const middle = { x: (start.x + end.x) / 2 + (isLevel ? 0 : 10), y: (start.y + end.y) / 2 }
          const firstLine = isWayBack(index) ? middle.y + 20 : middle.y - 7 - (lines.length - 1) * LINE
          const active = !picked || from.id === picked || to.id === picked
          return (
            <g key={index} className="transition-opacity duration-300" opacity={active ? 1 : 0.12}>
              <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} pathLength={1} strokeWidth={2} markerEnd="url(#diagram-arrow)" className="stroke-foreground transition-opacity duration-500" style={{ opacity: seen ? 1 : 0, transitionDelay: `${300 + index * 140}ms` }} />
              {label && <text textAnchor={isLevel ? "middle" : "start"} className="fill-muted-foreground stroke-background font-sans text-[14px] @max-md:text-[17px] [paint-order:stroke] [stroke-width:5px]">{lines.map((line, order) => <tspan key={order} x={middle.x} y={firstLine + order * LINE}>{line}</tspan>)}</text>}
            </g>
          )
        })}
        {nodes.map((node, index) => (
          <foreignObject key={node.id} x={node.x - left} y={node.y - top} width={NODE.width} height={NODE.height} className="overflow-visible transition-opacity duration-500" style={{ opacity: !seen ? 0 : touches(node.id) ? 1 : 0.18, transitionDelay: picked ? "0ms" : `${index * 90}ms` }}>
            <button
              type="button"
              aria-pressed={picked === node.id}
              onClick={() => setPicked(picked === node.id ? null : node.id)}
              className={`flex h-full w-full cursor-pointer items-center justify-center px-3 text-center font-sans text-[15px] font-semibold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-primary ${isShort ? "@max-md:text-[20px]" : "@max-md:text-[17px]"} ${SHAPES[node.shape] ?? SHAPES.rect} ${picked === node.id ? "bg-foreground text-background" : "border border-foreground bg-background text-foreground"}`}
            >
              {node.label}
            </button>
          </foreignObject>
        ))}
      </svg>
    </div>
  )
}
