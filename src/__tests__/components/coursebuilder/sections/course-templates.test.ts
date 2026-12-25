import { describe, expect, it } from "vitest"
import { assignEverywhere, assignLessons, BUILT_IN_TEMPLATES, changeTemplate, customise, readPlan, removeTemplate, usesTemplate } from "@/components/coursebuilder/sections/course-templates"

const [lesson, , quiz] = BUILT_IN_TEMPLATES
const curriculum = { session_rows: [{ id: "a", title: "One" }, { id: "b", title: "Two", template_type: "quiz" }] }
const plan = readPlan(null, curriculum)
const own = customise(plan, lesson, "mine")

describe("course templates", () => {
  it("counts a lesson without a template as using the standard one of its type", () => {
    expect(plan.lessons.map((row) => usesTemplate(row, lesson))).toEqual([true, false])
    expect(plan.lessons.map((row) => usesTemplate(row, quiz))).toEqual([false, true])
  })

  it("gives an own version only to the lessons that used the original", () => {
    expect(own.templates[0]).toMatchObject({ id: "mine", type: "lesson", label: "My lesson" })
    expect(own.activeId).toBe("mine")
    expect(own.lessons.map((row) => row.template_id)).toEqual(["mine", undefined])
  })

  it("carries changes to the lessons that use the template", () => {
    const next = changeTemplate(own, { ...own.templates[0], fieldState: { header: { institution: true } } })
    expect(next.lessons[0].template_design).toMatchObject({ blockSettings: { header: { institution: true } } })
    expect(next.lessons[1].template_design).toBeUndefined()
  })

  it("returns lessons to the standard template when an own one is removed", () => {
    const next = removeTemplate(own, own.templates[0])
    expect(next.templates).toEqual([])
    expect(next.lessons[0].template_id).toBe(lesson.id)
  })

  it("changes every lesson only when asked", () => {
    expect(assignEverywhere(plan, quiz).lessons.map((row) => row.template_type)).toEqual(["quiz", "quiz"])
  })

  it("keeps newer lesson details, and can undo", () => {
    const newest = [{ id: "a", title: "Renamed" }, { id: "c", title: "New" }]
    const saved = assignLessons(newest, own.lessons)
    expect(saved).toMatchObject([{ title: "Renamed", template_id: "mine" }, { id: "c", title: "New" }])
    expect(assignLessons(saved, plan.lessons)[0].template_id).toBeUndefined()
  })
})
