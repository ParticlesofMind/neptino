"use client"

import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp } from "lucide-react"
import { readString } from "@/lib/student-work/card-content"
import { readDataset, sortRows } from "@/lib/student-work/dataset"
import { NOTE_CLASS, SafeLink, type ViewerProps } from "./parts"

const FIRST_ROWS = 20

/** Data to explore: the names stay in view, and a tap on a column puts the rows in its order. */
export function Dataset({ content }: ViewerProps) {
  const { fields, rows } = useMemo(() => readDataset(content), [content])
  const [order, setOrder] = useState<{ column: number; isDown: boolean } | null>(null)
  const [showsAll, setShowsAll] = useState(false)
  const sorted = useMemo(() => (order ? sortRows(rows, order.column, order.isDown) : rows), [order, rows])
  const source = readString(content.source) || readString(content.url)
  const description = readString(content.description)
  return (
    <div className="space-y-4">
      {description && <p className="leading-relaxed">{description}</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto border-y border-foreground" tabIndex={0} role="region" aria-label={readString(content.title) || "Data"}>
          <table className="w-full border-collapse text-left font-sans text-[0.85em]">
            <thead>
              <tr className="border-b border-foreground">
                {fields.map((field, column) => {
                  const isSorted = order?.column === column
                  const Arrow = order?.isDown ? ArrowDown : ArrowUp
                  return (
                    <th key={field} scope="col" aria-sort={isSorted ? (order.isDown ? "descending" : "ascending") : "none"} className="bg-background p-0 first:sticky first:left-0">
                      <button type="button" onClick={() => setOrder({ column, isDown: isSorted && !order.isDown })} className="flex min-h-11 w-full cursor-pointer items-center gap-1 whitespace-nowrap pr-5 text-left font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
                        {field}{isSorted && <Arrow aria-hidden className="h-4 w-4 shrink-0" />}
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {(showsAll ? sorted : sorted.slice(0, FIRST_ROWS)).map((row, index) => (
                <tr key={index} className="border-b border-border align-top last:border-0">
                  {row.map((cell, column) => column === 0
                    ? <th key={column} scope="row" className="sticky left-0 max-w-[45vw] bg-background py-2.5 pr-5 font-medium">{cell}</th>
                    : <td key={column} className="min-w-20 max-w-80 py-2.5 pr-5 tabular-nums">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > FIRST_ROWS && !showsAll && (
        <button type="button" onClick={() => setShowsAll(true)} className="min-h-11 cursor-pointer font-sans text-[0.9em] underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-primary">Show all {rows.length} rows</button>
      )}
      {/^https?:/i.test(source) ? <SafeLink url={source}>Open the source</SafeLink> : source && <p className={NOTE_CLASS}>Source: {source}</p>}
    </div>
  )
}
