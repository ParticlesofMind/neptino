/**
 * Drafts a scene, a debate or a poem to take apart, from a passage and a teacher's wish.
 *
 * The AI proposes questions and responses. What it writes is checked here: every
 * quotation must be in the passage, and a part that fails is left out, so a draft
 * never puts words into a source. The teacher edits the result like any other card.
 */

import type { AiMessage } from "@/lib/ai/hosts"
import type { Look } from "@/lib/student-work/scene"
import { isQuotedFrom, readSpeeches, saidBy, type Speech } from "./passage"
import { readPoem } from "./poem"
import { asNumber, asRecord, asRecords, asText, readJson, type Raw } from "./reply"
import { verseContent, VERSE_TASK, versePrompt } from "./verse-draft"

export type DraftKind = "scene" | "debate" | "verse"

export interface CardDraft {
  content: Record<string, unknown>
  /** Parts the AI wrote that were left out, because they don't match the passage or give away what comes later. */
  leftOut: number
}

export const PASSAGE_LIMIT = 6_000
export const WISH_LIMIT = 1_000
const LINE_LIMIT = 32

const VOICE = `How to write:
- For students, in plain and lively words. Short sentences. No jargon, no praise, no exclamation marks.
- Never tell students what the text means as a fact. Show them what the words do and leave them something to decide.
- Write in the language of the teacher's wish.
- Every "evidence" or "quote" is copied exactly from the passage, three to twelve words in a row, or a whole sentence if it is shorter. Never shorten, join, or change it.
- Reply with one JSON object and nothing else.`

const SCENE_TASK = `You help a teacher turn a dialogue into a scene that students direct. The lines are played on a stage by two figures. Now and then the scene stops and the student, as director, decides how it is played. Then the text answers back.

Choose 3 places to stop, or 2 if the dialogue is very short, where the words can honestly be played in different ways. For each, write one question and three options. The options must be about how it is PLAYED (a gesture, a tone, a distance, a silence), not about what it means, and they must lead to clearly different scenes. None of them is the right one.
The question is about the speech the student has just heard, the one before the stop. Ask about one physical thing, not "how does he react" or "how does she deliver it".
For every option, think in this order. "evidence": exact words from the speech or one before it. "by": the name in front of that speech. "backs": what in those speeches fits this choice. "trouble": what in those speeches makes this choice odd or hard to play. There is always something. Then "answer": two or three short sentences to the student, as a sharp-eyed friend sitting next to them would say it. It must contain the trouble, and may end in a question. Never repeat the option, and never just say that they speak the line. Vary how the answers are built, and don't lean on "however" or "but the text". Never mention words that come later in the scene, not even in "place" or "title". Use different evidence for each option where you can.

An example of the standard, for Romeo's first words to Juliet ("If I profane with my unworthiest hand / This holy shrine, the gentle sin is this: / My lips, two blushing pilgrims, ready stand / To smooth that rough touch with a tender kiss."):
question: "That was his first line to her. What is he doing with her hand?"
option: "He has taken it, and he isn't letting go", evidence "my unworthiest hand", backs "He speaks first, and of touching her", trouble "He calls his own hand unworthy and the touch a sin", answer "An odd thing for a bold man to say. He calls his own hand unworthy, and touching hers a sin. Is he that humble, or is it a very good line?"
option: "He touches it, and waits", evidence "My lips, two blushing pilgrims, ready stand", backs "He asks before he kisses", trouble "He already called the touch rough, and his lips are ready", answer "He waits, but not for long. By his own account the touch was rough, and his lips are ready to make up for it."
"distance" is how close the two stand afterwards: 0 is touching, 100 is as far apart as possible. "hold" is seconds of silence before the next line, 0 to 4. "pace" is "slow", "even" or "quick".

JSON shape:
{"title": "...", "place": "where and when, in a few words", "stage": "candle" for night or indoors, or "daylight", "distance": 80, "looks": {"first name": "man", "second name": "queen"}, "arms": "down", "opening": "two or three sentences: who they are and what has just happened", "closing": "one or two sentences: a question to think about next",
"decisions": [{"after": 1, "question": "...", "options": [{"label": "up to ten words", "distance": 40, "hold": 1, "pace": "slow", "evidence": "...", "by": "...", "backs": "...", "trouble": "...", "answer": "..."}]}]}
"looks" gives each of the two one figure: "gallant" (a young man with a cape and a feathered cap), "man", "king", "woman" or "queen". "arms" is "raised" only when they hold their palms up to each other, and otherwise "down".
"after" is the number of the speech after which the scene stops.`

const DEBATE_TASK = `You help a teacher make a debate card. A student takes a position. Then the passage itself challenges that position with its strongest evidence against it, and the student has to answer in writing.

Write 2 to 4 positions a thoughtful person could really hold about the teacher's question. They must disagree with each other. For each, find the words in the passage that make it HARDEST to hold. That is its "quote". "challenge" is one or two sentences that turn those words against the position and end in a question. It must argue against the position, not for it: before you choose a quote, check that someone who holds the position would rather not hear it.

JSON shape:
{"title": "...", "prompt": "the question, in one sentence", "task": "one sentence: what to write back", "positions": [{"label": "up to twelve words", "quote": "...", "challenge": "..."}]}`

const numbered = (speeches: Speech[]) => speeches.map(({ name, text }, index) => `[${index + 1}] ${name}: ${text}`).join("\n")

const LOOKS = new Set<string>(["gallant", "man", "king", "woman", "queen"] satisfies Look[])

/** Why a passage can't become this card, in words for the teacher. Empty when it can. */
export function draftProblem(kind: DraftKind, passage: string): string {
  if (passage.trim().length < 80) return "Paste a longer passage, so there is something to work with."
  if (kind === "verse") {
    const count = readPoem(passage).lines.length
    return count < 4 ? "Paste at least four lines, each on its own row." : count > LINE_LIMIT ? `This has ${count} lines. Choose a part of up to ${LINE_LIMIT}, so students can hear all the rhymes.` : ""
  }
  if (kind !== "scene") return ""
  const speeches = readSpeeches(passage)
  const names = new Set(speeches.map(({ name }) => name))
  if (names.size < 2) return "A scene needs two people who talk. Put each name in front of what they say, like \"Romeo: ...\"."
  if (names.size > 2) return `A scene has two people, and this passage has ${names.size}: ${[...names].join(", ")}. Choose a part where only two talk.`
  return ""
}

export function buildDraftMessages(kind: DraftKind, passage: string, wish: string): AiMessage[] {
  const task = { scene: SCENE_TASK, debate: DEBATE_TASK, verse: VERSE_TASK }[kind]
  const shown = { scene: () => numbered(readSpeeches(passage)), debate: () => passage.trim(), verse: () => versePrompt(passage) }[kind]()
  return [
    { role: "system", content: `${task}\n\n${VOICE}` },
    {
      role: "user",
      content: [
        `What the teacher wants:\n${wish.trim() || "Choose what is most worth arguing about."}`,
        `The passage:\n${shown}`,
      ].join("\n\n"),
    },
  ]
}

function sceneContent(raw: Raw, passage: string): CardDraft | null {
  const speeches = readSpeeches(passage)
  const names = [...new Set(speeches.map(({ name }) => name))]
  const idOf = (name: string) => `person-${names.indexOf(name) + 1}`
  const heardBy = (stop: number) => speeches.slice(0, stop).map(({ text }) => text).join("\n")
  // The AI sometimes counts one speech short and quotes the next one. The stop belongs after the words it is about.
  const decisions = asRecords(raw.decisions).map((entry) => {
    const after = Number(entry.after)
    const quotes = asRecords(entry.options).map((option) => asText(option.evidence))
    const oneLate = quotes.some((quote) => !isQuotedFrom(heardBy(after), quote) && isQuotedFrom(heardBy(after + 1), quote))
    return { ...entry, after: oneLate ? after + 1 : after } as Raw
  })
  let leftOut = 0
  const looks = new Map(Object.entries(asRecord(raw.looks)).map(([name, look]) => [name.toLowerCase(), asText(look)]))

  const script = speeches.flatMap(({ name, text }, index) => {
    const line = { say: idOf(name), text }
    const decision = decisions.find((entry) => entry.after === index + 1)
    if (!decision || !asText(decision.question)) return [line]
    const written = asRecords(decision.options).filter((option) => asText(option.label) && asText(option.answer))
    // A quotation from later in the scene would give away lines the student has not heard.
    const options = written.filter((option) => {
      const quote = asText(option.evidence)
      const by = asText(option.by).toLowerCase()
      const speakers = saidBy(speeches.slice(0, index + 1), quote).map((speaker) => speaker.toLowerCase())
      return isQuotedFrom(heardBy(index + 1), quote) && (!by || speakers.length === 0 || speakers.includes(by))
    })
    leftOut += written.length - options.length
    if (options.length < 2) return [line]
    return [line, {
      ask: `decision-${index + 1}`,
      question: asText(decision.question),
      options: options.map((option, place) => ({
        id: String(place + 1),
        label: asText(option.label),
        distance: asNumber(option.distance, 0, 100, 50),
        hold: asNumber(option.hold, 0, 4, 0),
        pace: ["slow", "even", "quick"].includes(asText(option.pace)) ? asText(option.pace) : "even",
        answer: asText(option.answer),
        evidence: asText(option.evidence),
      })),
    }]
  })
  if (script.length === speeches.length) return null

  return {
    leftOut,
    content: {
      title: asText(raw.title) || "Direct the scene",
      stage: raw.stage === "daylight" ? "daylight" : "candle",
      place: asText(raw.place),
      distance: asNumber(raw.distance, 0, 100, 80),
      cast: names.map((name) => {
        const look = looks.get(name.toLowerCase()) ?? ""
        return { id: idOf(name), name, ...(LOOKS.has(look) ? { look } : {}) }
      }),
      arms: raw.arms === "raised" ? "raised" : "down",
      opening: asText(raw.opening),
      closing: asText(raw.closing),
      script,
    },
  }
}

function debateContent(raw: Raw, passage: string): CardDraft | null {
  const written = asRecords(raw.positions).filter((entry) => asText(entry.label) && asText(entry.challenge))
  const positions = written.filter((entry) => isQuotedFrom(passage, asText(entry.quote)))
  if (positions.length < 2) return null
  return {
    leftOut: written.length - positions.length,
    content: {
      title: asText(raw.title) || "Take a position",
      prompt: asText(raw.prompt),
      task: asText(raw.task),
      passage: passage.trim(),
      positions: positions.map((entry, index) => ({
        id: String(index + 1),
        label: asText(entry.label),
        quote: asText(entry.quote),
        challenge: asText(entry.challenge),
      })),
    },
  }
}

/** Null when the reply holds nothing usable. */
export function readDraft(kind: DraftKind, passage: string, reply: string): CardDraft | null {
  const raw = readJson(reply)
  if (!raw) return null
  if (kind === "verse") return verseContent(raw, passage)
  return kind === "scene" ? sceneContent(raw, passage) : debateContent(raw, passage)
}
