"use client"

import { type MutableRefObject } from "react"
import { useCourseRowLoader } from "@/components/coursebuilder"
import { getPedagogyApproach } from "@/components/coursebuilder/sections/pedagogy-section"
import { evaluateCourseSetupReadiness } from "@/lib/curriculum/setup-readiness"
import { mergeResourcePreferences, type ResourcePreference } from "@/lib/curriculum/resources"
import { normalizeContentLoadConfig, MIN_TASKS_PER_OBJECTIVE } from "@/lib/curriculum/content-load-service"
import type {
  GenerationAction,
  ClassificationContext,
  PedagogyContext,
  NamingRules,
  StudentsContext,
} from "@/lib/curriculum/ai-generation-service"
import {
  extractExistingSessionRows,
  syncSessionRowsToSchedule,
  type CurriculumSessionRow,
  type ScheduleGeneratedEntry,
  type PreviewMode,
} from "./curriculum-section-utils"
import type { CertificateMode } from "./curriculum-derived"

export interface CurriculumLoaderSetters {
  setCourseInfo: (v: { name: string; description?: string; goals?: string } | null) => void
  setCourseGoalsList: (v: string[]) => void
  setSelectedLLMModel: (v: string | null) => void
  setResourcePreferences: (v: ResourcePreference[]) => void
  setCourseLanguage: (v: string) => void
  setClassificationData: (v: ClassificationContext | null) => void
  setKeyTerms: (v: string[]) => void
  setMandatoryTopics: (v: string[]) => void
  setPriorKnowledge: (v: string) => void
  setApplicationContext: (v: string) => void
  setPedagogyData: (v: PedagogyContext | null) => void
  setStudentsData: (v: StudentsContext | null) => void
  setOptCtx: (v: { schedule: boolean; structure: boolean; existing: boolean }) => void
  setPreviewMode: (v: PreviewMode) => void
  setLastAction: (v: GenerationAction | null) => void
  setModuleOrg: (v: string) => void
  setContentVolume: (v: string) => void
  setCourseType: (v: string) => void
  setSequencingMode: (v: string) => void
  setNamingRules: (v: NamingRules) => void
  setCertificateMode: (v: CertificateMode) => void
  setSessionCount: (v: number) => void
  setModuleCount: (v: number) => void
  setTopics: (v: number) => void
  setObjectives: (v: number) => void
  setTasks: (v: number) => void
  setModuleNames: (v: string[]) => void
  setScheduleEntries: (v: ScheduleGeneratedEntry[]) => void
  setSessionRows: (v: CurriculumSessionRow[]) => void
  setReadinessIssues: (v: string[]) => void
  setMissing: (v: Record<string, boolean>) => void
  generationSettingsRef: MutableRefObject<Record<string, unknown> | null>
}

export const CURRICULUM_LOADER_SELECT =
  "course_name, course_description, course_language, course_type, teacher_id, institution_id, institution, curriculum_data, schedule_settings, generation_settings, classification_data, course_layout, students_overview, template_settings, visibility_settings, pricing_settings, marketplace_settings, integration_settings, communication_settings"

export function useCurriculumLoader(courseId: string | null, setters: CurriculumLoaderSetters) {
  const { loading, refreshing, hasData } = useCourseRowLoader<Record<string, unknown>>({
    courseId,
    select: CURRICULUM_LOADER_SELECT,
    onLoaded: (row) => {
      applyLoadedCourseData(row, setters)
    },
  })

  return {
    loading,
    refreshing,
    hydrated: !courseId || hasData,
  }
}

function applyLoadedCourseData(data: Record<string, unknown>, s: CurriculumLoaderSetters) {

  const c = (data.curriculum_data as Record<string, unknown>) ?? {}
  const sch = (data.schedule_settings as Record<string, unknown>) ?? {}
  const gs = (data.generation_settings as Record<string, unknown> | null) ?? {}
  const aiSettings = (gs.ai_generation as Record<string, unknown> | undefined) ?? gs
  s.generationSettingsRef.current = gs

  const loadedScheduleEntries: ScheduleGeneratedEntry[] = Array.isArray(sch.generated_entries)
    ? (sch.generated_entries as ScheduleGeneratedEntry[]).map((entry, i) => ({
        ...entry,
        id: entry.id || `sched-${i + 1}`,
      }))
    : []

  const loadedGoals = Array.isArray(gs.course_goals) ? (gs.course_goals as string[]) : []
  s.setCourseGoalsList(loadedGoals)
  // Normalise legacy model names stored without an explicit tag (e.g. "gemma3" → "gemma3:4b").
  const rawModel = (gs.selected_llm_model as string | undefined) ?? null
  const LEGACY_MODEL_ALIASES: Record<string, string> = { gemma3: "gemma3:4b", "gemma3:latest": "gemma3:4b" }
  s.setSelectedLLMModel(rawModel !== null ? (LEGACY_MODEL_ALIASES[rawModel] ?? rawModel) : null)

  const savedResources = gs.resources_preferences as ResourcePreference[] | undefined
  s.setResourcePreferences(mergeResourcePreferences(Array.isArray(savedResources) ? savedResources : null))
  s.setCourseInfo({
    name: (data.course_name as string) ?? "Untitled Course",
    description: (data.course_description as string) ?? undefined,
    goals: loadedGoals.length > 0 ? loadedGoals.join("; ") : undefined,
  })

  if (data.course_language) s.setCourseLanguage(data.course_language as string)

  const cd = (data.classification_data as Record<string, unknown>) ?? {}
  if (cd.subject || cd.domain || cd.topic) {
    s.setClassificationData({
      classYear: (cd.class_year as string) ?? "",
      framework: (cd.curricular_framework as string) ?? "",
      domain: (cd.domain_label as string) ?? (cd.domain as string) ?? "",
      subject: (cd.subject_label as string) ?? (cd.subject as string) ?? "",
      topic: (cd.topic_label as string) ?? (cd.topic as string) ?? "",
      subtopic: (cd.subtopic_label as string) ?? (cd.subtopic as string) ?? "",
    })
    if (Array.isArray(cd.key_terms)) s.setKeyTerms(cd.key_terms as string[])
    if (Array.isArray(cd.mandatory_topics)) s.setMandatoryTopics(cd.mandatory_topics as string[])
    if (typeof cd.prior_knowledge === "string") s.setPriorKnowledge(cd.prior_knowledge)
    if (typeof cd.application_context === "string") s.setApplicationContext(cd.application_context)
  }

  const layout = (data.course_layout as Record<string, unknown>) ?? {}
  if (layout.pedagogy) {
    const p = layout.pedagogy as { x: number; y: number }
    const approach = getPedagogyApproach(p.x, p.y)
    s.setPedagogyData({
      x: p.x, y: p.y,
      approach: approach.title,
      teacherRole: approach.teacherRole,
      studentRole: approach.studentRole,
      activitiesMethods: approach.activitiesMethods,
      assessment: approach.assessment,
      classroomEnvironment: approach.classroomEnvironment,
    })
  }

  const so = (data.students_overview as Record<string, unknown>) ?? {}
  const totalStudents = typeof so.total === "number"
    ? so.total
    : (Array.isArray(so.students) ? (so.students as unknown[]).length : 0)
  if (totalStudents > 0) {
    s.setStudentsData({ totalStudents, method: (so.method as string) ?? "unknown" })
  }

  s.setOptCtx({ schedule: true, structure: true, existing: true })
  const loadedMode = aiSettings.preview_mode as PreviewMode | undefined
  if (loadedMode) s.setPreviewMode(loadedMode)
  const loadedAction = aiSettings.last_action as GenerationAction | undefined
  if (loadedAction) s.setLastAction(loadedAction)

  const existingRows = extractExistingSessionRows(c)
  const syncedRows = syncSessionRowsToSchedule(loadedScheduleEntries, existingRows)

  s.setModuleOrg((c.module_org as string) ?? "linear")
  s.setContentVolume((c.content_volume as string) ?? "single")
  s.setCourseType((c.course_type as string) ?? "essential")
  s.setSequencingMode((c.sequencing_mode as string) ?? "linear")

  if (c.naming_rules && typeof c.naming_rules === "object") {
    const nr = c.naming_rules as Record<string, string>
    s.setNamingRules({
      lessonTitleRule: nr.lessonTitleRule ?? "",
      topicRule: nr.topicRule ?? "",
      objectiveRule: nr.objectiveRule ?? "",
      taskRule: nr.taskRule ?? "",
    })
  }

  s.setCertificateMode((c.certificate_mode as CertificateMode) ?? "never")
  s.setSessionCount(loadedScheduleEntries.length > 0 ? loadedScheduleEntries.length : ((c.session_count as number) ?? (c.lesson_count as number) ?? 8))
  s.setModuleCount((c.module_count as number) ?? 3)

  const normalized = normalizeContentLoadConfig({
    topicsPerLesson: (c.topics as number) ?? 2,
    objectivesPerTopic: (c.objectives as number) ?? 2,
    tasksPerObjective: (c.tasks as number) ?? MIN_TASKS_PER_OBJECTIVE,
  })
  s.setTopics(normalized.topicsPerLesson)
  s.setObjectives(normalized.objectivesPerTopic)
  s.setTasks(normalized.tasksPerObjective)

  s.setModuleNames(Array.isArray(c.module_names) ? (c.module_names as string[]) : [])
  s.setScheduleEntries(loadedScheduleEntries)
  s.setSessionRows(syncedRows)

  const report = evaluateCourseSetupReadiness({
    ...data,
    schedule_settings: {
      ...sch,
      generated_entries: loadedScheduleEntries,
    },
    curriculum_data: {
      ...c,
      session_count: loadedScheduleEntries.length > 0 ? loadedScheduleEntries.length : ((c.session_count as number) ?? (c.lesson_count as number) ?? 8),
      session_rows: syncedRows,
    },
  })

  s.setReadinessIssues(
    report.requiredSections
      .filter((section) => !section.complete)
      .map((section) => {
        const missing = section.missing.slice(0, 3).join(", ")
        const suffix = section.missing.length > 3 ? `, and ${section.missing.length - 3} more` : ""
        return `Complete ${section.label}: ${missing}${suffix}.`
      }),
  )
  s.setMissing(report.missingBySection)
}
