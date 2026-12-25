import { expect, test } from "@playwright/test"
import { createClient } from "@supabase/supabase-js"
import { CARDS, createPerson, createWaterCourse, remove, type TestPerson } from "./helpers/student-course"
import { createAdminClient } from "./helpers/supabase-admin"

/** What the database lets each person read and change. No browser needed. */

let teacher: TestPerson, otherTeacher: TestPerson, ana: TestPerson, bo: TestPerson
let courseId: string
let schoolId: string

const save = (person: TestPerson, cardId: string, response: object, revision = 0, handIn = false) =>
  person.client.rpc("save_student_work", { p_course_id: courseId, p_card_id: cardId, p_response: response, p_revision: revision, p_hand_in: handIn })
const join = (person: TestPerson) => person.client.rpc("join_course", { p_course_id: courseId, p_source: "e2e" })
const readCourse = async (person: TestPerson) => (await person.client.rpc("get_student_course", { p_course_id: courseId })).data

test.beforeAll(async () => {
  [teacher, otherTeacher, ana, bo] = await Promise.all([
    createPerson("teacher", "Tess"), createPerson("teacher", "Olly"), createPerson("student", "Ana"), createPerson("student", "Bo"),
  ])
  courseId = await createWaterCourse(teacher.id)
  // The other teacher works at the same school, which is not enough to read student work.
  const admin = createAdminClient()
  const school = await admin.from("institutions").insert({ name: "E2E School", slug: `e2e-${courseId}`, institution_type: "other", created_by: teacher.id }).select("id").single()
  if (school.error) throw school.error
  schoolId = school.data.id
  await admin.from("institution_memberships").insert([teacher, otherTeacher].map(({ id }) => ({ institution_id: schoolId, user_id: id, role: "teacher", status: "active" })))
  await admin.from("courses").update({ institution_id: schoolId }).eq("id", courseId)
})
test.afterAll(async () => {
  await remove([courseId], [])
  await createAdminClient().from("institutions").delete().eq("id", schoolId)
  await remove([], [teacher, otherTeacher, ana, bo])
})

test("only people in the course can open it, and answer keys stay hidden until hand-in", async () => {
  expect(await readCourse(ana)).toBeNull()
  expect((await save(ana, CARDS.short, { text: "x" })).error?.code).toBe("42501")
  expect(await readCourse(otherTeacher)).toBeNull()

  expect((await join(ana)).error).toBeNull()
  const before = JSON.stringify(await readCourse(ana))
  expect(before).toContain("Heat from the sun")
  for (const secret of ["SECRET", '"correct"', "[condensation]"]) expect(before).not.toContain(secret)
  expect((await ana.client.from("lessons").select("payload").eq("course_id", courseId)).data).toEqual([])

  expect((await save(ana, CARDS.choice, { choice: "Gravity" }, 0, true)).error).toBeNull()
  const after = JSON.stringify(await readCourse(ana))
  expect(after).toContain("SECRET-FEEDBACK")
  expect(after).not.toContain("SECRET-SAMPLE")
})

test("work is private to the student and the course's teachers", async () => {
  await join(ana)
  await join(bo)
  const mine = await save(ana, CARDS.short, { text: "Clouds get heavy" })
  expect(mine.error).toBeNull()

  const rows = async (person: TestPerson) => (await person.client.from("student_work").select("id").eq("id", mine.data.id)).data?.length
  expect(await rows(ana)).toBe(1)
  const seenByTeacher = async (cardId: string) =>
    (await teacher.client.rpc("list_class_work", { p_course_id: courseId }).eq("student_id", ana.id).eq("card_id", cardId)).data?.[0]
  expect(await rows(teacher)).toBe(0)
  expect(await seenByTeacher(CARDS.short)).toMatchObject({ status: "draft", response: {} })
  expect((await teacher.client.rpc("review_student_work", { p_work_id: mine.data.id, p_feedback: "Hi" })).error?.code).toBe("42501")
  await save(ana, CARDS.chat, { messages: [{ role: "user", content: "Hello" }] })
  expect((await seenByTeacher(CARDS.chat)).response.messages).toHaveLength(1)
  await save(ana, CARDS.short, { text: "Clouds get heavy" }, mine.data.revision, true)
  expect((await seenByTeacher(CARDS.short)).response.text).toBe("Clouds get heavy")
  for (const person of [ana, bo, otherTeacher]) {
    expect((await person.client.rpc("list_class_work", { p_course_id: courseId })).error?.code).toBe("42501")
  }
  expect(await rows(bo)).toBe(0)
  expect(await rows(otherTeacher)).toBe(0)
  expect((await otherTeacher.client.from("courses").select("id").eq("id", courseId)).data).toHaveLength(1)
  const visitor = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!)
  expect((await visitor.from("student_work").select("id")).data ?? []).toEqual([])
  expect((await visitor.rpc("get_student_course", { p_course_id: courseId })).error).not.toBeNull()

  const review = (person: TestPerson) => person.client.rpc("review_student_work", { p_work_id: mine.data.id, p_feedback: "Hi", p_reopen: false })
  for (const person of [ana, bo, otherTeacher]) expect((await review(person)).error?.code).toBe("42501")
  const tampered = await ana.client.from("student_work").update({ feedback: "Great" }).eq("id", mine.data.id).select()
  expect(tampered.data ?? []).toEqual([])
})

test("handed-in work is locked until the teacher gives it back, and devices don't overwrite each other", async () => {
  await join(bo)
  const first = await save(bo, CARDS.short, { text: "one" })
  expect((await save(bo, CARDS.short, { text: "stale" }, first.data.revision + 5)).error?.code).toBe("PT409")
  const sent = await save(bo, CARDS.short, { text: "two" }, first.data.revision, true)
  expect(sent.data.status).toBe("handed_in")
  expect((await save(bo, CARDS.short, { text: "three" }, sent.data.revision)).error?.code).toBe("55000")

  const back = await teacher.client.rpc("review_student_work", { p_work_id: sent.data.id, p_feedback: "Say more", p_reopen: true })
  expect(back.data).toMatchObject({ status: "draft", feedback: "Say more" })
  expect((await save(bo, CARDS.short, { text: "three" }, back.data.revision)).error).toBeNull()
  expect((await save(bo, "no-such-card", { text: "x" })).error?.code).toBe("22023")
  expect((await save(bo, CARDS.form, { text: "x".repeat(300_000) })).error?.code).toBe("22023")
})

test("recordings are private and only for recording tasks", async () => {
  await join(ana)
  await join(bo)
  const blob = new Blob(["sound"], { type: "audio/webm" })
  const bucket = (person: TestPerson) => person.client.storage.from("student-recordings")
  const path = `${courseId}/${ana.id}/${CARDS.voice}`
  const upload = (person: TestPerson, to: string) => bucket(person).upload(to, blob, { contentType: "audio/webm", upsert: true })

  expect((await upload(ana, path)).error).toBeNull()
  expect((await upload(ana, path)).error).toBeNull()
  expect((await upload(ana, `${courseId}/${ana.id}/${CARDS.short}`)).error).not.toBeNull()
  expect((await upload(bo, path)).error).not.toBeNull()
  expect((await bucket(teacher).download(path)).error).not.toBeNull()
  for (const person of [bo, otherTeacher]) expect((await bucket(person).download(path)).error).not.toBeNull()

  await save(ana, CARDS.voice, { recording: { path, seconds: 1, recordedAt: "now" } }, 0, true)
  expect((await upload(ana, path)).error).not.toBeNull()
  expect((await bucket(teacher).download(path)).error).toBeNull()

  // Bo's stays a draft: the teacher cannot listen, but can remove it with the course.
  const draft = `${courseId}/${bo.id}/${CARDS.voice}`
  expect((await upload(bo, draft)).error).toBeNull()
  expect((await bucket(teacher).createSignedUrl(draft, 60)).error).not.toBeNull()
  expect((await otherTeacher.client.rpc("list_recordings_to_remove", { p_course_id: courseId })).data).toEqual([])
  const toRemove = (await teacher.client.rpc("list_recordings_to_remove", { p_course_id: courseId })).data as string[]
  expect([...toRemove].sort()).toEqual([path, draft].sort())
  expect((await bucket(otherTeacher).remove(toRemove)).data).toEqual([])
  expect((await bucket(teacher).remove(toRemove)).data).toHaveLength(2)
})

test("closing the course or leaving it stops access but keeps the work", async () => {
  await join(ana)
  await save(ana, CARDS.form, { fields: { f1: "Vapour" } })
  const open = (visible: boolean) => teacher.client.from("courses").update({ visibility_settings: { visible, enrollment: visible } }).eq("id", courseId)
  await open(false)
  expect(await readCourse(ana)).toBeNull()
  expect((await ana.client.rpc("list_student_courses")).data).toMatchObject([{ id: courseId, is_open: false }])
  expect((await teacher.client.rpc("list_class_work", { p_course_id: courseId }).eq("student_id", ana.id)).data?.length).toBeGreaterThan(0)
  await open(true)
  await teacher.client.from("enrollments").update({ status: "dropped" }).eq("course_id", courseId).eq("student_id", ana.id)
  expect(await readCourse(ana)).toBeNull()
})

test("deleting an account takes the work and recordings with it, and the download includes them", async () => {
  const cara = await createPerson("student", "Cara")
  await join(cara)
  const path = `${courseId}/${cara.id}/${CARDS.voice}`
  const bucket = cara.client.storage.from("student-recordings")
  expect((await bucket.upload(path, new Blob(["sound"], { type: "audio/webm" }), { contentType: "audio/webm" })).error).toBeNull()
  await save(cara, CARDS.short, { text: "Rain is recycled" })
  const { data } = await cara.client.rpc("export_my_data")
  expect(JSON.stringify(data.student_work)).toContain("Rain is recycled")
  expect(data.voice_recordings).toEqual([path])

  expect((await ana.client.storage.from("student-recordings").remove([path])).data).toEqual([])
  expect((await bucket.remove([path])).data).toHaveLength(1)
  expect((await cara.client.rpc("delete_my_account")).error).toBeNull()
  expect((await createAdminClient().from("student_work").select("id").eq("student_id", cara.id)).data).toEqual([])
})

test("with approval on, a request opens nothing until the teacher accepts it", async () => {
  const dina = await createPerson("student", "Dina")
  const join = async () => (await dina.client.rpc("join_course", { p_course_id: courseId, p_source: "e2e" })).data
  const decide = (person: TestPerson, accept: boolean) =>
    person.client.rpc("decide_enrollments", { p_course_id: courseId, p_student_ids: [dina.id], p_accept: accept })
  const memberships = async () => (await createAdminClient().from("institution_memberships").select("id").eq("user_id", dina.id)).data
  const setApproval = (approval: boolean) =>
    teacher.client.from("courses").update({ visibility_settings: { visible: true, enrollment: true, approval } }).eq("id", courseId)
  try {
    await setApproval(true)
    expect(await join()).toBe("pending")
    expect(await join()).toBe("pending")
    expect(await readCourse(dina)).toBeNull()
    expect((await save(dina, CARDS.short, { text: "x" })).error?.code).toBe("42501")
    expect(await memberships()).toEqual([])
    expect((await dina.client.rpc("list_student_courses")).data).toMatchObject([{ is_pending: true, is_open: false }])

    for (const person of [dina, otherTeacher]) expect((await decide(person, true)).error?.code).toBe("42501")
    expect((await dina.client.from("enrollments").update({ status: "active" }).eq("student_id", dina.id).select()).data ?? []).toEqual([])

    expect((await decide(teacher, false)).data).toBe(1)
    expect(await join()).toBe("declined")
    await setApproval(false)
    expect(await join()).toBe("declined")

    expect((await decide(teacher, true)).data).toBe(1)
    expect(await readCourse(dina)).not.toBeNull()
    expect(await memberships()).toHaveLength(1)
    await setApproval(true)
    expect(await join()).toBe("active")

    await save(dina, CARDS.short, { text: "kept" })
    expect((await decide(teacher, false)).data).toBe(1)
    expect(await readCourse(dina)).toBeNull()
    expect((await teacher.client.rpc("list_class_work", { p_course_id: courseId }).eq("student_id", dina.id)).data).toHaveLength(1)
  } finally {
    await setApproval(false)
    await remove([], [dina])
  }
})

test("a teacher can delete a course that students joined", async () => {
  const doomed = await createWaterCourse(teacher.id)
  await ana.client.rpc("join_course", { p_course_id: doomed })
  expect((await teacher.client.from("courses").delete().eq("id", doomed).select("id")).data).toHaveLength(1)
  expect((await ana.client.from("enrollments").select("id").eq("course_id", doomed)).data).toEqual([])
})
