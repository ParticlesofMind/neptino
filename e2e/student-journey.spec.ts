import { expect, test, type Page } from "@playwright/test"
import { CARDS, createPerson, createWaterCourse, remove, signInOnPage, type TestPerson } from "./helpers/student-course"
import { createAdminClient } from "./helpers/supabase-admin"

/** A teacher opens a course, a student joins and works, the teacher answers. */

test.use({ actionTimeout: 10_000 })

const SIZES = [
  { name: "phone", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: "desktop", viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false },
]

const task = (page: Page, title: string) => page.getByRole("region", { name: title, exact: true })
const saved = async (studentId: string, cardId: string) =>
  (await createAdminClient().from("student_work").select("response, status, feedback").eq("student_id", studentId).eq("card_id", cardId).maybeSingle()).data
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

async function handIn(page: Page, title: string) {
  await task(page, title).getByRole("button", { name: "Hand in" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Hand in" }).click()
  await expect(task(page, title).getByText("Handed in")).toBeVisible()
}
/** Tasks that mark themselves need no confirmation. */
const check = (page: Page, title: string) => task(page, title).getByRole("button", { name: "Check my answer" }).click()
/** A computer shows every part on its pages. A phone shows one at a time. */
const nextStep = async (page: Page, isPhone: boolean) => { if (isPhone) await page.getByRole("button", { name: /^Next: / }).click() }

for (const { name, ...size } of SIZES) {
  test(`a course from invitation to feedback on a ${name}`, async ({ browser }, info) => {
    test.setTimeout(150_000)
    const people: TestPerson[] = await Promise.all([createPerson("teacher", "Tess"), createPerson("student", "Ana")])
    const [teacher, student] = people
    const courseId = await createWaterCourse(teacher.id, false)
    const shoot = (page: Page, step: string) => page.screenshot({ path: info.outputPath(`${name}-${step}.png`) })
    const teacherPage = await (await browser.newContext(size)).newPage()
    const page = await (await browser.newContext({ ...size, permissions: ["microphone"] })).newPage()
    try {
      await test.step("the teacher opens the course", async () => {
        await signInOnPage(teacherPage, teacher, "/teacher")
        await teacherPage.goto(`/teacher/coursebuilder?id=${courseId}&view=launch`)
        await expect(teacherPage.getByText("Students can't join or open this course.")).toBeVisible()
        await teacherPage.getByRole("radio", { name: "Open", exact: true }).check()
        await expect(teacherPage.getByRole("textbox", { name: "Link to join" })).toHaveValue(new RegExp(`/join/${courseId}`))
        await expect(teacherPage.getByText("Nobody has joined yet.")).toBeVisible()
        await noSidewaysScroll(teacherPage)
        await shoot(teacherPage, "launch")
      })

      await test.step("the student joins with the link", async () => {
        await signInOnPage(page, student, "/student")
        await expect(page.getByText("You haven't joined a course yet.")).toBeVisible()
        await page.getByLabel("Join a course").fill(`https://neptino.example/join/${courseId}?source=launch`)
        await page.getByRole("button", { name: "Join" }).click()
        await page.getByRole("link", { name: "Open the course" }).click()
        await expect(page.getByRole("heading", { name: "The water cycle" })).toBeVisible()
        await expect(page.getByText("10 tasks", { exact: true })).toBeVisible()
        await noSidewaysScroll(page)
        await shoot(page, "course")
      })

      await test.step("they answer, and work is saved as they go", async () => {
        await page.getByRole("link", { name: /^Start/ }).click()
        await expect(page.getByRole("heading", { name: "Read about the water cycle" })).toBeVisible()
        await expect(page.getByRole("heading", { name: "Introduction" })).toBeVisible()
        await task(page, "Quick check").getByText("Heat from the sun").click()
        await expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible()
        await noSidewaysScroll(page)
        await shoot(page, "lesson")
        if (size.isMobile) {
          await page.getByRole("button", { name: "Open the menu" }).click()
          await page.getByRole("dialog").getByRole("button", { name: "Read about the water cycle" }).click()
        } else {
          const menu = page.getByRole("navigation", { name: "Lessons" })
          await expect(menu.getByRole("button", { name: "Read about the water cycle" })).toHaveAttribute("aria-current", "step")
          await page.getByRole("button", { name: "Hide the menu" }).click()
          await expect(menu).toBeHidden()
        }
        await page.reload()
        await expect(task(page, "Quick check").getByRole("radio", { name: "Heat from the sun" })).toBeChecked()
        await check(page, "Quick check")
        await expect(task(page, "Quick check").getByRole("status")).toHaveText("Correct")

        await nextStep(page, size.isMobile)
        const order = task(page, "Order the steps")
        await expect(order.getByRole("button", { name: "Check my answer" })).toBeDisabled()
        for (const item of ["Condensation", "Evaporation"]) await order.getByRole("button", { name: item, exact: true }).click()
        for (const item of ["Condensation", "Evaporation"]) await order.getByRole("button", { name: `Take back ${item}` }).click()
        for (const item of ["Evaporation", "Condensation", "Rain", "Rivers"]) await order.getByRole("button", { name: item, exact: true }).click()
        await check(page, "Order the steps")
        await expect(order.getByRole("status")).toHaveText("4 of 4 correct")
        for (let term = 0; term < 2; term += 1) await task(page, "Match the words").getByRole("button", { name: "Gas", exact: true }).click()
        // On a slow connection there is no score until the answers have arrived.
        let deliver = () => {}
        const held = new Promise<void>((resolve) => { deliver = resolve })
        await page.route("**/rpc/get_student_course*", async (route) => { await held; await route.continue() })
        await check(page, "Match the words")
        await expect(task(page, "Match the words").getByRole("status")).toHaveText("Handed in")
        await expect(task(page, "Match the words").getByText("Answer:")).toHaveCount(0)
        deliver()
        await expect(task(page, "Match the words").getByText("1 of 2 correct")).toBeVisible()
        await page.unroute("**/rpc/get_student_course*")
        await task(page, "Fill in").getByRole("textbox").fill("Condensation ")
        await check(page, "Fill in")
        await expect(task(page, "Fill in").getByRole("status")).toHaveText("Correct")
        await noSidewaysScroll(page)
        await shoot(page, "arrange")

        await nextStep(page, size.isMobile)
        await task(page, "In your words").getByRole("textbox").fill("Because clouds get heavy.")
        await handIn(page, "In your words")
        await task(page, "Write a paragraph").getByRole("textbox").fill("The drop left the sea.")
        const chat = task(page, "Talk it through")
        await chat.getByRole("textbox").fill("How do clouds form?")
        await chat.getByRole("button", { name: "Send" }).click()
        await expect(chat.getByRole("status").or(chat.getByText("puddle"))).toBeVisible()
        await noSidewaysScroll(page)
        await chat.scrollIntoViewIfNeeded()
        await shoot(page, "chat")

        await nextStep(page, size.isMobile)
        await expect.poll(async () => (await saved(student.id, CARDS.writing))?.response?.html).toContain("The drop left the sea.")
        const canvas = task(page, "Draw the cycle").locator("canvas").last()
        await expect(canvas).toBeVisible({ timeout: 30_000 })
        await task(page, "Look back").getByRole("textbox").fill("The word condensation.")
        await handIn(page, "Look back")
        await canvas.scrollIntoViewIfNeeded()
        await task(page, "Draw the cycle").locator("label", { has: page.getByTestId("toolbar-rectangle") }).click()
        const box = (await canvas.boundingBox())!
        await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.7, { steps: 5 })
        await page.mouse.up()
        await expect.poll(async () => (await saved(student.id, CARDS.board))?.response?.scene?.elements?.length).toBe(1)
        await noSidewaysScroll(page)
        await shoot(page, "create")

        // What went wrong comes back once at the end, as practice that changes nothing saved.
        const again = page.getByRole("region", { name: "Try again" })
        await again.getByRole("button", { name: "Gas", exact: true }).click()
        await again.getByRole("button", { name: "Solid", exact: true }).click()
        await again.getByRole("button", { name: "Check", exact: true }).click()
        await expect(again.getByText("Yes, that's it")).toBeVisible()
        expect((await saved(student.id, CARDS.match))?.response?.matches).toEqual({ Vapour: "Gas", Ice: "Gas" })
      })

      await test.step("the teacher reads the work and gives it back", async () => {
        await teacherPage.reload()
        await teacherPage.getByRole("button", { name: /Ana Test/ }).click()
        await expect(teacherPage.getByText("Started, not handed in").first()).toBeVisible()
        await teacherPage.getByRole("button", { name: /In your words/ }).click()
        await expect(teacherPage.getByText("Because clouds get heavy.")).toBeVisible()
        await teacherPage.getByLabel("Your comment").fill("Good start. What makes them heavy?")
        await noSidewaysScroll(teacherPage)
        await shoot(teacherPage, "review")
        await teacherPage.getByRole("button", { name: "Give back to change" }).click()
        await expect(teacherPage.getByText("Given back to the student")).toBeVisible()
      })

      await test.step("the student sees the comment and can change the answer", async () => {
        await page.goto(`/student/courses/${courseId}/lessons/1?step=3`)
        await expect(page.getByText("Good start. What makes them heavy?")).toBeVisible()
        await task(page, "In your words").getByRole("textbox").fill("Drops join until the air can't hold them.")
        await handIn(page, "In your words")
        expect(await saved(student.id, CARDS.short)).toMatchObject({ status: "handed_in" })
        await shoot(page, "feedback")
      })
    } finally {
      await teacherPage.context().close()
      await page.context().close()
      await remove([courseId], people)
    }
  })
}
