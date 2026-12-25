/** Reads the passage a teacher pastes. The words of a card always come from here, never from the AI. */

export interface Speech {
  name: string
  text: string
}

/** "ROMEO: text", "Romeo. text" or a name alone on its line. */
const SPEAKER = /^\s*(\p{Lu}[\p{L}’'.-]*(?: \p{Lu}[\p{L}’'.-]*){0,2})\s*(?::\s*(.*)|\.\s+(\S.*)|)$/u

/** A line that only says something was left out. */
const CUT = /^\s*[[(]?\s*(\.\s?){2,}[\])]?\s*$|^\s*…\s*$/

function tidyName(raw: string): string {
  const name = raw.replace(/\.$/, "")
  return name === name.toUpperCase()
    ? name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase())
    : name
}

/** Names that stand in front of a line more than once, or are marked with a colon. */
export function readSpeeches(passage: string): Speech[] {
  const rows = passage.replace(/\r/g, "").split("\n").filter((row) => !CUT.test(row)).map((row) => {
    const match = SPEAKER.exec(row)
    return { row: row.trim(), name: match ? tidyName(match[1]!) : "", rest: match?.[2] ?? match?.[3] ?? "", colon: row.includes(":") && match?.[2] !== undefined }
  })
  const seen = new Map<string, number>()
  for (const { name } of rows) if (name) seen.set(name, (seen.get(name) ?? 0) + 1)

  const speeches: Speech[] = []
  for (const { row, name, rest, colon } of rows) {
    const speaks = name && (colon || seen.get(name)! > 1 || (rest === "" && row === row.toUpperCase()))
    if (speaks) speeches.push({ name, text: rest.trim() })
    else if (row && speeches.length > 0) {
      const last = speeches[speeches.length - 1]!
      last.text = last.text ? `${last.text}\n${row}` : row
    }
  }
  return speeches.filter(({ text }) => text)
}

const plain = (text: string) =>
  text.toLowerCase().replace(/[’'‘]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()

/** Whether the passage really says this. Punctuation, capitals and line breaks don't matter. */
export function isQuotedFrom(passage: string, quote: string): boolean {
  const wanted = plain(quote)
  return wanted !== "" && ` ${plain(passage)} `.includes(` ${wanted} `)
}

/** Everyone who says these words within one speech. */
export const saidBy = (speeches: Speech[], quote: string): string[] =>
  [...new Set(speeches.filter(({ text }) => isQuotedFrom(text, quote)).map(({ name }) => name))]
