"use client"

import { useCallback, useMemo } from "react"
import type { Scope } from "./formula"
import type { CompiledModel, Model, ModelPicture } from "./model"
import type { Run } from "./run"
import { Surface, type Painters, type Pen } from "./surface"

const MOST_IN_A_CROWD = 4000

/** Places spread evenly over an area twice as wide as it is high, however many there are. The same number always stands in the same place. */
const spread = (index: number) => [(0.5 + index * 0.3250974400) % 1, (0.5 + index * 0.4807845620) % 1] as const

function drawPicture(pen: Pen, picture: ModelPicture, compiled: CompiledModel, scope: Scope, trails?: Run["history"]["trails"]) {
  const { context, width, height } = pen
  const scale = width / (picture.right - picture.left)
  const toX = (x: number) => (x - picture.left) * scale
  const toY = (y: number) => height - (y - picture.bottom) * scale
  context.lineCap = "round"
  context.lineJoin = "round"

  picture.shapes.forEach(({ kind, look, text }, index) => {
    const formulas = compiled.shapes[index]
    const at = (field: string) => formulas[field](scope)
    const colour = look === "soft" ? pen.soft : pen.ink
    context.fillStyle = colour
    context.strokeStyle = colour
    context.lineWidth = kind === "crowd" ? 1.2 : 2
    const finish = () => (look === "outline" ? context.stroke() : context.fill())
    const [x, y] = [toX(at("x")), toY(at("y"))]
    if (!Number.isFinite(x) || !Number.isFinite(y)) return

    const trail = trails?.[index]
    if (trail && trail.x.length > 1) {
      context.globalAlpha = 0.35
      context.beginPath()
      trail.x.forEach((along, moment) => context.lineTo(toX(along), toY(trail.y[moment])))
      context.lineTo(x, y)
      context.stroke()
      context.globalAlpha = 1
    }

    context.beginPath()
    if (kind === "dot") {
      context.arc(x, y, Math.max(1, at("size") * scale), 0, Math.PI * 2)
      finish()
    } else if (kind === "line") {
      context.moveTo(x, y)
      context.lineTo(toX(at("x2")), toY(at("y2")))
      context.stroke()
    } else if (kind === "box") {
      const [wide, tall] = [at("width") * scale, at("height") * scale]
      context.rect(x - wide / 2, y - tall / 2, wide, tall)
      finish()
    } else if (kind === "label") {
      context.font = `15px ${pen.font}`
      context.textAlign = "center"
      context.textBaseline = "middle"
      context.fillText(text, x, y)
    } else {
      // All the dots of a crowd are one shape, however many there are.
      const [wide, tall] = [at("width") * scale, at("height") * scale]
      const size = Math.max(1.6, Math.min(4.5, width / 210))
      const first = Math.max(0, Math.round(at("skip")))
      const last = Math.min(MOST_IN_A_CROWD, first + Math.max(0, Math.round(at("count"))))
      for (let one = first; one < last; one += 1) {
        const [along, up] = spread(one)
        const [left, top] = [x + (along - 0.5) * wide, y + (up - 0.5) * tall]
        context.moveTo(left + size, top)
        context.arc(left, top, size, 0, Math.PI * 2)
      }
      if (look === "soft") context.globalAlpha = 0.45
      finish()
      context.globalAlpha = 1
    }
  })
}

function usePictureHeight(picture: ModelPicture) {
  const { left, right, bottom, top } = picture
  return useCallback((width: number) => (width * (top - bottom)) / (right - left), [left, right, bottom, top])
}

export function MovingPicture({ picture, compiled, run, painters, label }: { picture: ModelPicture; compiled: CompiledModel; run: Run; painters: Painters; label: string }) {
  const height = usePictureHeight(picture)
  const draw = useCallback((pen: Pen) => drawPicture(pen, picture, compiled, run.scope, run.history.trails), [picture, compiled, run])
  return <Surface draw={draw} painters={painters} height={height} label={label} />
}

function Still({ picture, compiled, values }: { picture: ModelPicture; compiled: CompiledModel; values: Scope }) {
  const height = usePictureHeight(picture)
  const scope = useMemo(() => compiled.evaluate(values), [compiled, values])
  const draw = useCallback((pen: Pen) => drawPicture(pen, picture, compiled, scope), [picture, compiled, scope])
  return <Surface draw={draw} height={height} label="The picture at the start" />
}

/** The first moment, for the teacher's lesson page. */
export function StillPicture({ model, compiled, values }: { model: Model; compiled: CompiledModel; values: Scope }) {
  return model.picture && <Still picture={model.picture} compiled={compiled} values={values} />
}
