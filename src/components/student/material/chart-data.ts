import type { Content } from "./parts"

export interface ChartData {
  labelName: string
  labels: string[]
  series: Array<{ name: string; values: number[] }>
}

const MAX_SERIES = 4
const toNumber = (value: unknown) => {
  const number = typeof value === "number" ? value : Number(String(value ?? "").replace(/[,\s%]/g, ""))
  return Number.isFinite(number) ? number : 0
}

/** Reads both ways a chart card stores its numbers. Null when it has none: a chart never invents data. */
export function chartData(content: Content): ChartData | null {
  if (Array.isArray(content.chartData) && content.chartData.length > 0) {
    const rows = content.chartData as Array<Record<string, unknown>>
    const keys = Object.keys(rows[0] ?? {})
    const labelName = keys.find((key) => typeof rows[0]![key] === "string") ?? keys[0] ?? ""
    const names = keys.filter((key) => key !== labelName && typeof rows[0]![key] === "number").slice(0, MAX_SERIES)
    if (names.length === 0) return null
    return { labelName, labels: rows.map((row) => String(row[labelName] ?? "")), series: names.map((name) => ({ name, values: rows.map((row) => toNumber(row[name])) })) }
  }
  if (!Array.isArray(content.columns) || !Array.isArray(content.rows)) return null
  const columns = content.columns.map(String)
  const rows = content.rows.filter((row): row is unknown[] => Array.isArray(row) && row.some((cell) => String(cell ?? "").trim() !== ""))
  if (columns.length < 2 || rows.length === 0) return null
  return {
    labelName: columns[0]!,
    labels: rows.map((row) => String(row[0] ?? "")),
    series: columns.slice(1, MAX_SERIES + 1).map((name, index) => ({ name, values: rows.map((row) => toNumber(row[index + 1])) })),
  }
}

export const formatNumber = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2, notation: Math.abs(value) >= 100_000 ? "compact" : "standard", useGrouping: Math.abs(value) >= 10_000 }).format(value)

/** Round steps that cover the values. The scale starts at zero unless the values sit far from it. */
export function niceScale(values: number[]): { ticks: number[]; low: number; high: number } {
  const max = Math.max(...values)
  const min = Math.min(...values)
  const from = min >= 0 && min < max * 0.5 ? 0 : min
  const to = max <= 0 && max > min * 0.5 ? 0 : max
  const rough = (to - from || Math.abs(to) || 1) / 4
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((unit) => unit * size).find((unit) => unit >= rough) ?? rough
  const low = Math.floor(from / step) * step
  const count = Math.max(1, Math.ceil((to - low) / step - 1e-9))
  const ticks = Array.from({ length: count + 1 }, (_, index) => Number((low + index * step).toPrecision(12)))
  return { ticks, low, high: ticks[ticks.length - 1]! }
}
