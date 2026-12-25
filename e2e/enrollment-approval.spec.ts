import { expect, test, type Page } from "@playwright/test"
import { createPerson, createWaterCourse, remove, signInOnPage } from "./helpers/student-course"

/** A teacher who approves each student: asking, waiting, getting in, and being removed. */

test.use({ actionTimeout: 10_000 })

const SIZES = [
  { name: "phone", viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true },
  { name: "desktop", viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false },
]
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

for (const { name, ...size } of SIZES) {
  test(`approving and removing a student on a ${name}`, async ({ browser }, info) => {
    const [teacher, ana, bo] = await Promise.all([createPerson("teacher", "Tess"), createPerson("student", "Ana"), createPerson("student", "Bo")])
    const courseId = await createWaterCourse(teacher.id)
    const teacherPage = await (await browser.newContext(size)).newPage()
    const page = await (await browser.newContext(size)).newPage()
    const launch = `/teacher/coursebuilder?id=${courseId}&view=launch`
    const shoot = (target: Page, step: string) => target.screenshot({ path: info.outputPath(`${name}-${step}.png`) })
    try {
      await signInOnPage(teacherPage, teacher, "/teacher")
      await teacherPage.goto(launch)
      await teacherPage.getByRole("checkbox", { name: "Approve each student first" }).check()
      await expect(teacherPage.getByText("They get in when you approve them.")).toBeVisible()
      await expect.poll(async () => (await teacher.client.from("courses").select("visibility_settings").eq("id", courseId).single()).data?.visibility_settings)
        .toMatchObject({ approval: true, visible: true, enrollment: true })

      await signInOnPage(page, ana, `/join/${courseId}`)
      await expect(page.getByText("Your teacher has your request.")).toBeVisible()
      await noSidewaysScroll(page)
      await shoot(page, "waiting")
      await page.getByRole("link", { name: "Go to my courses" }).click()
      await expect(page.getByText("Waiting for your teacher to let you in")).toBeVisible()
      await bo.client.rpc("join_course", { p_course_id: courseId })

      await teacherPage.reload()
      await expect(teacherPage.getByText("Waiting to join (2)")).toBeVisible()
      await teacherPage.getByRole("button", { name: "Approve Ana Test" }).scrollIntoViewIfNeeded()
      await noSidewaysScroll(teacherPage)
      await shoot(teacherPage, "requests")
      await teacherPage.getByRole("button", { name: "Decline Bo Test" }).click()
      await expect(teacherPage.getByText("Without access (1)")).toBeVisible()
      await teacherPage.getByRole("button", { name: "Approve Ana Test" }).click()
      await expect(teacherPage.getByText("Students (1)")).toBeVisible()

      await page.reload()
      await page.getByRole("link", { name: /The water cycle/ }).click()
      await expect(page.getByRole("link", { name: /^Start/ })).toBeVisible()

      await teacherPage.getByRole("button", { name: /^Ana Test/ }).click()
      await teacherPage.getByRole("button", { name: "Remove from course" }).click()
      await teacherPage.getByRole("dialog").getByRole("button", { name: "Remove" }).click()
      await expect(teacherPage.getByText("Without access (2)")).toBeVisible()
      await page.goto(`/join/${courseId}`)
      await expect(page.getByText("Your teacher hasn't given you access")).toBeVisible()
    } finally {
      await teacherPage.context().close()
      await page.context().close()
      await remove([courseId], [teacher, ana, bo])
    }
  })
}
