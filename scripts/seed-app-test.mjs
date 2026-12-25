/**
 * Fills a LOCAL Supabase with a teacher who owns a small school, two students and a full course, for trying the iPhone app
 * signed in. Run it again to start over: node scripts/seed-app-test.mjs
 */
import { readFileSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321"
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("This only runs against a local Supabase.")
const secret = process.env.SUPABASE_SECRET_KEY
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
if (!secret || !publishable) throw new Error("Set SUPABASE_SECRET_KEY and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the keys that `supabase start` printed.")

/** These accounts exist only in the local database. */
const PASSWORD = "local-test-only"
const PEOPLE = {
  teacher: { email: "teacher@neptino.test", user_role: "teacher", first_name: "Tess", last_name: "Whitfield" },
  student: { email: "student@neptino.test", user_role: "student", first_name: "Ada", last_name: "Lind" },
  classmate: { email: "classmate@neptino.test", user_role: "student", first_name: "Noor", last_name: "Said" },
}

const admin = createClient(url, secret, { auth: { persistSession: false } })
const must = ({ data, error }) => {
  if (error) throw error
  return data
}

const { course, lessons } = JSON.parse(readFileSync(new URL("../e2e/fixtures/shakespeare-course.json", import.meta.url), "utf8"))
const { users } = must(await admin.auth.admin.listUsers({ perPage: 1000 }))
const known = users.filter((user) => Object.values(PEOPLE).some(({ email }) => email === user.email))
if (known.length > 0) must(await admin.from("courses").delete().in("teacher_id", known.map(({ id }) => id)))
for (const { id } of known) must(await admin.auth.admin.deleteUser(id))
must(await admin.from("users").delete().in("email", Object.values(PEOPLE).map(({ email }) => email)))

const signedIn = {}
for (const [key, { email, ...user_metadata }] of Object.entries(PEOPLE)) {
  const { user } = must(await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata }))
  const client = createClient(url, publishable, { auth: { persistSession: false } })
  must(await client.auth.signInWithPassword({ email, password: PASSWORD }))
  signedIn[key] = { id: user.id, client }
}

const teacherId = signedIn.teacher.id
must(await admin.from("institutions").delete().eq("slug", "neptino-test-school"))
const { id: institution_id } = must(await admin.from("institutions").insert({
  name: "Test School", slug: "neptino-test-school", institution_type: "other", created_by: teacherId,
}).select("id").single())
must(await admin.from("institution_memberships").insert(["teacher", "student", "classmate"].map((key) => ({
  institution_id, user_id: signedIn[key].id, role: key === "teacher" ? "owner" : "student", joined_at: new Date().toISOString(),
}))))
const { id: courseId } = must(await admin.from("courses").insert({
  ...course,
  teacher_id: teacherId,
  institution_id,
  generation_settings: { ...course.generation_settings, teacher_id: teacherId },
  visibility_settings: { visible: true, enrollment: true, approval: false },
}).select("id").single())
must(await admin.from("lessons").insert(lessons.map((lesson) => ({ ...lesson, course_id: courseId }))))
for (const key of ["student", "classmate"]) must(await signedIn[key].client.rpc("join_course", { p_course_id: courseId, p_source: "seed" }))

/** The first card that takes a written answer. */
const findWritten = (value) => {
  if (!value || typeof value !== "object") return undefined
  if (value.cardType === "interactive" && value.content?.interactionType === "short-answer") return value.id
  return Object.values(value).map(findWritten).find(Boolean)
}
const card = findWritten(lessons.map(({ payload }) => payload.topics))
const handIn = async (key, text) => must(await signedIn[key].client.rpc("save_student_work", {
  p_course_id: courseId, p_card_id: card, p_response: { text }, p_revision: 0, p_hand_in: true,
}))
const answered = await handIn("student", "It treats a character's feelings as a confession. He also wrote murderers, and nobody says he killed anyone.")
await handIn("classmate", "There is no record of it. He could have heard the story, read it, or made it up.")
must(await signedIn.teacher.client.rpc("review_student_work", {
  p_work_id: answered.id, p_reopen: false,
  p_feedback: "Exactly, and the murderers are a great example. Now turn it round: what can the plays tell us about him without falling into this trap?",
}))

console.log(`Course ${courseId}, ${lessons.length} lessons. Sign in as ${Object.values(PEOPLE).map(({ email }) => email).join(", ")}; the password is in this script.`)
