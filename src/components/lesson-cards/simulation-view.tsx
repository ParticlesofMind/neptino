"use client"

import { useMemo, useState } from "react"
import { ExternalLink, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { readString } from "@/lib/student-work/card-content"
import type { Scope } from "./formula"
import { compileModel, readModel, stepDecimals, type CompiledModel, type Model } from "./model"
import { Challenges, Results, Sliders, startValues } from "./model-controls"
import { ModelGraph } from "./model-graph"
import { MovingPlayground } from "./moving-playground"
import { StillPicture } from "./moving-picture"

type Content = Record<string, unknown>

const GRAPH_STEPS = 80

function Graph({ model, compiled, values }: { model: Model; compiled: CompiledModel; values: Scope }) {
  const along = model.variables.find((variable) => variable.id === model.graph?.x)
  const up = model.results.find((result) => result.id === model.graph?.y)
  if (!along || !up) return null
  const points = Array.from({ length: GRAPH_STEPS + 1 }, (_, index) => {
    const x = along.min + ((along.max - along.min) * index) / GRAPH_STEPS
    return { x, y: compiled.evaluate({ ...values, [along.id]: x })[up.id] }
  })
  return (
    <ModelGraph
      points={points}
      current={{ x: values[along.id], y: compiled.evaluate(values)[up.id] }}
      x={{ label: along.label, unit: along.unit, decimals: stepDecimals(along.step) }}
      y={{ label: up.label, unit: up.unit, decimals: up.decimals }}
    />
  )
}

function ModelPlayground({ model }: { model: Model }) {
  const compiled = useMemo(() => compileModel(model), [model])
  const start = useMemo(() => startValues(model), [model])
  const [changed, setChanged] = useState<Record<string, number>>({})
  const [met, setMet] = useState<ReadonlySet<number>>(new Set())
  const values = { ...start, ...changed }
  const scope = compiled.evaluate(values)

  function move(name: string, value: number) {
    const next = compiled.evaluate({ ...values, [name]: value })
    setChanged({ ...changed, [name]: value })
    const reached = model.challenges.flatMap((_, index) => (compiled.isMet(index, next) ? [index] : []))
    if (reached.some((index) => !met.has(index))) setMet(new Set([...met, ...reached]))
  }

  return (
    <div className="overflow-clip">
      <Results model={model} scope={scope} />

      <div className="space-y-6 pt-5">
        <Graph model={model} compiled={compiled} values={values} />

        <Sliders model={model} values={values} onMove={move} />

        <Challenges model={model} met={met} />

        <Button type="button" variant="outline" onClick={() => { setChanged({}); setMet(new Set()) }}>
          <RotateCcw aria-hidden className="h-4 w-4" /> Start again
        </Button>
      </div>
    </div>
  )
}

function EmbeddedSimulation({ url, title }: { url: string; title: string }) {
  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] bg-surface sm:aspect-video">
        <iframe
          src={url}
          title={title}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock"
          allow="accelerometer; fullscreen; gyroscope"
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
      <a href={url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-sans underline decoration-border underline-offset-4 hover:decoration-foreground">
        Open full screen <ExternalLink aria-hidden className="h-4 w-4" />
      </a>
    </div>
  )
}

/** A simulation from another site, or a model with sliders that the teacher set up. */
export function SimulationView({ content }: { content: Content }) {
  const model = useMemo(() => readModel(content), [content])
  const url = readString(content.url).trim()
  const prompt = readString(content.prompt).trim() || readString(content.description).trim()
  const embedded = /^https:\/\//i.test(url)
  return (
    <div className="space-y-4">
      {prompt && <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{prompt}</p>}
      {embedded ? (
        <EmbeddedSimulation url={url} title={readString(content.title) || "Simulation"} />
      ) : model.time ? (
        <MovingPlayground model={model} />
      ) : model.variables.length > 0 ? (
        <ModelPlayground model={model} />
      ) : (
        <p className="border-y border-border py-6 text-center text-muted-foreground">This simulation is empty.</p>
      )}
    </div>
  )
}

/** The simulation standing still at its first values, for the teacher's lesson page. */
export function SimulationSummary({ content }: { content: Content }) {
  const model = useMemo(() => readModel(content), [content])
  const compiled = useMemo(() => compileModel(model), [model])
  const url = readString(content.url).trim()
  if (url) return <p className="px-4 py-5 text-sm text-muted-foreground [overflow-wrap:anywhere]">{url}</p>
  const values = startValues(model)
  return (
    <div className="px-4 pt-4">
      <Results model={model} scope={compiled.evaluate(values)} />
      {model.picture && <StillPicture model={model} compiled={compiled} values={values} />}
      <div className="py-4"><Graph model={model} compiled={compiled} values={values} /></div>
    </div>
  )
}
