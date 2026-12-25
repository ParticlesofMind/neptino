import { randomUUID } from "node:crypto"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import type { Page } from "@playwright/test"
import { createAdminClient } from "./supabase-admin"

/** Accounts and one course for the student tests. Everything is removed again by `remove`. */

const PASSWORD = `Pw-${randomUUID()}`

export interface TestPerson {
  id: string
  email: string
  password: string
  client: SupabaseClient
}

export async function createPerson(role: "teacher" | "student", firstName: string): Promise<TestPerson> {
  const email = `e2e-${randomUUID()}@example.com`
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { user_role: role, first_name: firstName, last_name: "Test" },
  })
  if (error) throw error
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { auth: { persistSession: false } },
  )
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD })
  if (signIn.error) throw signIn.error
  return { id: data.user.id, email, password: PASSWORD, client }
}

const card = (id: string, cardType: string, taskId: string, content: Record<string, unknown>, order = 0) => ({
  id, cardId: id, cardType, taskId, areaKind: "instruction", blockKey: "content",
  position: { x: 0, y: 0 }, dimensions: { width: 400, height: 300 }, order, content,
})

export const CARDS = {
  text: "card-text", choice: "card-choice", order: "card-order", match: "card-match", blanks: "card-blanks",
  short: "card-short", form: "card-form", writing: "card-writing", code: "card-code", voice: "card-voice",
  board: "card-board", chat: "card-chat",
} as const

const TASKS: Array<{ label: string; cards: (taskId: string) => unknown[] }> = [
  { label: "Read about the water cycle", cards: (t) => [
    card(CARDS.text, "text", t, { title: "Introduction", text: "<p>Water moves between the sea, the sky and the land. This is the water cycle.</p>" }),
    card(CARDS.choice, "interactive", t, {
      title: "Quick check", prompt: "What turns water into vapour?", interactionType: "multiple-choice", hint: "Think about a puddle on a sunny day.",
      options: [{ text: "Heat from the sun", correct: true, feedback: "SECRET-FEEDBACK" }, { text: "Gravity", correct: false }],
    }, 1),
  ] },
  { label: "Put it in order", cards: (t) => [
    card(CARDS.order, "sorter", t, { title: "Order the steps", mode: "order", instructions: "Start with the sea.", items: ["Evaporation", "Condensation", "Rain", "Rivers"] }),
    card(CARDS.match, "games", t, { title: "Match the words", gameType: "word-match", pairs: [{ term: "Vapour", match: "Gas" }, { term: "Ice", match: "Solid" }] }, 1),
    card(CARDS.blanks, "games", t, { title: "Fill in", gameType: "fill-blank", fillText: "Clouds form by [condensation] in cold air." }, 2),
  ] },
  { label: "Explain it yourself", cards: (t) => [
    card(CARDS.short, "interactive", t, { title: "In your words", prompt: "Why does it rain?", interactionType: "short-answer", sampleAnswer: "SECRET-SAMPLE" }),
    card(CARDS.writing, "text-editor", t, { title: "Write a paragraph", prompt: "Describe the journey of a drop." }, 1),
    card(CARDS.chat, "chat", t, { title: "Talk it through", aiPersona: "Guide", openingMessage: "What do you want to explore?" }, 2),
  ] },
  { label: "Show it", cards: (t) => [
    card(CARDS.board, "whiteboard", t, { title: "Draw the cycle" }),
    card(CARDS.voice, "voice-recorder", t, { title: "Say it aloud", maxDurationSeconds: 30 }, 1),
    card(CARDS.form, "form", t, { title: "Look back", fields: [{ id: "f1", label: "What was hard?", type: "textarea", required: true }] }, 2),
    card(CARDS.code, "code-editor", t, { title: "Count the drops", language: "python", code: "drops = 0" }, 3),
  ] },
]

export async function createWaterCourse(teacherId: string, open = true): Promise<string> {
  const admin = createAdminClient()
  const { data, error } = await admin.from("courses").insert({
    course_name: "The water cycle",
    course_description: "How water moves around the planet.",
    teacher_id: teacherId,
    generation_settings: { teacher_id: teacherId, teacher_name: "Tess Test" },
    visibility_settings: { visible: open, enrollment: open, approval: false },
    curriculum_data: {
      module_names: ["Water"], topics: 1, objectives: 1, tasks: TASKS.length,
      session_rows: [
        { id: "s1", session_number: 1, title: "Where water goes", template_type: "lesson", topic_names: ["The cycle"], objective_names: ["Explain how water moves"], task_names: TASKS.map((task) => task.label), notes: "SECRET-NOTES" },
        { id: "s2", session_number: 2, title: "Rivers", template_type: "lesson" },
      ],
    },
  }).select("id").single()
  if (error) throw error
  const courseId = data.id as string
  const tasks = TASKS.map((task, index) => {
    const id = `s1-t0-o0-k${index}`
    return { id, objectiveId: "s1-t0-o0", label: task.label, order: index, droppedCards: task.cards(id) }
  })
  const saved = await admin.from("lessons").insert({
    course_id: courseId, lesson_number: 1, title: "Where water goes",
    payload: { topics: [{ id: "s1-t0", sessionId: "s1", label: "The cycle", order: 0, objectives: [{ id: "s1-t0-o0", topicId: "s1-t0", label: "Explain how water moves", order: 0, tasks }] }] },
  })
  if (saved.error) throw saved.error
  return courseId
}

export async function remove(courseIds: string[], people: TestPerson[]) {
  const admin = createAdminClient()
  if (courseIds.length > 0) {
    const { error } = await admin.from("courses").delete().in("id", courseIds)
    if (error) throw error
  }
  for (const person of people) await admin.auth.admin.deleteUser(person.id)
}

export async function signInOnPage(page: Page, person: TestPerson, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByPlaceholder("Email address").fill(person.email)
  await page.getByPlaceholder("Password").fill(person.password)
  await page.getByRole("button", { name: "Sign In" }).click()
  await page.waitForURL((url) => !url.pathname.startsWith("/login"))
}
