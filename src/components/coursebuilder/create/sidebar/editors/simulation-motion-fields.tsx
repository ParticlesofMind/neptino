"use client"

import { FIGURES, isFigure } from "@/components/lesson-cards/figures"
import { SHAPE_FIELDS, readRecords, type CompiledModel, type ShapeKind } from "@/components/lesson-cards/model"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { FormulaField, NumberField } from "./formula-fields"
import { ItemList } from "./item-list"
import { StudioFieldGrid, StudioSection, StudioSelect, StudioToggle } from "./studio-primitives"
import type { EditorProps } from "./types"

const KINDS: Record<ShapeKind, string> = { dot: "Dot", line: "Line", box: "Box", label: "Words", crowd: "Crowd" }
const FIELD_LABELS: Record<string, string> = {
  x: "Across", y: "Up", x2: "To, across", y2: "To, up", size: "Radius", width: "Width", height: "Height", count: "How many", skip: "After how many others",
}
const NEW_SHAPE = { kind: "dot", look: "ink", x: "5", y: "3", size: "0.2", x2: "8", y2: "3", width: "2", height: "1", count: "100", skip: "0", text: "" }
const EDGES = [["left", "Left edge", 0], ["right", "Right edge", 10], ["bottom", "Bottom edge", 0], ["top", "Top edge", 6]] as const

/** What changes while time passes, and the picture that moves with it. */
export function SimulationMotionFields({ content, onChange, compiled, startNames, allNames, nameChange, onRename }: EditorProps & {
  compiled: CompiledModel
  startNames: string[]
  allNames: string[]
  nameChange: () => string
  onRename: (index: number, label: string) => void
}) {
  const time = readRecords([content.time])[0]
  const changes = readRecords(content.changes)
  const picture = readRecords([content.picture])[0] ?? {}
  // Items the student's page can't draw are left out when it compiles, so errors are looked up by their place among the rest.
  const shapes = readRecords(picture.shapes)
  const drawn = shapes.filter((shape) => Object.hasOwn(SHAPE_FIELDS, readString(shape.kind)))

  return (
    <>
      <StudioSection label="Time">
        <Segmented
          label="Does it move?"
          value={time ? "moves" : "still"}
          options={[{ value: "still", label: "Stands still" }, { value: "moves", label: "Runs over time" }]}
          onChange={(next) => {
            if (next === "moves" && !time) onChange("time", { unit: "s", speed: 1, end: 20, stop: "" })
            if (next === "still" && time) {
              onChange("time", null)
              const graph = readRecords([content.graph])[0]
              if (graph?.x === "time") onChange("graph", { ...graph, x: startNames[0] ?? "" })
            }
          }}
        />
        {time && (
          <>
            <StudioFieldGrid className="grid-cols-3">
              <Field label="Unit"><Input value={readString(time.unit)} placeholder="days" onChange={(event) => onChange("time", { ...time, unit: event.target.value })} /></Field>
              <NumberField label="In one second" value={time.speed} onChange={(speed) => onChange("time", { ...time, speed })} />
              <NumberField label="Ends at" value={time.end} onChange={(end) => onChange("time", { ...time, end })} />
            </StudioFieldGrid>
            <FormulaField label="Or as soon as (optional)" value={readString(time.stop)} error={compiled.stopError} names={allNames} onChange={(stop) => onChange("time", { ...time, stop })} />
          </>
        )}
      </StudioSection>

      {time && (
        <StudioSection label="What changes over time" description="Say where it starts, and how much it changes in one unit of time.">
          <ItemList
            noun="change"
            items={changes}
            onChange={(items) => onChange("changes", items)}
            create={() => ({ id: nameChange(), label: "", unit: "", decimals: 0, start: "0", rate: "1" })}
          >
            {(item, update, index) => (
              <>
                <Field label="Name"><Input value={readString(item.label)} placeholder="Rabbits" onChange={(event) => onRename(index, event.target.value)} /></Field>
                <FormulaField label="Starts at" value={readString(item.start)} error={compiled.changeErrors[index]?.start ?? null} names={startNames} onChange={(start) => update({ start })} />
                <FormulaField label="Changes by" value={readString(item.rate)} error={compiled.changeErrors[index]?.rate ?? null} names={allNames} onChange={(rate) => update({ rate })} />
              </>
            )}
          </ItemList>
        </StudioSection>
      )}

      {time && (
        <StudioSection label="Moving picture" description="Every place and size is a formula, so it moves when the numbers do.">
          {shapes.length > 0 && (
            <StudioFieldGrid className="grid-cols-2">
              {EDGES.map(([edge, label, fallback]) => (
                <NumberField key={edge} label={label} value={readNumber(picture[edge], fallback)} onChange={(value) => onChange("picture", { ...picture, [edge]: value })} />
              ))}
            </StudioFieldGrid>
          )}
          <ItemList noun="shape" items={shapes} onChange={(items) => onChange("picture", { ...picture, shapes: items })} create={() => ({ ...NEW_SHAPE })}>
            {(item, update) => {
              const kind = readString(item.kind) as ShapeKind
              const figure = readString(item.figure)
              const canBeFigure = kind === "dot" || kind === "crowd"
              const errors = compiled.shapeErrors[drawn.indexOf(item)] ?? {}
              return (
                <>
                  <StudioFieldGrid className="grid-cols-2">
                    <StudioSelect label="Shape" value={kind} onChange={(event) => update({ kind: event.target.value })}>
                      {Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </StudioSelect>
                    {canBeFigure && (
                      <StudioSelect label="Drawn as" value={isFigure(figure) ? figure : ""} onChange={(event) => update({ figure: event.target.value })}>
                        <option value="">Plain dot</option>
                        {Object.entries(FIGURES).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}
                      </StudioSelect>
                    )}
                    {!(canBeFigure && isFigure(figure)) && <StudioSelect label="Look" value={readString(item.look, "ink")} onChange={(event) => update({ look: event.target.value })}>
                      <option value="ink">Ink</option>
                      <option value="soft">Grey</option>
                      <option value="outline">Outline</option>
                    </StudioSelect>}
                  </StudioFieldGrid>
                  {kind === "label" && <Field label="Words"><Input value={readString(item.text)} onChange={(event) => update({ text: event.target.value })} /></Field>}
                  {(SHAPE_FIELDS[kind] ?? []).map((field) => (
                    <FormulaField key={field} label={FIELD_LABELS[field]} value={readString(item[field])} error={errors[field] ?? null} names={[]} onChange={(value) => update({ [field]: value })} />
                  ))}
                  {kind === "dot" && <StudioToggle label="Leaves a trail" checked={item.trail === true} onChange={(trail) => update({ trail })} />}
                </>
              )
            }}
          </ItemList>
        </StudioSection>
      )}
    </>
  )
}
