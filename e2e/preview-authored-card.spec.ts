import { expect, test, type Page } from "@playwright/test"

import { signInAsTeacher } from "./helpers/auth"
import { createAdminClient, deleteCourse } from "./helpers/supabase-admin"
import { ensureTeacherCourse } from "./helpers/course-test-utils"

const CARD_TITLE = "E2E Preview Water Cycle"

async function expectCardInsideCanvas(page: Page) {
  const card = page.getByText(CARD_TITLE, { exact: true }).first()
  await expect(card).toBeVisible({ timeout: 15_000 })

  const canvas = page.locator("[data-canvas-page-surface]").first()
  await expect(canvas).toBeVisible()

  const cardBox = await card.boundingBox()
  const canvasBox = await canvas.boundingBox()
  expect(cardBox).not.toBeNull()
  expect(canvasBox).not.toBeNull()
  expect(cardBox!.y).toBeGreaterThanOrEqual(canvasBox!.y - 2)
  expect(cardBox!.y + cardBox!.height).toBeLessThanOrEqual(canvasBox!.y + canvasBox!.height + 2)
}

test("a card visible in create stays visible in preview", async ({ page }) => {
  const courseId = await ensureTeacherCourse(null)
  const sessionId = "e2e-preview-session"
  const taskId = `${sessionId}-t0-o0-k0`
  const admin = createAdminClient()

  const { error: courseError } = await admin
    .from("courses")
    .update({
      curriculum_data: {
        module_org: "linear",
        module_count: 1,
        module_names: ["Module 1"],
        topics: 1,
        objectives: 1,
        tasks: 1,
        session_rows: [{
          id: sessionId,
          session_number: 1,
          title: "Preview Card Lesson",
          duration_minutes: 45,
          topics: 1,
          objectives: 1,
          tasks: 1,
          template_type: "lesson",
          topic_names: ["Rivers"],
          objective_names: ["Explain the water cycle"],
          task_names: ["Diagram"],
        }],
      },
      schedule_settings: {
        generated_entries: [{
          id: "e2e-preview-entry",
          session: 1,
          day: "Mon",
          date: "01.01.2026",
          start_time: "09:00",
          end_time: "09:45",
        }],
      },
    })
    .eq("id", courseId)

  expect(courseError).toBeNull()

  const { error: lessonError } = await admin.from("lessons").insert({
    course_id: courseId,
    lesson_number: 1,
    title: "Preview Card Lesson",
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
          id: `${sessionId}-t0`,
          label: "Rivers",
          objectives: [{
            id: `${sessionId}-t0-o0`,
            label: "Explain the water cycle",
            tasks: [{
              id: taskId,
              label: "Diagram",
              droppedCards: [{
                id: "e2e-preview-card",
                cardId: "e2e-preview-card-source",
                cardType: "text",
                taskId,
                areaKind: "instruction",
                blockKey: "content",
                position: { x: 0, y: 0 },
                dimensions: { width: 240, height: 72 },
                content: { title: CARD_TITLE, text: "Evaporation rises and condenses." },
                order: 0,
              }],
            }],
          }],
        },
      ],
    },
  })

  expect(lessonError).toBeNull()

  try {
    await signInAsTeacher(page)
    await page.goto(`/teacher/coursebuilder?id=${courseId}&view=create`)
    await expectCardInsideCanvas(page)

    await page.goto(`/teacher/coursebuilder?id=${courseId}&view=preview`)
    await expect(page.frameLocator("iframe").getByText("Preview Card Lesson").first()).toBeVisible({ timeout: 15_000 })
    await page.getByRole("radio", { name: "Pages" }).click()
    await expectCardInsideCanvas(page)
  } finally {
    await deleteCourse(courseId)
  }
})
