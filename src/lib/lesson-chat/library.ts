/** Finds the entries of the Atlas library that a question is about. */

import type { SupabaseClient } from "@supabase/supabase-js"
import type { AtlasRequest, LibraryEntry } from "./atlas"

const ENTRY_LIMIT = 3
const LINK_LIMIT = 6
const WORD_LIMIT = 8
/** Longer than this, highlighted words are a passage, and a word in it is not what it is about. */
const NAME_WORDS = 5

/** Common words that also stand in titles, so they say nothing about which entry is meant. */
const COMMON = new Set(["about", "after", "before", "from", "have", "into", "that", "them", "they", "this", "what", "when", "where", "which", "with", "would", "your", "does", "mean", "tell", "work", "world", "first", "love"])

interface Row {
  id: string
  title: string
  knowledge_type: string
  era_label: string | null
  summary: string | null
  metadata: unknown
}

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const tellingWords = (text: string) => [...new Set(wordsOf(text).filter((word) => word.length >= 4 && !COMMON.has(word)))]

function linksOf(metadata: unknown): string[] {
  const { connections } = (metadata ?? {}) as { connections?: unknown }
  return Array.isArray(connections)
    ? connections.map((link: { title?: unknown } | null) => link?.title).filter((title): title is string => typeof title === "string").slice(0, LINK_LIMIT)
    : []
}

/** Whether the words name this entry: its whole title, a person's surname, or a pointed name inside the title. */
function isNamed(row: Row, asked: Set<string>, name: string): boolean {
  const title = wordsOf(row.title)
  if (name && title.join(" ").includes(name)) return true
  const telling = title.filter((word) => word.length >= 4)
  if (telling.length > 0 && telling.every((word) => asked.has(word))) return true
  const surname = title.at(-1) ?? ""
  return row.knowledge_type === "Person" && surname.length >= 4 && asked.has(surname)
}

/** A lookup that fails costs Atlas a source, not its answer. */
export async function findInLibrary(supabase: SupabaseClient, { selection, messages }: Pick<AtlasRequest, "selection" | "messages">): Promise<LibraryEntry[]> {
  const pointed = selection && !selection.isComment && wordsOf(selection.text).length <= NAME_WORDS ? selection.text : ""
  const question = messages.findLast(({ role }) => role === "user")?.content ?? ""
  const telling = tellingWords(`${pointed} ${question}`).slice(0, WORD_LIMIT)
  if (telling.length === 0) return []

  const { data } = await supabase
    .from("encyclopedia_items")
    .select("id,title,knowledge_type,era_label,summary,metadata")
    .or(telling.map((word) => `title.ilike.%${word}%`).join(","))
    .limit(40)

  const asked = new Set(wordsOf(`${pointed} ${question}`))
  const name = tellingWords(pointed).length > 0 ? wordsOf(pointed).join(" ") : ""
  const known = new Set<string>()
  return ((data ?? []) as Row[])
    .filter((row) => row.summary && isNamed(row, asked, name))
    // What is pointed at comes first, and then the fullest text, because some subjects are in the library twice.
    .sort((a, b) => Number(wordsOf(b.title).join(" ") === name) - Number(wordsOf(a.title).join(" ") === name) || b.summary!.length - a.summary!.length)
    .filter(({ title }) => !known.has(title.toLowerCase()) && known.add(title.toLowerCase()))
    .slice(0, ENTRY_LIMIT)
    .map(({ id, title, era_label, summary, metadata }) => ({ id, title, era: era_label ?? "", summary: summary!, links: linksOf(metadata) }))
}
