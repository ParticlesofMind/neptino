/** A course as the iPhone app lists it: lessons, their parts, progress and the teacher's comments, without the cards. */

import { coverOf, isDone, nextOf, progressOf } from "@/components/student/course-progress"
import { lessonSteps, stepCards, stepTasks, type LessonStep } from "@/components/student/lesson-steps"
import { materialTitle } from "@/components/student/material/title"
import { stageColour } from "@/components/student/stage-colour"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { buildCardFocus, type CardFocus } from "@/lib/lesson-chat/card-focus"
import { describeCard } from "@/lib/lesson-chat/card-material"
import type { StudentCourse } from "@/lib/student-work/course-data"
import type { WorkRow } from "@/lib/student-work/api"
import { checkResponse, describeResponse } from "@/lib/student-work/response"

type Work = Pick<WorkRow, "card_id" | "response" | "status" | "feedback" | "feedback_at">

export interface CourseOutline {
  id: string
  name: string
  description: string
  teacherName: string
  isPreview: boolean
  /** The order of the lesson to go on with. */
  next: number | null
  lessons: Array<{
    order: number
    title: string
    module: string
    colour: string
    cover: string | null
    tasks: number
    handedIn: number
    isDone: boolean
    started: boolean
    /** `words` is what the search looks through. Answer keys are left out of it. */
    parts: Array<{ title: string; block: string; tasks: number; handedIn: number; words: string }>
  }>
  /** `card` is what Atlas may see when the student asks about the comment, by the same rules as in the lesson. */
  comments: Array<{ id: string; lesson: number; part: number; task: string; answer: string; comment: string; at: string | null; givenBack: boolean; card: CardFocus }>
  /** Pictures to keep when the course is saved for use without a connection. */
  pictures: string[]
  /** Entries of the Atlas library that the lessons name: further reading, kept apart from the lessons. */
  reading?: FurtherReading[]
}

export interface FurtherReading {
  id: string
  title: string
  kind: string
  era: string
  summary: string
  /** The orders of the lessons that name it, first one first. */
  lessons: number[]
}

export interface LibraryItem {
  id: string
  title: string
  knowledge_type: string | null
  era_label: string | null
  summary: string | null
}

const MOST_READING = 60

/**
 * Further reading is what the lessons themselves name. An entry of the library belongs to a course when its
 * title stands, whole, in a lesson's cards. Nothing is picked for the student; the list is a record of names.
 */
export function furtherReading(course: StudentCourse, library: LibraryItem[]): FurtherReading[] {
  const texts = course.sessions.map((session) => ({
    order: session.order,
    text: lessonSteps(session).flatMap((step) => [step.topic, step.objective, ...stepCards(step).flatMap((card) => [materialTitle(card), describeCard(card.cardType, card.content).text])])
      .filter(Boolean).join(" ").toLowerCase(),
  }))
  return library.flatMap((item) => {
    const title = item.title.trim().toLowerCase()
    if (title.length < 3) return []
    const name = new RegExp(`(^|[^\\p{L}\\p{N}])${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u")
    const lessons = texts.filter(({ text }) => name.test(text)).map(({ order }) => order)
    if (lessons.length === 0) return []
    return [{ id: item.id, title: item.title.trim(), kind: item.knowledge_type ?? "", era: item.era_label ?? "", summary: item.summary ?? "", lessons }]
  }).sort((a, b) => a.lessons[0]! - b.lessons[0]! || a.title.localeCompare(b.title)).slice(0, MOST_READING)
}

/** Pictures a teacher added from their device are stored in the lesson itself. Larger ones would slow down the list. */
const LONGEST_INLINE_PICTURE = 400_000

const usable = (url: string) => (/^https?:/.test(url) || (url.startsWith("data:image/") && url.length <= LONGEST_INLINE_PICTURE) ? url : null)

const PICTURE_KEYS = new Set(["url", "image", "src", "poster", "imageUrl"])

/** Addresses of pictures anywhere in a card, however deep. Sound and film are left out for their size. */
function picturesIn(value: unknown, key = ""): string[] {
  if (typeof value === "string") return PICTURE_KEYS.has(key) && /^https?:.*\.(avif|gif|jpe?g|png|svg|webp)(\W|$)/i.test(value) ? [value] : []
  if (Array.isArray(value)) return value.flatMap((entry) => picturesIn(entry, key))
  return value && typeof value === "object" ? Object.entries(value).flatMap(([name, entry]) => picturesIn(entry, name)) : []
}

const MOST_WORDS = 1500

/** What Atlas reads of one card anyway. */
const MOST_CARD_WORDS = 2000

function focusOf(card: DroppedCard, row: Work): CardFocus {
  const handedIn = row.status === "handed_in"
  const focus = buildCardFocus(card, row.response, handedIn, handedIn ? checkResponse(card, row.response) : null)
  return { ...focus, title: materialTitle(card), text: focus.text.slice(0, MOST_CARD_WORDS) }
}

const wordsOf = (step: LessonStep) => [step.topic, step.objective, ...stepCards(step).flatMap((card) => [materialTitle(card), describeCard(card.cardType, card.content).text])]
  .filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, MOST_WORDS)

export function outlineCourse(course: StudentCourse, rows: Work[]): CourseOutline {
  const work = new Map(rows.map((row) => [row.card_id, row]))
  const progress = course.sessions.map((session) => progressOf(session, work))
  const places = new Map<string, { card: DroppedCard; lesson: number; part: number }>()

  const lessons = progress.map((entry) => {
    const { session } = entry
    const steps = lessonSteps(session)
    steps.forEach((step, part) => stepCards(step).forEach((card) => {
      if (!places.has(card.id)) places.set(card.id, { card, lesson: session.order, part })
    }))
    return {
      order: session.order,
      title: session.title,
      module: session.moduleName ?? "",
      colour: stageColour(course.sessions, session),
      cover: usable(coverOf(session)),
      tasks: entry.tasks,
      handedIn: entry.handedIn,
      isDone: isDone(entry),
      started: entry.started,
      parts: steps.map((step) => {
        const tasks = stepTasks(step)
        return { words: wordsOf(step), title: step.title, block: step.block, tasks: tasks.length, handedIn: tasks.filter((card) => work.get(card.id)?.status === "handed_in").length }
      }),
    }
  })

  const comments = rows.flatMap((row) => {
    const place = places.get(row.card_id)
    if (!row.feedback || !place) return []
    return [{
      id: row.card_id, lesson: place.lesson, part: place.part, task: materialTitle(place.card),
      answer: describeResponse(place.card, row.response).slice(0, 600), comment: row.feedback, at: row.feedback_at, givenBack: row.status === "draft",
      card: focusOf(place.card, row),
    }]
  }).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""))

  return {
    id: course.id, name: course.name, description: course.description, teacherName: course.teacherName, isPreview: course.isPreview,
    next: nextOf(progress)?.session.order ?? null,
    lessons,
    comments,
    pictures: [...new Set([...places.values()].flatMap(({ card }) => picturesIn(card.content)))],
  }
}
