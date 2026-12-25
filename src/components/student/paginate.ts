export interface PageItem {
  key: string
  height: number
  /** Needs a sheet turned sideways. */
  wide: boolean
  /** Always starts a page. */
  startsPage?: boolean
}

export interface PageSize {
  width: number
  height: number
  /** The sheet for wide cards. */
  sideways: { width: number; height: number }
  margins: { top: number; right: number; bottom: number; left: number }
}

export interface PageLayout {
  /** Where each item starts, from the top of the first page. */
  tops: number[]
  pages: Array<{ top: number; height: number; wide: boolean; firstKey: string }>
  height: number
}

const ITEM_GAP = 20
const PAGE_GAP = 32

/**
 * Lays cards out on pages. A card is never cut: one that doesn't fit moves to the next page, and
 * one taller than a page makes its own page longer. With `breaks` the pages keep starting at those
 * cards, so nothing jumps to another page while a student is answering.
 */
export function paginate(items: PageItem[], { height, sideways, margins }: PageSize, breaks?: ReadonlySet<string>): PageLayout {
  const tops: number[] = []
  const pages: PageLayout["pages"] = []
  let bottom = 0
  items.forEach((item, index) => {
    const page = pages.at(-1)
    const full = item.wide ? sideways.height : height
    const fits = page !== undefined && bottom + ITEM_GAP + item.height <= page.top + full - margins.bottom
    if (!page || item.startsPage || item.wide !== page.wide || (breaks ? breaks.has(item.key) : !fits)) {
      const top = page ? page.top + page.height + PAGE_GAP : 0
      pages.push({ top, height: full, wide: item.wide, firstKey: item.key })
      tops[index] = top + margins.top
    } else {
      tops[index] = bottom + ITEM_GAP
    }
    bottom = tops[index]! + item.height
    const open = pages.at(-1)!
    open.height = Math.max(open.height, bottom + margins.bottom - open.top)
  })
  const last = pages.at(-1)
  return { tops, pages, height: last ? last.top + last.height : 0 }
}
