import { ALL_TEMPLATE_TYPES, getDefaultBlocksForType, type TemplateType } from "@/lib/curriculum/template-blocks"
import { getBuiltInTemplateId } from "@/lib/curriculum/template-source-of-truth"
import { createDefaultTemplateFieldState, type BlockId, type TemplateFieldState } from "./template-fields"

export interface CourseTemplate {
  id: string
  type: TemplateType
  label: string
  description?: string
  blocks: BlockId[]
  fieldState?: TemplateFieldState
  builtIn?: boolean
}

export type LessonRow = Record<string, unknown>

/** The course's own templates, and which template each lesson uses. */
export interface TemplatePlan {
  templates: CourseTemplate[]
  activeId: string
  lessons: LessonRow[]
}

export const TYPE_LABELS: Record<TemplateType, string> = {
  lesson: "Lesson",
  certificate: "Certificate",
  quiz: "Quiz",
  assessment: "Assessment",
  exam: "Exam",
}

export const BUILT_IN_TEMPLATES: CourseTemplate[] = ALL_TEMPLATE_TYPES.map((type) => ({
  id: getBuiltInTemplateId(type),
  type,
  label: TYPE_LABELS[type],
  blocks: [...getDefaultBlocksForType(type)],
  fieldState: createDefaultTemplateFieldState(type),
  builtIn: true,
}))

const builtIn = (type: TemplateType) => BUILT_IN_TEMPLATES.find((template) => template.type === type)!

/** A lesson that names no template uses the standard one of its type. */
export function usesTemplate(lesson: LessonRow, template: CourseTemplate): boolean {
  if (typeof lesson.template_id === "string") return lesson.template_id === template.id
  return template.builtIn === true && (lesson.template_type ?? "lesson") === template.type
}

const assigned = (template: CourseTemplate): LessonRow => ({
  template_id: template.id,
  template_type: template.type,
  template_design: { enabledBlocks: template.blocks, blockSettings: template.fieldState },
})

export const assignEverywhere = (plan: TemplatePlan, template: CourseTemplate): TemplatePlan => ({
  ...plan,
  activeId: template.id,
  lessons: plan.lessons.map((lesson) => ({ ...lesson, ...assigned(template) })),
})

/** Lessons that used `from` use `to` instead. The others are left alone. */
const moveLessons = (plan: TemplatePlan, from: CourseTemplate, to: CourseTemplate): TemplatePlan => ({
  ...plan,
  activeId: plan.activeId === from.id ? to.id : plan.activeId,
  lessons: plan.lessons.map((lesson) => (usesTemplate(lesson, from) ? { ...lesson, ...assigned(to) } : lesson)),
})

/** Makes the teacher's own copy, which takes over from the one it was made from. */
export function customise(plan: TemplatePlan, from: CourseTemplate, id: string): TemplatePlan {
  const copy: CourseTemplate = { ...from, id, label: from.builtIn ? `My ${from.label.toLowerCase()}` : `${from.label} copy`, builtIn: undefined }
  return moveLessons({ ...plan, templates: [...plan.templates, copy] }, from, copy)
}

export function changeTemplate(plan: TemplatePlan, next: CourseTemplate): TemplatePlan {
  return moveLessons({ ...plan, templates: plan.templates.map((template) => (template.id === next.id ? next : template)) }, next, next)
}

/** Its lessons go back to the standard template of the same type. */
export function removeTemplate(plan: TemplatePlan, template: CourseTemplate): TemplatePlan {
  return moveLessons({ ...plan, templates: plan.templates.filter(({ id }) => id !== template.id) }, template, builtIn(template.type))
}

export function readPlan(settings: Record<string, unknown> | null, curriculum: Record<string, unknown> | null): TemplatePlan {
  const saved = (Array.isArray(settings?.templates) ? settings.templates : []) as CourseTemplate[]
  const templates = saved.map((template) => ({ ...template, blocks: template.blocks ?? getDefaultBlocksForType(template.type), fieldState: template.fieldState ?? createDefaultTemplateFieldState(template.type) }))
  const lessons = (Array.isArray(curriculum?.session_rows) ? curriculum.session_rows : []) as LessonRow[]
  const all = [...BUILT_IN_TEMPLATES, ...templates]
  const active = all.find(({ id }) => id === settings?.active_template_id) ?? all.find(({ type }) => type === settings?.active_template_type) ?? BUILT_IN_TEMPLATES[0]
  return { templates, activeId: active.id, lessons }
}

/** Puts the plan's templates on the newest copy of the lessons, and touches nothing else about them. */
export function assignLessons(newest: LessonRow[], planned: LessonRow[]): LessonRow[] {
  const byId = new Map(planned.map((lesson) => [lesson.id, lesson]))
  return newest.map((lesson) => {
    const plan = byId.get(lesson.id)
    return plan ? { ...lesson, template_id: plan.template_id, template_type: plan.template_type, template_design: plan.template_design } : lesson
  })
}
