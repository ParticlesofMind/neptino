"use client"

import { useMemo, type ClipboardEvent } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { chartData } from "@/components/student/material/chart-data"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { StudentPreview } from "./student-preview"
import { StudioInput, StudioOptionsPanel, StudioSection, StudioSelect, StudioTextarea, StudioToggle } from "./studio-primitives"
import type { EditorProps } from "./types"

/** The charts students can read on any screen. */
const KINDS = { bar: "Bars", line: "Line", area: "Area", scatter: "Points", pie: "Shares of a whole" }
/** The names, and four sets of numbers: more can't be told apart. */
const MAX_COLUMNS = 5
const ICON_BUTTON = "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:h-11 pointer-coarse:w-11"

interface Table { columns: string[]; rows: string[][] }

function readTable(content: Record<string, unknown>): Table {
  if (Array.isArray(content.chartData) && content.chartData.length > 0) {
    const data = chartData(content)
    if (data) return { columns: [data.labelName, ...data.series.map(({ name }) => name)], rows: data.labels.map((label, row) => [label, ...data.series.map(({ values }) => String(values[row]))]) }
  }
  const columns = Array.isArray(content.columns) && content.columns.length > 1 ? content.columns.map(String) : ["", "Amount"]
  const rows = Array.isArray(content.rows) ? content.rows.filter(Array.isArray).map((row) => columns.map((_, index) => String(row[index] ?? ""))) : []
  return { columns, rows: rows.length > 0 ? rows : [columns.map(() => ""), columns.map(() => "")] }
}

/** Makes a chart from a small table. Cells copied from a spreadsheet can be pasted into it. */
export function ChartEditor({ content, onChange }: EditorProps) {
  const { columns, rows } = useMemo(() => readTable(content), [content])
  const stored = readString(content.chartType)
  const kind = stored in KINDS ? stored : "bar"
  const setText = (key: string) => (event: { target: { value: string } }) => onChange(key, event.target.value)

  function save(next: Partial<Table>) {
    onChange("columns", next.columns ?? columns)
    onChange("rows", next.rows ?? rows)
    // The other way a chart can hold its numbers. It would win over the table.
    if (content.chartData) onChange("chartData", undefined)
  }

  function paste(event: ClipboardEvent, row: number, column: number) {
    const text = event.clipboardData.getData("text/plain").replace(/\r/g, "").replace(/\n$/, "")
    if (!/[\t\n]/.test(text)) return
    event.preventDefault()
    const cells = text.split("\n").map((line) => line.split("\t"))
    const width = Math.min(MAX_COLUMNS, Math.max(columns.length, column + Math.max(...cells.map((line) => line.length))))
    save({
      columns: Array.from({ length: width }, (_, index) => columns[index] ?? `Amount ${index}`),
      rows: Array.from({ length: Math.max(rows.length, row + cells.length) }, (_, at) =>
        Array.from({ length: width }, (_, index) => cells[at - row]?.[index - column]?.trim() ?? rows[at]?.[index] ?? "")),
    })
  }

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection>
            <StudioSelect label="Shown as" value={kind} onChange={setText("chartType")}>
              {Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </StudioSelect>
            {kind === "bar" && (
              <StudioToggle label="Guess first" description="Students guess the longest bar before the numbers appear." checked={content.predict === true} onChange={(on) => onChange("predict", on)} />
            )}
          </StudioSection>
          <StudioSection label="Numbers" description="Type them, or paste cells from a spreadsheet.">
            <div className="overflow-x-auto pb-1">
              <table className="w-full border-separate border-spacing-1">
                <thead>
                  <tr>
                    {columns.map((name, column) => (
                      <th key={column} className="min-w-28 p-0 font-normal">
                        <div className="flex items-center">
                          <Input aria-label={column === 0 ? "Name of the first column" : `Name of numbers ${column}`} className="font-semibold" placeholder={column === 0 ? "What" : "Amount"} value={name} onChange={(event) => save({ columns: columns.with(column, event.target.value) })} />
                          {column > 1 && (
                            <button type="button" aria-label={`Remove ${name || `numbers ${column}`}`} className={ICON_BUTTON} onClick={() => save({ columns: columns.toSpliced(column, 1), rows: rows.map((row) => row.toSpliced(column, 1)) })}><Trash2 aria-hidden className="h-4 w-4" /></button>
                          )}
                        </div>
                      </th>
                    ))}
                    <th className="w-9 p-0"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, at) => (
                    <tr key={at}>
                      {row.map((cell, column) => (
                        <td key={column} className="p-0">
                          <Input
                            aria-label={column === 0 ? `Row ${at + 1}, name` : `Row ${at + 1}, ${columns[column] || `numbers ${column}`}`}
                            inputMode={column === 0 ? undefined : "decimal"}
                            value={cell}
                            onPaste={(event) => paste(event, at, column)}
                            onChange={(event) => save({ rows: rows.with(at, row.with(column, event.target.value)) })}
                          />
                        </td>
                      ))}
                      <td className="p-0"><button type="button" aria-label={`Remove row ${at + 1}`} disabled={rows.length === 1} className={`${ICON_BUTTON} disabled:opacity-30`} onClick={() => save({ rows: rows.toSpliced(at, 1) })}><Trash2 aria-hidden className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => save({ rows: [...rows, columns.map(() => "")] })}><Plus aria-hidden className="h-4 w-4" /> Row</Button>
              {kind !== "pie" && columns.length < MAX_COLUMNS && (
                <Button variant="outline" onClick={() => save({ columns: [...columns, `Amount ${columns.length}`], rows: rows.map((row) => [...row, ""]) })}><Plus aria-hidden className="h-4 w-4" /> More numbers</Button>
              )}
            </div>
          </StudioSection>
          <StudioSection label="Words around it" noBorder>
            {(kind === "line" || kind === "area" || kind === "scatter") && (
              <StudioInput label="What the numbers measure" placeholder="Temperature in °C" value={readString(content.yLabel)} onChange={setText("yLabel")} />
            )}
            <StudioTextarea label="What to take from it" rows={2} value={readString(content.caption)} onChange={setText("caption")} />
            <StudioInput label="Source" value={readString(content.source)} onChange={setText("source")} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<StudentPreview cardType="chart" content={content} onTitleChange={(title) => onChange("title", title)} />}
    />
  )
}
