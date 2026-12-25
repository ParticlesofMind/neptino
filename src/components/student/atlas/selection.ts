/** Reads what a student points at on a lesson page: a held word, or highlighted text. */

import type { AtlasSelection } from "@/lib/lesson-chat/atlas"

const TEXT_LIMIT = 400
const SENTENCE_LIMIT = 300
/** The smallest box of text around a word: a paragraph, a list item, a line of verse. */
const PASSAGE = "p, li, td, th, dd, dt, figcaption, blockquote, pre, h1, h2, h3, h4, button, label"

export interface Pointed extends AtlasSelection {
  /** The card it is on, or null for the page around the cards. */
  cardId: string | null
  range: Range
}

const elementOf = (node: Node | null) => (node instanceof Element ? node : node?.parentElement ?? null)
const tidy = (text: string) => text.replace(/\s+/g, " ").trim()

/** The sentence of `passage` that holds `text`. */
export function sentenceAround(passage: string, text: string): string {
  const whole = tidy(passage)
  const at = whole.indexOf(text)
  if (at === -1) return ""
  const sentences = [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(whole)]
  const touched = sentences.filter(({ index, segment }) => index < at + text.length && index + segment.length > at)
  return touched.map(({ segment }) => segment).join("").trim().slice(0, SENTENCE_LIMIT)
}

/** What is selected on the lesson page, or null when that is nothing Atlas can speak about. */
export function readSelection(selection: Selection | null = document.getSelection()): Pointed | null {
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  const text = tidy(selection.toString()).slice(0, TEXT_LIMIT)
  const element = elementOf(range.startContainer)
  if (!/[\p{L}\p{N}]/u.test(text) || !element?.closest("main, [data-maker]") || element.closest("[data-atlas], input, textarea")) return null
  return {
    text,
    sentence: sentenceAround(element.closest(PASSAGE)?.textContent ?? "", text),
    isMine: element.closest("[contenteditable=true]") !== null,
    cardId: element.closest<HTMLElement>("[data-card]")?.dataset.card ?? null,
    range,
  }
}

interface CaretDocument {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  caretRangeFromPoint?: (x: number, y: number) => Range | null
}

/** Selects the word at a point on the screen. */
export function selectWordAt(x: number, y: number): boolean {
  const page = document as unknown as CaretDocument
  const position = page.caretPositionFromPoint?.(x, y)
  const old = position ? null : page.caretRangeFromPoint?.(x, y)
  const node = position?.offsetNode ?? old?.startContainer
  const offset = position?.offset ?? old?.startOffset ?? 0
  if (node?.nodeType !== Node.TEXT_NODE) return false
  const words = new Intl.Segmenter(undefined, { granularity: "word" }).segment(node.textContent ?? "")
  const word = words.containing(offset) ?? words.containing(offset - 1)
  if (!word?.isWordLike) return false
  const range = document.createRange()
  range.setStart(node, word.index)
  range.setEnd(node, word.index + word.segment.length)
  // The nearest text can be far from an empty spot on the page.
  const box = range.getBoundingClientRect()
  if (x < box.left - 4 || x > box.right + 4 || y < box.top - 4 || y > box.bottom + 4) return false
  document.getSelection()?.removeAllRanges()
  document.getSelection()?.addRange(range)
  return true
}

/** The card being read: the one at the middle of the screen, or else the nearest to it. */
export function cardInView(): string | null {
  const middle = window.innerHeight / 2
  const distance = (box: DOMRect) => (box.top > middle ? box.top - middle : box.bottom < middle ? middle - box.bottom : 0)
  const cards = [...document.querySelectorAll<HTMLElement>("main [data-card]")]
    .map((element) => ({ id: element.dataset.card!, away: distance(element.getBoundingClientRect()) }))
  return cards.sort((one, two) => one.away - two.away)[0]?.id ?? null
}
