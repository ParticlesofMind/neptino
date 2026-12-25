/**
 * Builds public/rhymes/en.txt: English words grouped by how they end, one group per row.
 *
 *   npm pack cmu-pronouncing-dictionary && tar xzf cmu-pronouncing-dictionary-*.tgz
 *   node scripts/build-rhymes.mjs package/index.js
 *
 * The pronunciations are the CMU Pronouncing Dictionary, Carnegie Mellon University (BSD licence).
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const { dictionary } = await import(pathToFileURL(process.argv[2]).href)
const groups = new Map()
for (const [entry, sounds] of Object.entries(dictionary)) {
  const word = entry.replace(/\(\d+\)$/, "").replace(/'/g, "")
  if (!/^[a-z]+$/.test(word)) continue
  const parts = sounds.split(" ")
  // A rhyme starts at the last vowel with any stress on it.
  const from = parts.findLastIndex((sound) => /[12]$/.test(sound))
  if (from === -1) continue
  const key = parts.slice(from).join(" ").replace(/\d/g, "")
  if (!groups.has(key)) groups.set(key, new Set())
  groups.get(key).add(word)
}
const rows = [...groups.values()].filter((words) => words.size > 1).map((words) => [...words].sort().join(" "))
mkdirSync("public/rhymes", { recursive: true })
writeFileSync("public/rhymes/en.txt", `${rows.join("\n")}\n`)
console.log(`${rows.length} groups`)
