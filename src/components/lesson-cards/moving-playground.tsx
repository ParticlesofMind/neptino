"use client"

import { useEffect, useMemo, useState } from "react"
import { Pause, Play, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { compileModel, formatAmount, type Model } from "./model"
import { Challenges, Results, Sliders, startValues } from "./model-controls"
import { MovingPicture } from "./moving-picture"
import { createRun } from "./run"
import type { Painters } from "./surface"
import { TimeGraph } from "./time-graph"
import { useNearScreen } from "./use-near-screen"

type State = "ready" | "running" | "paused" | "over"

/** The numbers are read by people, so they change ten times a second. The picture follows the screen. */
const READING_GAP = 100

/** A simulation in which time passes: a picture that moves, a graph that grows, and sliders that work while it runs. */
export function MovingPlayground({ model }: { model: Model }) {
  const compiled = useMemo(() => compileModel(model), [model])
  const [values, setValues] = useState(() => startValues(model))
  const [run] = useState(() => createRun(model, compiled, values))
  const [painters] = useState<Painters>(() => new Set())
  // The whole graph is drawn again each time, so it moves with the numbers and not with the screen.
  const [graphPainters] = useState<Painters>(() => new Set())
  const [scope, setScope] = useState(() => ({ ...run.scope }))
  const [met, setMet] = useState<ReadonlySet<number>>(new Set())
  const [state, setState] = useState<State>("ready")
  const [frame, near] = useNearScreen<HTMLDivElement>()
  const isRunning = state === "running"

  useEffect(() => {
    if (!isRunning || !near) return
    let [request, last, read] = [0, performance.now(), 0]
    const show = () => {
      setScope({ ...run.scope })
      graphPainters.forEach((paint) => paint())
      const reached = model.challenges.flatMap((_, index) => (compiled.isMet(index, run.scope) ? [index] : []))
      setMet((known) => (reached.every((index) => known.has(index)) ? known : new Set([...known, ...reached])))
    }
    const tick = (now: number) => {
      // After a pause of the page, time goes on where it was.
      const goesOn = run.advance(Math.min(Math.max(now - last, 0), 100) / 1000)
      last = now
      painters.forEach((paint) => paint())
      if (!goesOn || now - read > READING_GAP) {
        read = now
        show()
      }
      if (goesOn) request = requestAnimationFrame(tick)
      else setState("over")
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [isRunning, near, run, painters, graphPainters, model, compiled])

  function refresh() {
    setScope({ ...run.scope })
    painters.forEach((paint) => paint())
    graphPainters.forEach((paint) => paint())
  }

  function move(name: string, value: number) {
    const next = { ...values, [name]: value }
    setValues(next)
    if (state === "ready" || state === "over") {
      run.reset(next)
      setState("ready")
      const reached = model.challenges.flatMap((_, index) => (compiled.isMet(index, run.scope) ? [index] : []))
      if (reached.some((index) => !met.has(index))) setMet(new Set([...met, ...reached]))
    } else {
      run.change(next)
    }
    refresh()
  }

  function toStart() {
    run.reset(values)
    setState("ready")
    refresh()
  }

  function press() {
    if (state === "over") toStart()
    setState(isRunning ? "paused" : "running")
  }

  return (
    <div ref={frame} className="overflow-clip">
      <Results model={model} scope={scope} isMoving={isRunning} />
      <div className="space-y-6 pt-5">
        {model.picture && <MovingPicture picture={model.picture} compiled={compiled} run={run} painters={painters} label="The simulation, drawn as it runs" />}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={press} className="min-w-28">
            {isRunning ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
            {isRunning ? "Pause" : state === "paused" ? "Go on" : state === "over" ? "Again" : "Start"}
          </Button>
          <Button type="button" variant="outline" disabled={state === "ready"} onClick={toStart}>
            <RotateCcw aria-hidden className="h-4 w-4" /> Restart
          </Button>
          <span className="ml-auto font-sans tabular-nums text-muted-foreground">{formatAmount(scope.time, model.time?.unit ?? "", (model.time?.speed ?? 1) > 2 ? 0 : 1)}</span>
        </div>
        <TimeGraph model={model} run={run} painters={graphPainters} />
        <Sliders model={model} values={values} onMove={move} />
        <Challenges model={model} met={met} />
      </div>
    </div>
  )
}
