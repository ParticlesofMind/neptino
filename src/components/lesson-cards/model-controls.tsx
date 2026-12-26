"use client"

import { useId } from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Scope } from "./formula"
import { formatAmount, stepDecimals, type Model } from "./model"

export function Results({ model, scope, isMoving = false }: { model: Model; scope: Scope; isMoving?: boolean }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-6 gap-y-4 border-b border-foreground pb-4 paper:sticky paper:[@media(max-height:500px)]:static! paper:top-[env(safe-area-inset-top,0px)] paper:z-10 paper:border-b paper:border-border paper:bg-background paper:py-3" aria-live={isMoving ? "off" : "polite"}>
      {model.results.map((result) => (
        <div key={result.id} className="min-w-0">
          <dt className="font-sans text-[0.72em] uppercase tracking-[0.08em] text-muted-foreground">{result.label}</dt>
          <dd className={cn("mt-0.5 text-[1.5em] tabular-nums [overflow-wrap:anywhere]", scope[result.id] < 0 && "text-destructive")}>
            {formatAmount(scope[result.id], result.unit, result.decimals)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export const startValues = (model: Model): Scope => Object.fromEntries(model.variables.map((variable) => [variable.id, variable.value]))

export function Sliders({ model, values, onMove }: { model: Model; values: Scope; onMove: (name: string, value: number) => void }) {
  const id = useId()
  return (
    <div className="space-y-2">
      {model.variables.map((variable) => (
        <div key={variable.id}>
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor={`${id}-${variable.id}`} className="font-sans text-[0.9em]">{variable.label}</label>
            <output htmlFor={`${id}-${variable.id}`} className="shrink-0 font-sans text-[0.9em] tabular-nums">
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
            onChange={(event) => onMove(variable.id, Number(event.target.value))}
            className="folio-range h-11 w-full cursor-pointer touch-pan-y accent-foreground"
          />
        </div>
      ))}
    </div>
  )
}

export function Challenges({ model, met }: { model: Model; met: ReadonlySet<number> }) {
  if (model.challenges.length === 0) return null
  return (
    <ul className="space-y-3 border-t border-border pt-5" aria-live="polite">
      {model.challenges.map((challenge, index) => (
        <li key={index} className="flex items-start gap-3">
          <span aria-hidden className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors", met.has(index) ? "border-foreground bg-foreground text-background" : "border-foreground")}>
            {met.has(index) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
          </span>
          <span className="leading-relaxed">
            {challenge.text}
            {met.has(index) && <span className="font-sans text-[0.8em] text-muted-foreground"> Done</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
