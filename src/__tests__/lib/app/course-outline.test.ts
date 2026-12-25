import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { reviewClass } from "@/lib/app/class-review"
import { furtherReading, outlineCourse } from "@/lib/app/course-outline"
import { readClassWork } from "@/components/coursebuilder/sections/launch/class-work"
import { lessonSteps, stepTasks } from "@/components/student/lesson-steps"
import { readStudentCourse } from "@/lib/student-work/course-data"
import type { WorkRow } from "@/lib/student-work/api"

const { course: row, lessons } = JSON.parse(readFileSync("e2e/fixtures/shakespeare-course.json", "utf8"))
const course = readStudentCourse("c", { ...row, lessons, is_preview: false })
const steps = lessonSteps(course.sessions[0]!)
const part = steps.findIndex((step) => stepTasks(step).length > 0)
const card = stepTasks(steps[part]!)[0]!
const work = (change: Partial<WorkRow>): WorkRow => ({
  id: "w", student_id: "s", card_id: card.id, response: { text: "Because." }, status: "handed_in", revision: 1,
  handed_in_at: "2026-12-25T08:00:00Z", feedback: null, feedback_at: null, updated_at: "2026-12-25T08:00:00Z", ...change,
})

describe("outlineCourse", () => {
  it("lists every lesson with its parts and says where to go on", () => {
    const outline = outlineCourse(course, [])
    expect(outline.lessons).toHaveLength(15)
    expect(outline.lessons[0]!.parts).toHaveLength(steps.length)
    expect(outline.next).toBe(1)
    expect(outline.comments).toEqual([])
    expect(outline.pictures.every((url) => url.startsWith("https://"))).toBe(true)
  })

  it("gives the search the words on the cards", () => {
    const found = outlineCourse(course, []).lessons.filter((lesson) => lesson.parts.some(({ words }) => /forest/i.test(words)))
    expect(found.map(({ order }) => order)).toContain(7)
  })

  it("counts handed-in work and brings a comment to its part of the lesson", () => {
    const outline = outlineCourse(course, [work({ feedback: "Good.", feedback_at: "2026-12-25T09:00:00Z" })])
    expect(outline.lessons[0]).toMatchObject({ handedIn: 1, started: true, isDone: false })
    expect(outline.comments).toMatchObject([{ lesson: 1, part, comment: "Good.", givenBack: false }])
  })

  it("gives Atlas the task with a comment, by the rules of the lesson", () => {
    const [handedIn] = outlineCourse(course, [work({ feedback: "Good." })]).comments
    expect(handedIn!.card).toMatchObject({ isTask: true, handedIn: true, title: handedIn!.task })
    expect(handedIn!.card.text.length).toBeGreaterThan(0)
    const kept = structuredClone(course)
    stepTasks(lessonSteps(kept.sessions[0]!)[part]!)[0]!.content.aiGuide = false
    const [givenBack] = outlineCourse(kept, [work({ feedback: "Again.", status: "draft" })]).comments
    expect(givenBack!.card).toMatchObject({ isClosed: true, handedIn: false, answer: "" })
  })

  it("leaves out comments on cards the teacher has removed", () => {
    expect(outlineCourse(course, [work({ card_id: "gone", feedback: "Good." })]).comments).toEqual([])
  })
})

describe("reviewClass", () => {
  const enrollment = (id: string, status: string) => ({ id, student_id: id, enrolled_at: "", status, metadata: { first_name: "Ada", last_name: id } })
  const review = (rows: WorkRow[]) => reviewClass(readClassWork("c", row, lessons, [enrollment("s", "active"), enrollment("p", "pending")], rows), 47)

  it("puts work that waits for an answer first, and leaves out drafts", () => {
    const answered = work({ id: "old", handed_in_at: "2026-12-25T07:00:00Z", feedback: "Yes.", feedback_at: "2026-12-25T07:30:00Z" })
    const result = review([answered, work({ id: "new", card_id: card.id }), work({ id: "draft", status: "draft" })])
    expect(result.work.map(({ id, needsReview }) => [id, needsReview])).toEqual([["new", true], ["old", false]])
    expect(result.students).toMatchObject([{ name: "Ada s", waiting: 1 }])
    expect(result.pending).toMatchObject([{ id: "p" }])
  })
})

describe("furtherReading", () => {
  const library = [
    { id: "twelfth", title: "Twelfth Night", knowledge_type: "Work", era_label: "1601", summary: "A comedy." },
    { id: "romeo", title: "Romeo and Juliet", knowledge_type: "Work", era_label: null, summary: null },
    { id: "kepler", title: "Johannes Kepler", knowledge_type: "Person", era_label: "1571-1630", summary: "An astronomer." },
    { id: "a", title: "A", knowledge_type: "Concept", era_label: null, summary: "Too short to be a name." },
  ]

  it("names the entries the lessons name, with the lessons that name them, and nothing else", () => {
    const reading = furtherReading(course, library)
    expect(reading.map(({ id }) => id)).toEqual(["romeo", "twelfth"])
    expect(reading[0]).toMatchObject({ title: "Romeo and Juliet", kind: "Work", era: "", summary: "" })
    expect(reading[0]!.lessons[0]).toBe(1)
    expect(reading[1]!.lessons.length).toBeGreaterThan(0)
  })
})
