import type { Page } from "@playwright/test"
import { createAdminClient, fetchCourse } from "./supabase-admin"

/**
 * Triggers a course-creation action and returns the id of the newly created
 * course by polling Supabase via the service-role admin client.
 *
 * The app navigates to the Classification section immediately after a course
 * is created, so we cannot rely on the Essentials "Save Changes" button being
 * visible. Polling the DB is the most reliable signal.
 */
export async function captureInsertedCourseId(
  page: Page,
  triggerAction: () => Promise<void>,
): Promise<string> {
  const beforeInsert = new Date()
  await triggerAction()

  const admin = createAdminClient()
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    const { data } = await admin
      .from("courses")
      .select("id")
      .gte("created_at", beforeInsert.toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
    const id = (data as Array<{ id: string }> | null)?.[0]?.id
    if (id) return id
    await page.waitForTimeout(500)
  }
  throw new Error("captureInsertedCourseId: no course row found in Supabase within 20 s.")
}

/**
 * Navigates the sidebar to the given section label by clicking its nav item.
 */
export async function goToSection(page: Page, sectionLabel: string) {
  await page
    .getByRole("navigation", { name: "Course setup" })
    .getByRole("button", { name: sectionLabel })
    .click()
  // Allow time for the section to fully render.
  await page.waitForTimeout(300)
}

/**
 * Waits for the course debounce save (800 ms debounce + buffer for DB write + React re-render).
 */
export async function waitForDebounce(page: Page) {
  await page.waitForTimeout(3_000)
}

/**
 * Reuse a course id when it still exists, otherwise insert a teacher-owned
 * course so later specs do not depend on a skipped predecessor.
 */
export async function ensureTeacherCourse(existingId?: string | null): Promise<string> {
  if (existingId) {
    try {
      const row = await fetchCourse(existingId)
      if (row) return existingId
    } catch {
      // The shared id is stale. Create a new course below.
    }
  }

  const admin = createAdminClient()
  const email = process.env.E2E_TEST_EMAIL
  if (!email) throw new Error("E2E_TEST_EMAIL is not set. Add it to .env.test.local.")

  const { data: teacher, error: teacherError } = await admin
    .from("users")
    .select("id, institution")
    .eq("email", email)
    .maybeSingle()

  if (teacherError || !teacher?.id) {
    throw new Error(teacherError?.message ?? `No public.users row for ${email}.`)
  }

  const { data: course, error } = await admin
    .from("courses")
    .insert({
      course_name: `E2E Course ${Date.now()}`,
      course_description: "Playwright course for coursebuilder plumbing.",
      course_language: "English",
      course_type: "Online",
      teacher_id: teacher.id,
      institution: teacher.institution ?? "Independent",
      generation_settings: { teacher_name: "E2E Teacher", teacher_id: teacher.id },
      students_overview: {
        method: "manual",
        total: 1,
        synced: 1,
        students: [{
          first: "Alice",
          last: "Testington",
          email: "alice.testington@example.com",
          id: "S-e2e",
          learningStyle: "visual",
        }],
      },
      visibility_settings: {
        visible: false,
        enrollment: false,
        approval: false,
        notifications: false,
        public_discovery: false,
      },
    })
    .select("id")
    .single()

  if (error || !course?.id) {
    throw new Error(error?.message ?? "Could not create an E2E course.")
  }

  return course.id as string
}
