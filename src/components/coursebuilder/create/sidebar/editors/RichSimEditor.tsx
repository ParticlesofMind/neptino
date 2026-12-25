"use client"

import { useState } from "react"
import { compileModel, readModel, readRecords } from "@/components/lesson-cards/model"
import { SimulationView } from "@/components/lesson-cards"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { LivePreview } from "./live-preview"
import { StudioFieldGrid, StudioOptionsPanel, StudioSection, StudioSelect, StudioTextarea, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

type Fields = Record<string, unknown>

/** "Price in the yard" becomes price_in_the_yard, which formulas can use. */
export function formulaName(label: string, taken: string[]): string {
  const plain = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
  const base = /^[a-z]/.test(plain) ? plain : `value${plain && `_${plain}`}`
  let name = base
  for (let next = 2; taken.includes(name); next += 1) name = `${base}_${next}`
  return name
}

const renameIn = (formula: unknown, from: string, to: string) => (from ? readString(formula).replace(new RegExp(`\\b${from}\\b`, "g"), to) : readString(formula))

function NumberField({ label, value, onChange }: { label: string; value: unknown; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Field label={label}>
      <Input
        inputMode="decimal"
        value={draft ?? String(readNumber(value, 0))}
        onChange={(event) => {
          setDraft(event.target.value)
          const number = Number(event.target.value)
          if (event.target.value.trim() && Number.isFinite(number)) onChange(number)
        }}
        onBlur={() => setDraft(null)}
      />
    </Field>
  )
}

function FormulaField({ value, error, names, onChange }: { value: string; error: string | null; names: string[]; onChange: (value: string) => void }) {
  return (
    <div>
      <Field label="Formula" error={value.trim() ? error : null}>
        <Input value={value} onChange={(event) => onChange(event.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} className="font-mono" />
      </Field>
      {names.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Add a name to the formula">
          {names.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onChange(`${value}${value && !value.endsWith(" ") ? " " : ""}${name}`)}
              className="min-h-8 cursor-pointer rounded-md bg-muted px-2.5 font-mono text-[13px] transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:min-h-11"
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function ModelFields({ content, onChange }: EditorProps) {
  const variables = readRecords(content.variables)
  const results = readRecords(content.results)
  const challenges = readRecords(content.challenges)
  const graph = readRecords([content.graph])[0] ?? {}
  const compiled = compileModel(readModel(content))
  const variableNames = variables.map((entry) => readString(entry.id))
  const resultNames = results.map((entry) => readString(entry.id))

  /** Renaming something keeps every formula that uses it working. */
  function rename(kind: "variables" | "results", list: Fields[], index: number, label: string) {
    const from = readString(list[index].id)
    const to = formulaName(label, [...variableNames, ...resultNames].filter((name) => name !== from))
    const renamed = list.map((entry, at) => (at === index ? { ...entry, label, id: to } : entry))
    const fix = (entries: Fields[]) => entries.map((entry) => ({ ...entry, formula: renameIn(entry.formula, from, to) }))
    onChange("variables", kind === "variables" ? renamed : variables)
    onChange("results", fix(kind === "results" ? renamed : results))
    onChange("challenges", fix(challenges))
    onChange("graph", { ...graph, ...(graph.x === from && { x: to }), ...(graph.y === from && { y: to }) })
  }

  return (
    <>
      <StudioSection label="What students can change">
        <ItemList
          noun="slider"
          items={variables}
          onChange={(items) => onChange("variables", items)}
          create={() => ({ id: formulaName("value", [...variableNames, ...resultNames]), label: "", unit: "", min: 0, max: 100, step: 1, value: 50 })}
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

      <StudioSection label="What it works out" description="Use + − * / ^ ( ) and min, max, round, sqrt. A result can use the ones above it.">
        <ItemList
          noun="result"
          items={results}
          onChange={(items) => onChange("results", items)}
          create={() => ({ id: formulaName("result", [...variableNames, ...resultNames]), label: "", unit: "", decimals: 0, formula: "" })}
        >
          {(item, update, index) => (
            <>
              <Field label="Name"><Input value={readString(item.label)} placeholder="Takings" onChange={(event) => rename("results", results, index, event.target.value)} /></Field>
              <FormulaField value={readString(item.formula)} error={compiled.resultErrors[index]} names={[...variableNames, ...resultNames.slice(0, index)]} onChange={(formula) => update({ formula })} />
              <StudioFieldGrid className="grid-cols-2">
                <Field label="Unit" optional><Input value={readString(item.unit)} onChange={(event) => update({ unit: event.target.value })} /></Field>
                <NumberField label="Decimals" value={item.decimals} onChange={(decimals) => update({ decimals })} />
              </StudioFieldGrid>
            </>
          )}
        </ItemList>
      </StudioSection>

      <StudioSection label="Graph" description="Shows how one result changes as a slider moves.">
        <StudioFieldGrid className="grid-cols-2">
          <StudioSelect label="Result" value={readString(graph.y)} onChange={(event) => onChange("graph", { x: readString(graph.x) || variableNames[0] || "", y: event.target.value })}>
            <option value="">No graph</option>
            {results.map((entry) => <option key={readString(entry.id)} value={readString(entry.id)}>{readString(entry.label) || "Unnamed result"}</option>)}
          </StudioSelect>
          <StudioSelect label="Slider" value={readString(graph.x) || variableNames[0] || ""} onChange={(event) => onChange("graph", { ...graph, x: event.target.value })}>
            {variables.map((entry) => <option key={readString(entry.id)} value={readString(entry.id)}>{readString(entry.label) || "Unnamed slider"}</option>)}
          </StudioSelect>
        </StudioFieldGrid>
      </StudioSection>

      <StudioSection label="Challenges" description="Ticked off as soon as the formula is true, such as takings > 3000." noBorder>
        <ItemList noun="challenge" items={challenges} onChange={(items) => onChange("challenges", items)} create={() => ({ text: "", formula: "" })}>
          {(item, update, index) => (
            <>
              <StudioTextarea label="What to do" value={readString(item.text)} onChange={(event) => update({ text: event.target.value })} />
              <FormulaField value={readString(item.formula)} error={compiled.challengeErrors[index]} names={[...variableNames, ...resultNames]} onChange={(formula) => update({ formula })} />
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
            <StudioTextarea label="What should students do?" value={readString(content.prompt)} onChange={(event) => onChange("prompt", event.target.value)} />
          </StudioSection>
          {source === "model" && <ModelFields content={content} onChange={onChange} />}
        </StudioOptionsPanel>
      )}
      preview={(
        <LivePreview title={readString(content.title)} placeholder="Name this simulation" onTitleChange={(title) => onChange("title", title)}>
          <SimulationView key={JSON.stringify([content.variables, content.challenges])} content={content} />
        </LivePreview>
      )}
    />
  )
}
