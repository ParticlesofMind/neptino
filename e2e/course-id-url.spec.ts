import { expect, test } from "@playwright/test"

import { signInAsTeacher } from "./helpers/auth"
import { deleteCourse } from "./helpers/supabase-admin"

test("course id is written to the url and survives reload", async ({ page }) => {
  await signInAsTeacher(page)
  await page.goto("/teacher/coursebuilder")

  const courseName = `E2E URL Course ${Date.now()}`
  await page.getByPlaceholder("Enter course title").fill(courseName)
  await page.getByPlaceholder("Describe what students will learn").fill("URL persistence check.")

  const fieldSelect = (label: string) =>
    page.getByLabel(label)

  await fieldSelect("Course Language").selectOption("English")
  await page.getByRole("radio", { name: "Online" }).check()

  await page.getByRole("button", { name: "Create Course" }).click()
  await expect(page).toHaveURL(/[?&]id=[0-9a-f-]{36}/i, { timeout: 15_000 })

  const courseId = new URL(page.url()).searchParams.get("id")
  expect(courseId).toBeTruthy()
  expect(page.url()).toContain("view=")
  expect(page.url()).not.toContain("courseId=")

  await page.reload()
  await expect(page).toHaveURL(new RegExp(`[?&]id=${courseId}`))
  await expect(page.getByPlaceholder("Enter course title")).toHaveValue(courseName, { timeout: 10_000 })

  await deleteCourse(courseId!)
})
