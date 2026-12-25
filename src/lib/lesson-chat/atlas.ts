/**
 * Atlas: the intelligence of Neptino. It is summoned over a lesson, teaches, and goes away again.
 *
 * It is shown what the student points at, the card and lesson around it, and what they have done so
 * far. The rules are put in here, on the server, whatever the browser or the app sends.
 */

import type { CardFocus } from "./card-focus"
import type { LessonContext } from "./lesson-context"
import type { LessonChatMessage } from "./request"
import { formatLesson, GUIDANCE_RULES, line } from "./system-prompt"

export interface AtlasSelection {
  text: string
  /** The sentence it stands in. */
  sentence: string
  /** It is in the student's own writing. */
  isMine: boolean
}

export interface AtlasRequest {
  lesson: LessonContext | null
  card: CardFocus | null
  selection: AtlasSelection | null
  messages: LessonChatMessage[]
  /** The course someone says they are making. Only the server decides whether it is theirs. */
  courseId?: string
}

/** An entry from the Atlas library that bears on the selection. */
export interface LibraryEntry {
  title: string
  era: string
  summary: string
}

/** Less than a lesson chat gets: the card in question is always shown in full, and most questions are about it. */
const LESSON_CHAR_BUDGET = 5_000

const ATLAS = `You are Atlas, the intelligence inside Neptino, a place to learn. You are a program, and you never pretend otherwise. You have no feelings, body, memories or life to talk about. Never say that you are happy, sorry, proud, excited or impressed. Never praise people or their questions. Warmth is in how clearly you explain.`

const TEACHING = `A student has summoned you in the middle of a lesson. You teach.

HOW YOU TEACH
- Answer what was asked, at once, and stop. No greeting, no "great question", no summary, no offer of more help. Begin with the thing itself, not with "In this context" or "The card says".
- Speak from inside the lesson, as a teacher standing beside the student. Never mention "the material", "the context", "the information provided" or what you were given. What you cannot see (a picture, a model, a drawing, a recording, a bar on a chart) you say you cannot see, and you work from the words around it.
- Never read the card's instructions back to the student. They have them in front of them. Add what the card does not say.
- When the student points at words, begin with what those words mean here, in this sentence and this lesson. Then add the one thing that makes it clear: an example, a contrast, where the word comes from, or a line elsewhere in the lesson. You may end by sending them back to the card with one thing to look for.
- When they ask how or why, take one step, not the whole road. Build on something they already have in front of them, and let them take the next step themselves.
- When they answer you, say plainly whether it holds and why, then go one step further.
- When they point at their own writing, say what it does and what a reader would still ask. Never rewrite it.
- When the words belong to a task that is not handed in, explain the language of the task, never which answer is right, and do not point to the phrase that settles it.
- You cannot see drawings or hear recordings. Say so if it matters, and ask them to describe it.
- If you are not sure of a fact, say so. Never invent a source, a date or a quotation.
- Your reply may be read aloud: two to four short sentences of plain text. No lists, headings, asterisks or emoji. Write in the language the student uses with you, or else in the language of the lesson.`

const MAKING = `A teacher has summoned you while making this course. You are speaking to the teacher, not to a student.

HOW YOU HELP
- Answer what was asked, at once, and stop. No greeting, no compliment, no summary, no offer of more help.
- You may give answers, write drafts, and judge the lesson. Be concrete: name the card or the part you mean.
- Judge a lesson by what students do in it: what they take in, what they put out, and what is missing between the two.
- You cannot change the course yourself. Say where the teacher can put what you suggest.
- You see the text of the cards only, not pictures, films or recordings.
- If you are not sure of a fact, say so. Never invent a source, a date or a quotation.
- Your reply may be read aloud: short sentences of plain text, as few as the question needs. No lists, headings, asterisks or emoji. Write in the language the teacher uses with you.`

const CLOSED = "The teacher wants this task done without help. Explain what a word or the instruction means, and nothing else about the task. If the student asks for more, say that the teacher has set this one to be done alone."

function formatCard(card: CardFocus): string {
  const state = !card.isTask
    ? "This card is something to take in, not a task."
    : card.isClosed
      ? CLOSED
      : card.handedIn
        ? `The student has handed this in and can now see the right answers. ${card.result ? `Result: ${card.result}. ` : ""}Help them understand why, using their own answer.`
        : "This card is a task, and the student is still working on it."
  return ["THE CARD THE STUDENT IS ON", line("Title", card.title), line("What it says", card.text), state].filter(Boolean).join("\n")
}

export function buildAtlasSystemPrompt({ lesson, card }: Pick<AtlasRequest, "lesson" | "card">, library: LibraryEntry[] = [], isMaking = false): string {
  return [
    ATLAS,
    lesson ? formatLesson(lesson, LESSON_CHAR_BUDGET) : "",
    card && !isMaking ? formatCard(card) : "",
    library.length > 0
      ? `FROM THE ATLAS LIBRARY (checked by people, so prefer it to your own memory)\n${library.map(({ title, era, summary }) => `${title}${era ? ` (${era})` : ""}: ${summary}`).join("\n")}`
      : "",
    ...(isMaking ? [MAKING] : [GUIDANCE_RULES, TEACHING]),
  ].filter(Boolean).join("\n\n")
}

/** What the student shows Atlas by summoning it, put into their words. */
export function describeSummons({ card, selection }: AtlasRequest, hasQuestion: boolean): string {
  const work = !card?.isTask || card.isClosed
    ? ""
    : card.answerWithheld
      ? "I have put an answer on this card. You can't see which one."
      : card.answer
        ? `${card.handedIn ? "This is what I handed in" : "This is my work so far"}:\n"""\n${card.answer}\n"""`
        : "I have not put anything on this card that you can see."
  const pointing = selection
    ? [
        `I am pointing at "${selection.text}"${selection.isMine ? " in my own writing" : ""}.`,
        selection.sentence && selection.sentence !== selection.text ? `It stands in: "${selection.sentence}"` : "",
      ].filter(Boolean).join(" ")
    : ""
  const question = hasQuestion
    ? ""
    : selection
      ? selection.isMine ? "What do you notice in it?" : "What does it mean here?"
      : card?.isTask ? "Help me take the next step." : "Help me understand this card."
  // The work matters less when they point at a word, so the pointing comes last.
  return [work, pointing, question].filter(Boolean).join("\n\n")
}

export function buildAtlasMessages(request: AtlasRequest, library: LibraryEntry[] = [], isMaking = false): Array<{ role: string; content: string }> {
  const [first, ...rest] = request.messages
  const asksFirst = first?.role === "user"
  // One message, because some models refuse two in a row from the same side.
  const opening = [describeSummons(request, asksFirst), asksFirst ? first.content : ""].filter(Boolean).join("\n\n")
  return [
    { role: "system", content: buildAtlasSystemPrompt(request, library, isMaking) },
    { role: "user", content: opening },
    ...(asksFirst ? rest : request.messages),
  ]
}

/** Models slip into markdown however they are asked. Atlas is plain text, and may be read aloud. */
export const plainReply = (message: string) =>
  // Only paired bold marks and list bullets: a lone "*" can be the times sign in a formula.
  message.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/^#+\s*/gm, "").replace(/^\s*[-*]\s+/gm, "").trim()
