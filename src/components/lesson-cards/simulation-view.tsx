"use client"

import { useId, useMemo, useState } from "react"
import { Check, ExternalLink, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { readString } from "@/lib/student-work/card-content"
import { cn } from "@/lib/utils"
import type { Scope } from "./formula"
import { compileModel, formatAmount, readModel, stepDecimals, type CompiledModel, type Model } from "./model"
import { ModelGraph } from "./model-graph"

type Content = Record<string, unknown>

const GRAPH_STEPS = 80

function Results({ model, scope }: { model: Model; scope: Scope }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-6 gap-y-4 bg-surface px-4 py-5 sm:px-6 paper:sticky paper:top-[env(safe-area-inset-top,0px)] paper:z-10 paper:border-b paper:border-border paper:bg-background paper:py-3" aria-live="polite">
      {model.results.map((result) => (
        <div key={result.id} className="min-w-0">
          <dt className="font-sans text-sm text-muted-foreground">{result.label}</dt>
          <dd className={cn("mt-0.5 font-sans text-2xl font-semibold tabular-nums tracking-tight [overflow-wrap:anywhere]", scope[result.id] < 0 && "text-destructive")}>
            {formatAmount(scope[result.id], result.unit, result.decimals)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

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

const startValues = (model: Model): Scope => Object.fromEntries(model.variables.map((variable) => [variable.id, variable.value]))

function ModelPlayground({ model }: { model: Model }) {
  const id = useId()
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
    <div className="overflow-clip rounded-2xl border border-border bg-background">
      <Results model={model} scope={scope} />

      <div className="space-y-6 px-4 py-5 sm:px-6">
        <Graph model={model} compiled={compiled} values={values} />

        <div className="space-y-2">
          {model.variables.map((variable) => (
            <div key={variable.id}>
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor={`${id}-${variable.id}`} className="font-sans text-base font-medium">{variable.label}</label>
                <output htmlFor={`${id}-${variable.id}`} className="shrink-0 font-sans text-base font-semibold tabular-nums">
                  {formatAmount(values[variable.id], variable.unit, stepDecimals(variable.step))}
                </output>
              </div>
              <input
                id={`${id}-${variable.id}`}
                type="range"
                min={variable.min}
                max={variable.max}
                step={variable.step}
                value={values[variable.id]}
                aria-valuetext={formatAmount(values[variable.id], variable.unit, stepDecimals(variable.step))}
                onChange={(event) => move(variable.id, Number(event.target.value))}
                className="h-11 w-full cursor-pointer touch-pan-y accent-primary"
              />
            </div>
          ))}
        </div>

        {model.challenges.length > 0 && (
          <ul className="space-y-3 border-t border-border pt-5" aria-live="polite">
            {model.challenges.map((challenge, index) => (
              <li key={index} className="flex items-start gap-3">
                <span aria-hidden className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors", met.has(index) ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                  {met.has(index) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className="text-base leading-relaxed">
                  {challenge.text}
                  {met.has(index) && <span className="font-sans text-sm font-medium text-primary"> Done</span>}
                </span>
              </li>
            ))}
          </ul>
        )}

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
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface sm:aspect-video">
        <iframe
          src={url}
          title={title}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock"
          allow="accelerometer; fullscreen; gyroscope"
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
      <a href={url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-sans text-base font-medium text-primary underline-offset-4 hover:underline">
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
      {prompt && <p className="whitespace-pre-wrap text-[17px] leading-relaxed [overflow-wrap:anywhere]">{prompt}</p>}
      {embedded ? (
        <EmbeddedSimulation url={url} title={readString(content.title) || "Simulation"} />
      ) : model.variables.length > 0 ? (
        <ModelPlayground model={model} />
      ) : (
        <p className="rounded-2xl bg-surface px-5 py-8 text-center text-base text-muted-foreground">This simulation is empty.</p>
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
    <div>
      <Results model={model} scope={compiled.evaluate(values)} />
      <div className="px-4 py-4"><Graph model={model} compiled={compiled} values={values} /></div>
    </div>
  )
}
