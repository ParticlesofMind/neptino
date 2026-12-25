"use client"

import { readString } from "@/lib/student-work/card-content"
import { Caption, records, SafeLink, TEXT_CLASS, type ViewerProps } from "./parts"

export function DocumentText({ content }: ViewerProps) {
  return (
    <div className="@container bg-surface px-4 py-6 @2xl:px-10 @2xl:py-10">
      <div className="mx-auto max-w-[65ch] space-y-5">
        {readString(content.excerpt) && <p className={TEXT_CLASS}>{readString(content.excerpt)}</p>}
        {records(content.sections).map((section, index) => (
          <section key={index}>
            {readString(section.heading) && <h4 className="mb-1.5 text-xl">{readString(section.heading)}</h4>}
            <p className={TEXT_CLASS}>{readString(section.body)}</p>
          </section>
        ))}
        <SafeLink url={readString(content.url)}>Open the document</SafeLink>
      </div>
    </div>
  )
}

export function Sources({ content }: ViewerProps) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {records(content.entries).map((entry, index) => (
        <li key={index} className="py-3 text-base leading-relaxed">
          <span className="font-semibold">{readString(entry.title)}</span>
          <span className="text-muted-foreground"> {[readString(entry.creator), readString(entry.year)].filter(Boolean).join(", ")}</span>
          <span className="block"><SafeLink url={readString(entry.url)}>Open the source</SafeLink></span>
        </li>
      ))}
    </ul>
  )
}

/** Rows to compare. A phone shows one row at a time as its own block, a wide lesson shows the grid. */
export function Table({ content }: ViewerProps) {
  const columns = Array.isArray(content.columns) ? content.columns.map(String) : []
  const rows = Array.isArray(content.rows) ? content.rows.filter(Array.isArray).map((row) => (row as unknown[]).map((cell) => String(cell ?? ""))) : []
  if (rows.length === 0) return null
  return (
    <div className="@container">
      <div className="hidden overflow-x-auto @2xl:block" tabIndex={0} role="region" aria-label={readString(content.title) || "Table"}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>{columns.map((column, index) => <th key={index} scope="col" className="border-b-2 border-foreground py-3 pr-8 align-bottom text-lg font-semibold leading-snug">{column}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-border align-top">
                {columns.map((_, cell) => cell === 0
                  ? <th key={cell} scope="row" className="py-4 pr-8 text-base font-medium text-muted-foreground">{row[cell] ?? ""}</th>
                  : <td key={cell} className="py-4 pr-8 text-[17px] leading-relaxed">{row[cell] ?? ""}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-border border-y border-border @2xl:hidden">
        {rows.map((row, index) => (
          <li key={index} className="py-5">
            <p className="text-xl font-semibold leading-snug">{row[0]}</p>
            <dl className="mt-3 space-y-3">
              {columns.slice(1).map((column, cell) => (
                <div key={cell}><dt className="font-sans text-sm text-muted-foreground">{column}</dt><dd className="text-[17px] leading-snug">{row[cell + 1] ?? ""}</dd></div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Snippet({ content }: ViewerProps) {
  return (
    <figure className="@container ink">
      <pre tabIndex={0} className="overflow-x-auto px-4 py-6 font-mono text-[15px] leading-relaxed @2xl:px-8">{readString(content.code)}</pre>
      <Caption content={content} />
    </figure>
  )
}
