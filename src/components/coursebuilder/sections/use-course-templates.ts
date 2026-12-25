import { useCallback, useRef, useState } from "react"
import { selectCourseById, updateCourseById, useCourseRowLoader, useDebouncedChangeSave } from "@/components/coursebuilder"
import { assignLessons, BUILT_IN_TEMPLATES, readPlan, type TemplatePlan } from "./course-templates"

type Column = Record<string, unknown>
interface Row { template_settings: Column | null; curriculum_data: Column | null }

/** Loads the course's templates and saves edits on their own. Opening the section never writes. */
export function useCourseTemplates(courseId: string | null) {
  const [loaded, setLoaded] = useState<TemplatePlan | null>(null)
  const [edited, setEdited] = useState<TemplatePlan | null>(null)
  const settings = useRef<Column>({})

  useCourseRowLoader<Row>({
    courseId,
    select: "template_settings,curriculum_data",
    onLoaded: (row) => {
      settings.current = row.template_settings ?? {}
      setLoaded(readPlan(row.template_settings, row.curriculum_data))
    },
  })

  const save = useCallback(async () => {
    if (!courseId || !edited) return
    const active = [...BUILT_IN_TEMPLATES, ...edited.templates].find(({ id }) => id === edited.activeId)
    const next = { ...settings.current, active_template_id: active?.id, active_template_type: active?.type, templates: edited.templates }
    // The curriculum has other editors, so only the template of each lesson is changed on its newest copy.
    const { data } = await selectCourseById<Row>(courseId, "curriculum_data")
    const rows = data?.curriculum_data?.session_rows
    const { error } = await updateCourseById(courseId, {
      template_settings: next,
      ...(Array.isArray(rows) && { curriculum_data: { ...data?.curriculum_data, session_rows: assignLessons(rows, edited.lessons) } }),
      updated_at: new Date().toISOString(),
    })
    if (!error) settings.current = next
  }, [courseId, edited])

  useDebouncedChangeSave(save, 800, Boolean(courseId))

  return { plan: edited ?? loaded, change: setEdited }
}
