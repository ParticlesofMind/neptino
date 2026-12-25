/** The rows of a dataset card, and reading them from what a teacher pastes or uploads. */

export interface DataTable { fields: string[]; rows: string[][] }

/** A lesson carries its data with it, so there is an end to what a card can hold. */
export const MAX_ROWS = 1000
export const MAX_FIELDS = 20

const asCell = (value: unknown) => (value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value))

export function readDataset(content: Record<string, unknown>): DataTable {
  const records = (Array.isArray(content.records) ? content.records : [])
    .filter((record): record is Record<string, unknown> => typeof record === "object" && record !== null && !Array.isArray(record))
  const named = Array.isArray(content.fields) ? content.fields.map(String) : []
  const fields = named.length > 0 ? named : Object.keys(records[0] ?? {})
  return { fields, rows: records.map((record) => fields.map((field) => asCell(record[field]))) }
}

/** What the card stores for a table. The counts are kept too, for lists that show no rows. */
export function writeDataset({ fields, rows }: DataTable) {
  return {
    fields,
    records: rows.map((row) => Object.fromEntries(fields.map((field, index) => [field, row[index] ?? ""]))),
    rows: rows.length,
    columns: fields.length,
  }
}

function splitCells(text: string, delimiter: string): string[][] {
  const rows: string[][] = [[""]]
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!
    const row = rows.at(-1)!
    if (quoted) {
      if (char !== '"') row[row.length - 1] += char
      else if (text[index + 1] === '"') { row[row.length - 1] += '"'; index += 1 }
      else quoted = false
    } else if (char === '"' && row.at(-1) === "") quoted = true
    else if (char === delimiter) row.push("")
    else if (char === "\n") rows.push([""])
    else if (char !== "\r") row[row.length - 1] += char
  }
  return rows.map((row) => row.map((cell) => cell.trim())).filter((row) => row.some(Boolean))
}

/** Names must differ, because each row is stored by them. */
function nameFields(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name, index) => {
    const base = name || `Column ${index + 1}`
    let unique = base
    for (let count = 2; used.has(unique); count += 1) unique = `${base} ${count}`
    used.add(unique)
    return unique
  })
}

/** Reads cells copied from a spreadsheet, a CSV file, or a JSON list of records. The first line names the columns. */
export function parseDataset(source: string): DataTable | null {
  const text = source.replace(/^\uFEFF/, "").trim()
  if (/^[[{]/.test(text)) {
    try {
      const parsed: unknown = JSON.parse(text)
      const table = readDataset({ records: Array.isArray(parsed) ? parsed : [parsed] })
      return table.rows.length > 0 && table.fields.length > 0 ? trim(table) : null
    } catch { return null }
  }
  const head = text.split("\n", 1)[0]!
  const delimiter = ["\t", ";", ","].map((mark) => ({ mark, count: head.split(mark).length })).sort((one, two) => two.count - one.count)[0]!.mark
  const [names, ...rows] = splitCells(text, delimiter)
  if (!names || rows.length === 0) return null
  const width = Math.max(names.length, ...rows.map((row) => row.length))
  return trim({ fields: nameFields(Array.from({ length: width }, (_, index) => names[index] ?? "")), rows: rows.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? "")) })
}

const trim = ({ fields, rows }: DataTable): DataTable => ({ fields: fields.slice(0, MAX_FIELDS), rows: rows.slice(0, MAX_ROWS).map((row) => row.slice(0, MAX_FIELDS)) })

const toNumber = (cell: string) => (/^[-+]?[\d,\s]*\.?\d+%?$/.test(cell) ? Number(cell.replace(/[,\s%]/g, "")) : NaN)

/** Rows in the order of one column: numbers by size, words by the alphabet, gaps last. */
export function sortRows(rows: string[][], column: number, isDown: boolean): string[][] {
  return rows.toSorted((one, two) => {
    const [a, b] = [one[column] ?? "", two[column] ?? ""]
    if (!a || !b) return a ? -1 : b ? 1 : 0
    const [x, y] = [toNumber(a), toNumber(b)]
    const order = Number.isNaN(x) || Number.isNaN(y) ? a.localeCompare(b, undefined, { numeric: true }) : x - y
    return isDown ? -order : order
  })
}
