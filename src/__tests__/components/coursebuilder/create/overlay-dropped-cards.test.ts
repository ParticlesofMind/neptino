import { describe, expect, it } from "vitest"

import type { LessonRow } from "@/components/coursebuilder/course-queries"
import {
  mapRowToSession,
  reconcileSavedLesson,
  type CourseMeta,
  type RawSessionRow,
} from "@/components/coursebuilder/create/hooks/course-session-mapper"
import type { CourseId } from "@/components/coursebuilder/create/types"

const META: CourseMeta = {
  courseTitle: "Test Course",
  institution: "Test School",
  teacherName: "Teacher A",
  pedagogy: "balanced",
  moduleNames: [],
  totalSessions: 1,
  topicsPerLesson: 1,
  objectivesPerTopic: 1,
  tasksPerObjective: 1,
}

const ROW: RawSessionRow = {
  id: "session-1",
  session_number: 1,
  title: "Rivers",
  topics: 1,
  objectives: 1,
  tasks: 1,
  topic_names: ["Rivers"],
  objective_names: ["Explain the water cycle"],
  task_names: ["Diagram"],
}

function savedCard(taskId: string, title: string) {
  return {
    id: `card-${title}`,
    cardId: `source-${title}`,
    cardType: "text",
    taskId,
    areaKind: "instruction",
    blockKey: "content",
    position: { x: 0, y: 0 },
    dimensions: { width: 220, height: 80 },
    content: { title, text: "Evaporation rises." },
    order: 0,
  }
}

describe("reconcileSavedLesson card overlay", () => {
  it("keeps a card when its saved topic index no longer matches the curriculum", () => {
    const derived = mapRowToSession(ROW, 0, "course-1" as CourseId, META)
    const taskId = derived.topics[0]!.objectives[0]!.tasks[0]!.id
    const saved: LessonRow = {
      lesson_number: 1,
      title: "Rivers",
      payload: {
        topics: [
          {
            id: "stale-topic",
            label: "Retired topic",
            objectives: [{
              id: "stale-objective",
              label: "Retired objective",
              tasks: [{ id: "stale-task", label: "Retired task", droppedCards: [] }],
            }],
          },
          {
            id: "session-1-t0",
            label: "Rivers",
            objectives: [{
              id: "session-1-t0-o0",
              label: "Explain the water cycle",
              tasks: [{
                id: taskId,
                label: "Diagram",
                droppedCards: [savedCard(taskId, "Saved Water Cycle")],
              }],
            }],
          },
        ],
      },
    }

    const reconciled = reconcileSavedLesson(derived, saved)
    const cards = reconciled.topics[0]!.objectives[0]!.tasks[0]!.droppedCards

    expect(cards).toHaveLength(1)
    expect(cards[0]?.content.title).toBe("Saved Water Cycle")
    expect(cards[0]?.taskId).toBe(taskId)
  })

  it("keeps cards whose saved task no longer exists in the curriculum", () => {
    const derived = mapRowToSession(ROW, 0, "course-1" as CourseId, META)
    const saved: LessonRow = {
      lesson_number: 1,
      title: "Rivers",
      payload: {
        topics: [{
          id: "removed-topic",
          label: "Removed",
          objectives: [{
            id: "removed-objective",
            label: "Removed objective",
            tasks: [{
              id: "removed-task",
              label: "Removed task",
              droppedCards: [savedCard("removed-task", "Orphan Card")],
            }],
          }],
        }],
      },
    }

    const reconciled = reconcileSavedLesson(derived, saved)
    const cards = reconciled.topics[0]!.objectives[0]!.tasks[0]!.droppedCards

    expect(cards.map((card) => card.content.title)).toEqual(["Orphan Card"])
    expect(cards[0]?.taskId).toBe(derived.topics[0]!.objectives[0]!.tasks[0]!.id)
  })
})
