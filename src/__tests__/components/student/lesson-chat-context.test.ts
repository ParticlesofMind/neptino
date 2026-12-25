import { describe, expect, it } from "vitest"
import type { CourseSession } from "@/components/coursebuilder/create/types"
import { withStudentAnswers } from "@/components/student/lesson-chat-context"
import { buildLessonContext } from "@/lib/lesson-chat/lesson-context"
import { newCardWork } from "@/lib/student-work/work-store"

const card = (id: string, cardType: string, content: object) => ({ id, cardType, content, order: 0, areaKind: "instruction", taskId: "t" })
const sessions = [{
  id: "s", title: "One", order: 1,
  topics: [{ id: "to", label: "A", order: 0, objectives: [{ id: "o", label: "B", order: 0, tasks: [{ id: "t", label: "C", order: 0, droppedCards: [
    card("talk", "chat", {}),
    card("quiz", "interactive", { interactionType: "multiple-choice", prompt: "Who?", options: [{ text: "Hamlet" }, { text: "Bernardo" }] }),
    card("note", "interactive", { interactionType: "short-answer", prompt: "Why?" }),
  ] }] }] }],
}] as unknown as CourseSession[]

const answersFor = (status: "draft" | "handed_in") => {
  const context = withStudentAnswers(buildLessonContext(sessions, "talk"), sessions, "talk", {
    quiz: { ...newCardWork, status, response: { choice: "Hamlet" } },
    note: { ...newCardWork, status, response: { text: "Because he is late" } },
  })
  return context!.materials.filter((material) => material.type === "student-answer").map((material) => material.text)
}

describe("what the AI sees of the student's answers", () => {
  it("sees writing, but not an unfinished quiz choice", () => {
    expect(answersFor("draft")).toEqual(["Answered, not handed in. You can't see the answer.", "Because he is late"])
  })
  it("sees the choice once it is handed in", () => {
    expect(answersFor("handed_in")).toEqual(["Hamlet", "Because he is late"])
  })
})
