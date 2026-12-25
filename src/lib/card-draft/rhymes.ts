/** Which English words rhyme, from a pronunciation dictionary. scripts/build-rhymes.mjs makes the list. */

import { lastWord } from "@/lib/student-work/verse"

/** Each word with the numbers of the groups it rhymes in. A word said in two ways is in two groups. */
export type RhymeBook = Map<string, number[]>

export function readRhymeBook(list: string): RhymeBook {
  const book: RhymeBook = new Map()
  list.split("\n").forEach((row, group) => {
    for (const word of row.split(" ")) if (word) book.set(word, [...(book.get(word) ?? []), group])
  })
  return book
}

let loading: Promise<RhymeBook | null> | null = null

/** The list, loaded once and only when a poem needs it. Null when it can't be loaded. */
export function loadRhymeBook(): Promise<RhymeBook | null> {
  loading ??= fetch("/rhymes/en.txt")
    .then(async (reply) => (reply.ok ? readRhymeBook(await reply.text()) : null))
    .catch(() => null)
    .then((book) => {
      if (!book) loading = null
      return book
    })
  return loading
}

/** The word that carries the rhyme, as the list spells it. */
export const endWord = (line: string) => (lastWord(line).word.split("-").at(-1) ?? "").toLowerCase().replace(/[’']/g, "")

/** How the end of a line sounds, guessed from its spelling. */
function ending(line: string) {
  const word = endWord(line)
  const match = /[aeiouy]+[^aeiouy]+e$|[aeiouy]+[^aeiouy]*$/.exec(word)
  return (match?.[0] ?? word).replace(/(.)\1+/g, "$1")
}

/** Whether two lines rhyme, or null when the list doesn't know one of the words. */
export function doRhyme(book: RhymeBook, first: string, second: string): boolean | null {
  const [one, two] = [endWord(first), endWord(second)]
  if (one && one === two) return true
  const [groups, others] = [book.get(one), book.get(two)]
  return groups && others ? groups.some((group) => others.includes(group)) : null
}

/** Old rhymes that have drifted apart, like "temperate" and "date", are still close together in the poem. */
const NEARBY = 4

/** A letter for every line that seems to rhyme with another, and none for the rest. */
export function suggestRhymes(lines: string[], rhymeBook: RhymeBook | null = null): string[] {
  // When most words are unknown, the poem is probably not in English.
  const isKnown = rhymeBook && lines.filter((line) => rhymeBook.has(endWord(line))).length * 2 >= lines.length
  const book = isKnown ? rhymeBook : null
  const looksAlike = (first: string, second: string) => ending(first) !== "" && ending(first) === ending(second)
  const partnerOf = (index: number) => {
    const bySound = book ? lines.findIndex((line, at) => at !== index && doRhyme(book, line, lines[index]!)) : -1
    if (bySound !== -1) return bySound
    return lines.findIndex((line, at) => at !== index && (!book || Math.abs(at - index) <= NEARBY) && looksAlike(line, lines[index]!))
  }

  const letters = lines.map(() => "")
  let used = 0
  lines.forEach((_, index) => {
    const partner = partnerOf(index)
    if (partner === -1) return
    const letter = letters[index] || letters[partner] || String.fromCharCode(65 + (used++ % 26))
    letters[index] = letter
    letters[partner] ||= letter
  })
  return letters
}
