"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { FIGURES, readyFigure, whenFiguresArrive, type FigureName } from "./figures"
import type { Scope } from "./formula"
import type { CompiledModel, Model, ModelPicture } from "./model"
import type { Run } from "./run"
import { Surface, type Painters, type Pen } from "./surface"

const MOST_IN_A_CROWD = 4000

/** Places spread evenly over an area twice as wide as it is high, however many there are. The same number always stands in the same place. */
const spread = (index: number) => [(0.5 + index * 0.3250974400) % 1, (0.5 + index * 0.4807845620) % 1] as const

/** Living things don't stand in rows. A number from -0.5 to 0.5 that looks like chance, and is the same every time. */
const chance = (index: number, salt: number) => {
  const wild = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453
  return wild - Math.floor(wild) - 0.5
}

/** Draws a figure around a point, as wide as asked. It looks to the right, or to the left when turned. */
function drawFigure({ context }: Pen, name: FigureName, index: number, x: number, y: number, wide: number, isTurned = false) {
  const image = readyFigure(name, index)
  if (!image) return
  const tall = (wide * image.naturalHeight) / image.naturalWidth
  if (!isTurned) {
    context.drawImage(image, x - wide / 2, y - tall / 2, wide, tall)
    return
  }
  context.save()
  context.translate(x, y)
  context.scale(-1, 1)
  context.drawImage(image, -wide / 2, -tall / 2, wide, tall)
  context.restore()
}

function drawPicture(pen: Pen, picture: ModelPicture, compiled: CompiledModel, scope: Scope, trails?: Run["history"]["trails"]) {
  const { context, width, height } = pen
  const scale = width / (picture.right - picture.left)
  const toX = (x: number) => (x - picture.left) * scale
  const toY = (y: number) => height - (y - picture.bottom) * scale
  context.lineCap = "round"
  context.lineJoin = "round"

  picture.shapes.forEach(({ kind, look, figure, text }, index) => {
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
    if (kind === "dot" && figure) {
      drawFigure(pen, figure, 0, x, y, Math.max(2, 2 * at("size") * scale))
    } else if (kind === "dot") {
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
      const [wide, tall] = [at("width") * scale, at("height") * scale]
      const first = Math.max(0, Math.round(at("skip")))
      const last = Math.min(MOST_IN_A_CROWD, first + Math.max(0, Math.round(at("count"))))
      const places = Array.from({ length: Math.max(0, last - first) }, (_, one) => {
        const index = first + one
        const [along, down] = spread(index)
        return { index, left: x + (along - 0.5) * wide, top: y + (down - 0.5) * tall }
      })
      if (figure) {
        // Whoever stands lower on the picture is nearer, so comes in front.
        const rabbit = Math.max(13, Math.min(24, width / 28))
        places
          .map(({ index, left, top }) => ({ index, left: left + chance(index, 1) * rabbit * 1.4, top: top + chance(index, 2) * rabbit * 1.4 }))
          .sort((one, other) => one.top - other.top)
          .forEach(({ index, left, top }) => drawFigure(pen, figure, index, left, top, FIGURES[figure].width * rabbit, chance(index, 3) > 0))
        return
      }
      // All the dots of a crowd are one shape, however many there are.
      const size = Math.max(1.6, Math.min(4.5, width / 210))
      for (const { left, top } of places) {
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

/** The painters to call when a drawing the picture needs has arrived. */
function useFigures(picture: ModelPicture, painters: Painters) {
  useEffect(() => {
    const names = picture.shapes.flatMap(({ figure }) => figure ?? [])
    return whenFiguresArrive(names, () => painters.forEach((paint) => paint()))
  }, [picture, painters])
}

export function MovingPicture({ picture, compiled, run, painters, label }: { picture: ModelPicture; compiled: CompiledModel; run: Run; painters: Painters; label: string }) {
  const height = usePictureHeight(picture)
  useFigures(picture, painters)
  const draw = useCallback((pen: Pen) => drawPicture(pen, picture, compiled, run.scope, run.history.trails), [picture, compiled, run])
  return <Surface draw={draw} painters={painters} height={height} label={label} />
}

function Still({ picture, compiled, values }: { picture: ModelPicture; compiled: CompiledModel; values: Scope }) {
  const height = usePictureHeight(picture)
  const [painters] = useState<Painters>(() => new Set())
  useFigures(picture, painters)
  const scope = useMemo(() => compiled.evaluate(values), [compiled, values])
  const draw = useCallback((pen: Pen) => drawPicture(pen, picture, compiled, scope), [picture, compiled, scope])
  return <Surface draw={draw} painters={painters} height={height} label="The picture at the start" />
}

/** The first moment, for the teacher's lesson page. */
export function StillPicture({ model, compiled, values }: { model: Model; compiled: CompiledModel; values: Scope }) {
  return model.picture && <Still picture={model.picture} compiled={compiled} values={values} />
}
