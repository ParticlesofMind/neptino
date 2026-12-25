import { readDebate } from "@/lib/student-work/debate"
import { readScene } from "@/lib/student-work/scene"
import { hasBeats, nextPair, readVerse } from "@/lib/student-work/verse"
import type { CardType } from "../types"

export interface BlockReadiness {
  title: string
  hasTitle: boolean
  hasContent: boolean
  canAddToCanvas: boolean
}

const LAYOUT_CARD_TYPES = new Set<CardType>([
  "layout-split",
  "layout-stack",
  "layout-feature",
  "layout-sidebar",
  "layout-quad",
  "layout-mosaic",
  "layout-triptych",
  "layout-trirow",
  "layout-banner",
  "layout-broadside",
  "layout-tower",
  "layout-pinboard",
  "layout-annotated",
  "layout-sixgrid",
  "layout-comparison",
  "layout-stepped",
  "layout-hero",
  "layout-dialogue",
  "layout-gallery",
  "layout-spotlight",
  "layout-flipcard",
  "layout-resizable-grid",
])

export function readTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()
}

function hasNamedEntries(value: unknown): boolean {
  if (!Array.isArray(value)) return false

  return value.some((entry) => {
    if (typeof entry === "string") return entry.trim().length > 0
    if (!entry || typeof entry !== "object") return false
    return Object.values(entry).some((field) => typeof field === "string" && field.trim().length > 0)
  })
}

function hasEntriesWithRequiredText(value: unknown, requiredKeys: string[]): boolean {
  if (!Array.isArray(value)) return false

  return value.some((entry) => {
    if (!entry || typeof entry !== "object") return false
    return requiredKeys.some((key) => readTrimmedString((entry as Record<string, unknown>)[key]).length > 0)
  })
}

export function hasActualContent(cardType: CardType, content: Record<string, unknown>): boolean {
  if (LAYOUT_CARD_TYPES.has(cardType)) return true

  switch (cardType) {
    case "text":
      return stripHtml(readTrimmedString(content.text)).length > 0
    case "image":
    case "video":
    case "animation":
    case "embed":
    case "model-3d":
    case "media":
      return readTrimmedString(content.url).length > 0
    case "audio":
      return readTrimmedString(content.url).length > 0 || readTrimmedString(content.transcript).length > 0
    case "document":
      return readTrimmedString(content.url).length > 0 || readTrimmedString(content.excerpt).length > 0 || hasEntriesWithRequiredText(content.sections, ["body"])
    case "rich-sim":
      return readTrimmedString(content.url).length > 0 || (hasNamedEntries(content.variables) && hasNamedEntries(content.results))
    case "village-3d":
      return true
    case "scene": {
      const { cast, steps } = readScene(content)
      return Boolean(cast?.every(({ name }) => name)) && steps.some(({ kind }) => kind === "line") && steps.some(({ kind }) => kind === "ask")
    }
    case "verse":
      return nextPair(readVerse(content), []) !== null || hasBeats(readVerse(content))
    case "debate":
      return readDebate(content).positions.length > 1
    case "flashcards":
      return hasNamedEntries(content.pairs)
    case "code-snippet":
      return readTrimmedString(content.code).length > 0
    case "map":
      return true
    case "chart":
    case "table":
      return hasNamedEntries(content.rows)
    case "diagram":
      return Array.isArray(content.nodes) && content.nodes.length > 0
    case "dataset":
      return readTrimmedString(content.source).length > 0 || (Array.isArray(content.records) && content.records.length > 0)
    case "interactive":
    case "form":
      return readTrimmedString(content.prompt).length > 0
    case "voice-recorder":
      return readTrimmedString(content.prompt).length > 0 || readTrimmedString(content.transcript).length > 0
    case "sorter":
      return hasNamedEntries(content.pairs) || hasNamedEntries(content.items)
    case "games":
      return hasNamedEntries(content.pairs) || hasNamedEntries(content.items) || readTrimmedString(content.fillText).length > 0
    case "chat":
      return readTrimmedString(content.topic).length > 0 || readTrimmedString(content.openingMessage).length > 0
    case "text-editor":
      return stripHtml(readTrimmedString(content.document)).length > 0
    case "code-editor":
      return readTrimmedString(content.code).length > 0
    case "whiteboard":
      return readTrimmedString(content.boardKey).length > 0 || readTrimmedString(content.prompt).length > 0
    case "slides":
      return hasNamedEntries(content.slides)
    case "timeline":
      return hasNamedEntries(content.events)
    case "legend":
      return hasEntriesWithRequiredText(content.items, ["label"])
    case "source-excerpt":
      return readTrimmedString(content.excerpt).length > 0
    case "citation":
      return readTrimmedString(content.creator).length > 0 || readTrimmedString(content.sourceUrl).length > 0 || readTrimmedString(content.url).length > 0
    case "bibliography":
      return hasNamedEntries(content.entries)
    case "gis-layer":
      return readTrimmedString(content.layerType).length > 0 || readTrimmedString(content.geometryType).length > 0 || readTrimmedString(content.sourceUrl).length > 0
    default:
      return Object.entries(content).some(
        ([key, value]) => key !== "title" && typeof value === "string" && value.trim().length > 0,
      )
  }
}

export function getBlockReadiness(cardType: CardType, content: Record<string, unknown>): BlockReadiness {
  const title = readTrimmedString(content.title)
  const hasTitle = title.length > 0
  const hasContent = hasActualContent(cardType, content)

  return {
    title,
    hasTitle,
    hasContent,
    canAddToCanvas: hasTitle && hasContent,
  }
}
