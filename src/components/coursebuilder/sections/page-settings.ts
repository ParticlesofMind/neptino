export type PageUnit = "cm" | "in"
export type MarginSide = "top" | "right" | "bottom" | "left"

export interface PageSettings {
  size: "a4" | "us-letter"
  orientation: "portrait" | "landscape"
  pageCount: number
  /** Millimetres, whatever unit the teacher types in. */
  margins: Record<MarginSide, number>
}

const DEFAULT_MARGINS_MM = { top: 25.4, right: 19.05, bottom: 25.4, left: 19.05 }
const MAX_MARGIN_MM = 80
const MM_PER: Record<PageUnit, number> = { cm: 10, in: 25.4 }

export function readPageSettings(saved: Record<string, unknown>): PageSettings {
  const margins = (saved.margins_mm ?? {}) as Partial<Record<MarginSide, unknown>>
  const margin = (side: MarginSide) => typeof margins[side] === "number" ? margins[side] as number : DEFAULT_MARGINS_MM[side]
  return {
    size: saved.page_size === "us-letter" ? "us-letter" : "a4",
    orientation: saved.page_orientation === "landscape" ? "landscape" : "portrait",
    pageCount: typeof saved.page_count === "number" ? saved.page_count : 1,
    margins: { top: margin("top"), right: margin("right"), bottom: margin("bottom"), left: margin("left") },
  }
}

export function writePageSettings(page: PageSettings) {
  return {
    page_size: page.size,
    page_orientation: page.orientation,
    page_count: page.pageCount,
    margins_mm: page.margins,
  }
}

export function formatMargin(mm: number, unit: PageUnit): string {
  return String(Math.round((mm / MM_PER[unit]) * 100) / 100)
}

/** Millimetres, or null while the text isn't a usable number. */
export function parseMargin(text: string, unit: PageUnit): number | null {
  const trimmed = text.trim().replace(",", ".")
  const value = Number(trimmed)
  if (!trimmed || !Number.isFinite(value) || value < 0) return null
  return Math.min(MAX_MARGIN_MM, value * MM_PER[unit])
}
