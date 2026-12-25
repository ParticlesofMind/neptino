import { expect, test } from "@playwright/test"

import { signInAsTeacher } from "./helpers/auth"
import { deleteCourse, fetchCourse } from "./helpers/supabase-admin"
import { ensureTeacherCourse, goToSection, waitForDebounce } from "./helpers/course-test-utils"

test("uploading a csv roster persists students_overview", async ({ page }) => {
  const courseId = await ensureTeacherCourse(null)

  try {
    await signInAsTeacher(page)
    await page.goto(`/teacher/coursebuilder?id=${courseId}&view=setup`)
    await goToSection(page, "Students")
    await expect(page.getByText("alice.testington@example.com")).toBeVisible({ timeout: 10_000 })

    await page.getByRole("button", { name: "Import", exact: true }).click()
    await page.getByTestId("roster-file-input").setInputFiles({
      name: "roster.csv",
      mimeType: "text/csv",
      buffer: Buffer.from([
        "first,last,email,learningStyle,learningDifferences,accommodations",
        "Ada,Lovelace,ada.roster@example.com,visual,identified,extended time",
      ].join("\n")),
    })

    await expect(page.getByText("ada.roster@example.com")).toBeVisible()
    await waitForDebounce(page)

    const row = await fetchCourse(courseId)
    const overview = row?.students_overview as {
      method?: string
      students?: Array<Record<string, unknown>>
    } | null

    expect(overview?.method).toBe("upload")
    expect(overview?.students?.[0]).toMatchObject({
      first: "Ada",
      last: "Lovelace",
      email: "ada.roster@example.com",
      learningStyle: "visual",
      learningDifferences: "identified",
      accommodations: "extended time",
    })

    await page.reload()
    await goToSection(page, "Students")
    await expect(page.getByText("ada.roster@example.com")).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText("Check the email address")).toHaveCount(0)
  } finally {
    await deleteCourse(courseId)
  }
})
