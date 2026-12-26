"use client"

import { useState } from "react"
import { SHAPE_FIELDS, compileModel, readModel, readRecords } from "@/components/lesson-cards/model"
import { SIMULATION_EXAMPLES } from "@/components/lesson-cards/sample-simulation"
import { SimulationView } from "@/components/lesson-cards"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { FormulaField, NumberField } from "./formula-fields"
import { ItemList } from "./item-list"
import { LivePreview } from "./live-preview"
import { SimulationMotionFields } from "./simulation-motion-fields"
import { StudioFieldGrid, StudioOptionsPanel, StudioSection, StudioSelect, StudioTextarea, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

type Fields = Record<string, unknown>

const SHAPE_FORMULAS = new Set<string>(Object.values(SHAPE_FIELDS).flat())

/** "Price in the yard" becomes price_in_the_yard, which formulas can use. */
export function formulaName(label: string, taken: string[]): string {
  const plain = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
  const base = /^[a-z]/.test(plain) ? plain : `value${plain && `_${plain}`}`
  let name = base
  for (let next = 2; taken.includes(name); next += 1) name = `${base}_${next}`
  return name
}

const renameIn = (formula: unknown, from: string, to: string) => (from ? readString(formula).replace(new RegExp(`\\b${from}\\b`, "g"), to) : readString(formula))

/** Every field of a shape that holds a formula. Its kind, look and words are left alone. */
const renameShape = (shape: Fields, from: string, to: string) =>
  Object.fromEntries(Object.entries(shape).map(([key, value]) => [key, SHAPE_FORMULAS.has(key) ? renameIn(value, from, to) : value]))

function ModelFields({ content, onChange }: EditorProps) {
  const variables = readRecords(content.variables)
  const results = readRecords(content.results)
  const challenges = readRecords(content.challenges)
  const changes = readRecords(content.changes)
  const picture = readRecords([content.picture])[0]
  const time = readRecords([content.time])[0]
  const graph = readRecords([content.graph])[0] ?? {}
  const compiled = compileModel(readModel(content))
  const variableNames = variables.map((entry) => readString(entry.id))
  const resultNames = results.map((entry) => readString(entry.id))
  const changeNames = time ? changes.map((entry) => readString(entry.id)) : []
  const timeNames = time ? ["time", ...changeNames] : []
  const allNames = [...variableNames, ...timeNames, ...resultNames]

  /** Renaming something keeps every formula that uses it working. */
  function rename(kind: "variables" | "changes" | "results", list: Fields[], index: number, label: string) {
    const from = readString(list[index].id)
    const to = formulaName(label, ["time", "pi", ...allNames].filter((name) => name !== from))
    const renamed = list.map((entry, at) => (at === index ? { ...entry, label, id: to } : entry))
    const fix = (entries: Fields[]) => entries.map((entry) => ({ ...entry, formula: renameIn(entry.formula, from, to) }))
    onChange("variables", kind === "variables" ? renamed : variables)
    onChange("results", fix(kind === "results" ? renamed : results))
    onChange("challenges", fix(challenges))
    onChange("graph", { ...graph, ...(graph.x === from && { x: to }), ...(graph.y === from && { y: to }), ...(graph.also === from && { also: to }) })
    if (!time) return
    onChange("time", { ...time, stop: renameIn(time.stop, from, to) })
    onChange("changes", (kind === "changes" ? renamed : changes).map((entry) => ({ ...entry, start: renameIn(entry.start, from, to), rate: renameIn(entry.rate, from, to) })))
    if (picture) onChange("picture", { ...picture, shapes: readRecords(picture.shapes).map((shape) => renameShape(shape, from, to)) })
  }

  return (
    <>
      <StudioSection label="What students can change">
        <ItemList
          noun="slider"
          items={variables}
          onChange={(items) => onChange("variables", items)}
          create={() => ({ id: formulaName("value", allNames), label: "", unit: "", min: 0, max: 100, step: 1, value: 50 })}
        >
          {(item, update, index) => (
            <>
              <Field label="Name"><Input value={readString(item.label)} placeholder="Ticket price" onChange={(event) => rename("variables", variables, index, event.target.value)} /></Field>
              <StudioFieldGrid className="grid-cols-2">
                <NumberField label="Lowest" value={item.min} onChange={(min) => update({ min })} />
                <NumberField label="Highest" value={item.max} onChange={(max) => update({ max })} />
                <NumberField label="Starts at" value={item.value} onChange={(value) => update({ value })} />
                <NumberField label="Moves by" value={item.step} onChange={(step) => update({ step })} />
              </StudioFieldGrid>
              <Field label="Unit" optional><Input value={readString(item.unit)} placeholder="£, %, people" onChange={(event) => update({ unit: event.target.value })} /></Field>
            </>
          )}
        </ItemList>
      </StudioSection>

      <SimulationMotionFields
        content={content}
        onChange={onChange}
        compiled={compiled}
        startNames={variableNames}
        allNames={allNames}
        nameChange={() => formulaName("amount", allNames)}
        onRename={(index, label) => rename("changes", changes, index, label)}
      />

      <StudioSection label="What it works out" description="Use + − * / ^ ( ) min, max, round, sqrt, sin, cos and pi. A result can use the ones above it.">
        <ItemList
          noun="result"
          items={results}
          onChange={(items) => onChange("results", items)}
          create={() => ({ id: formulaName("result", allNames), label: "", unit: "", decimals: 0, formula: "" })}
        >
          {(item, update, index) => (
            <>
              <Field label="Name"><Input value={readString(item.label)} placeholder="Takings" onChange={(event) => rename("results", results, index, event.target.value)} /></Field>
              <FormulaField value={readString(item.formula)} error={compiled.resultErrors[index]} names={[...variableNames, ...timeNames, ...resultNames.slice(0, index)]} onChange={(formula) => update({ formula })} />
              <StudioFieldGrid className="grid-cols-2">
                <Field label="Unit" optional><Input value={readString(item.unit)} onChange={(event) => update({ unit: event.target.value })} /></Field>
                <NumberField label="Decimals" value={item.decimals} onChange={(decimals) => update({ decimals })} />
              </StudioFieldGrid>
            </>
          )}
        </ItemList>
      </StudioSection>

      <StudioSection label="Graph" description="Shows how one result changes as a slider moves, or as time passes.">
        <StudioFieldGrid className="grid-cols-2">
          <StudioSelect label="Result" value={readString(graph.y)} onChange={(event) => onChange("graph", { x: readString(graph.x) || variableNames[0] || "", y: event.target.value })}>
            <option value="">No graph</option>
            {[...results, ...(time ? changes : [])].map((entry) => <option key={readString(entry.id)} value={readString(entry.id)}>{readString(entry.label) || "Unnamed result"}</option>)}
          </StudioSelect>
          <StudioSelect label="Along" value={readString(graph.x) || variableNames[0] || ""} onChange={(event) => onChange("graph", { ...graph, x: event.target.value })}>
            {time && <option value="time">Time</option>}
            {variables.map((entry) => <option key={readString(entry.id)} value={readString(entry.id)}>{readString(entry.label) || "Unnamed slider"}</option>)}
          </StudioSelect>
          {graph.x === "time" && (
            <StudioSelect label="Second line" value={readString(graph.also)} onChange={(event) => onChange("graph", { ...graph, also: event.target.value })}>
              <option value="">None</option>
              {[...results, ...changes].map((entry) => <option key={readString(entry.id)} value={readString(entry.id)}>{readString(entry.label) || "Unnamed"}</option>)}
            </StudioSelect>
          )}
        </StudioFieldGrid>
      </StudioSection>

      <StudioSection label="Challenges" description="Ticked off as soon as the formula is true, such as takings > 3000." noBorder>
        <ItemList noun="challenge" items={challenges} onChange={(items) => onChange("challenges", items)} create={() => ({ text: "", formula: "" })}>
          {(item, update, index) => (
            <>
              <StudioTextarea label="What to do" value={readString(item.text)} onChange={(event) => update({ text: event.target.value })} />
              <FormulaField value={readString(item.formula)} error={compiled.challengeErrors[index]} names={allNames} onChange={(formula) => update({ formula })} />
            </>
          )}
        </ItemList>
      </StudioSection>
    </>
  )
}

export function RichSimEditor({ content, onChange }: EditorProps) {
  const url = readString(content.url)
  const [source, setSource] = useState<"model" | "web">(url ? "web" : "model")

  function begin(index: number) {
    const example = SIMULATION_EXAMPLES[index]
    if (!example) return
    for (const [key, value] of Object.entries(example.content)) onChange(key, value)
    // A name the teacher wrote stays.
    const title = readString(content.title).trim()
    if (!title || SIMULATION_EXAMPLES.some(({ name }) => name === title)) onChange("title", example.name)
  }

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection>
            <Segmented
              label="Kind of simulation"
              value={source}
              options={[{ value: "model", label: "Make your own" }, { value: "web", label: "From the web" }]}
              onChange={(next) => {
                setSource(next)
                if (next === "model") onChange("url", "")
              }}
            />
            {source === "web" && (
              <StudioUrlInput label="Web address" value={url} placeholder="https://" onCommit={(next) => onChange("url", next)} hint="Paste the embed address of a simulation, for example from PhET." />
            )}
            {source === "model" && (
              <StudioSelect label="Begin with an example" value="" onChange={(event) => { if (event.target.value) begin(Number(event.target.value)) }}>
                <option value="">Keep what is here</option>
                {SIMULATION_EXAMPLES.map(({ name }, index) => <option key={name} value={index}>{name}</option>)}
              </StudioSelect>
            )}
            <StudioTextarea label="What should students do?" value={readString(content.prompt)} onChange={(event) => onChange("prompt", event.target.value)} />
          </StudioSection>
          {source === "model" && <ModelFields content={content} onChange={onChange} />}
        </StudioOptionsPanel>
      )}
      preview={(
        <LivePreview title={readString(content.title)} placeholder="Name this simulation" onTitleChange={(title) => onChange("title", title)}>
          <SimulationView key={JSON.stringify([content.variables, content.challenges, content.time, content.changes, content.time && [content.results, content.picture, content.graph]])} content={content} />
        </LivePreview>
      )}
    />
  )
}
