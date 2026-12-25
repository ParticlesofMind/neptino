export type JsonRecord = Record<string, unknown>

export type SetupReadinessSectionId =
  | "essentials"
  | "classification"
  | "curriculum"
  | "schedule"
  | "students"
  | "pedagogy"

export type SetupCheckSeverity = "required" | "quality"

export type SetupQualityCheck = {
  label: string
  passed: boolean
  severity: SetupCheckSeverity
  path?: string
}

export type SetupSectionQuality = {
  id: SetupReadinessSectionId
  label: string
  requiredForGeneration: boolean
  recommendedBeforeGeneration: boolean
  complete: boolean
  score: number
  passedChecks: number
  totalChecks: number
  missing: string[]
  weak: string[]
  checks: SetupQualityCheck[]
}

export type SetupReadinessReport = {
  readyForGeneration: boolean
  requiredSections: SetupSectionQuality[]
  recommendedSections: SetupSectionQuality[]
  sections: SetupSectionQuality[]
  missingCriticalFields: string[]
  strongestSignals: string[]
  missingBySection: Record<string, boolean>
}

export type CourseSetupReadinessInput = {
  course_name?: unknown
  course_description?: unknown
  course_language?: unknown
  course_type?: unknown
  teacher_id?: unknown
  institution_id?: unknown
  institution?: unknown
  generation_settings?: unknown
  classification_data?: unknown
  students_overview?: unknown
  schedule_settings?: unknown
  curriculum_data?: unknown
  course_layout?: unknown
  template_settings?: unknown
}

const REQUIRED_GENERATION_IDS: SetupReadinessSectionId[] = [
  "essentials",
  "classification",
  "schedule",
  "students",
  "pedagogy",
]

const RECOMMENDED_GENERATION_IDS: SetupReadinessSectionId[] = [
  "curriculum",
]

const PLACEHOLDER_TEXT = new Set([
  "untitled",
  "untitled course",
  "new course",
  "test",
  "testing",
  "tbd",
  "todo",
  "placeholder",
  "description",
])

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {}
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function listLength(value: unknown): number {
  return Array.isArray(value) ? value.filter((item) => hasValue(item)).length : 0
}

function hasValue(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === "string") return value.trim().length > 0
  if (typeof value === "number") return Number.isFinite(value)
  if (typeof value === "boolean") return true
  if (Array.isArray(value)) return value.some((item) => hasValue(item))
  if (typeof value === "object") return Object.keys(value as JsonRecord).length > 0
  return false
}

function hasUsefulText(value: unknown, minChars = 1): boolean {
  const text = asString(value)
  if (text.length < minChars) return false
  return !PLACEHOLDER_TEXT.has(text.toLowerCase())
}

function hasReflectiveText(value: unknown, minWords = 8): boolean {
  const text = asString(value)
  if (!hasUsefulText(text, 24)) return false
  return text.split(/\s+/).filter(Boolean).length >= minWords
}

function hasPositiveNumber(value: unknown): boolean {
  const number = asNumber(value)
  return number !== null && number > 0
}

function hasClassificationValue(data: JsonRecord, key: "domain" | "subject" | "topic"): boolean {
  return hasUsefulText(data[key]) || hasUsefulText(data[`${key}_label`])
}

function check(
  label: string,
  passed: boolean,
  severity: SetupCheckSeverity = "required",
  path?: string,
): SetupQualityCheck {
  return { label, passed, severity, path }
}

function buildSection(
  id: SetupReadinessSectionId,
  label: string,
  checks: SetupQualityCheck[],
): SetupSectionQuality {
  const requiredForGeneration = REQUIRED_GENERATION_IDS.includes(id)
  const recommendedBeforeGeneration = RECOMMENDED_GENERATION_IDS.includes(id)
  const passedChecks = checks.filter((item) => item.passed).length
  const totalChecks = checks.length
  const score = totalChecks === 0 ? 0 : Math.round((passedChecks / totalChecks) * 100)
  const missing = checks
    .filter((item) => !item.passed && item.severity === "required")
    .map((item) => item.label)
  const weak = checks
    .filter((item) => !item.passed && item.severity === "quality")
    .map((item) => item.label)

  return {
    id,
    label,
    requiredForGeneration,
    recommendedBeforeGeneration,
    complete: missing.length === 0,
    score,
    passedChecks,
    totalChecks,
    missing,
    weak,
    checks,
  }
}

function hasPedagogyPosition(layout: JsonRecord): boolean {
  const pedagogy = asRecord(layout.pedagogy)
  return asNumber(pedagogy.x) !== null && asNumber(pedagogy.y) !== null
}

function scheduleHasDates(entries: JsonRecord[]): boolean {
  return entries.some((entry) => hasUsefulText(entry.date))
}

function scheduleHasTimes(entries: JsonRecord[], schedule: JsonRecord): boolean {
  return entries.some((entry) =>
    (hasUsefulText(entry.start_time) || hasUsefulText(schedule.start_time)) &&
    (hasUsefulText(entry.end_time) || hasUsefulText(schedule.end_time)),
  )
}

function buildStrongestSignals(row: CourseSetupReadinessInput): string[] {
  const classification = asRecord(row.classification_data)
  const students = asRecord(row.students_overview)
  const schedule = asRecord(row.schedule_settings)
  const curriculum = asRecord(row.curriculum_data)
  const layout = asRecord(row.course_layout)
  const signals: string[] = []

  if (hasUsefulText(row.course_name)) signals.push(`The course: ${asString(row.course_name)}`)
  if (hasReflectiveText(row.course_description, 12)) signals.push("Your description of the course")
  if (hasUsefulText(classification.subject) && hasUsefulText(classification.topic)) {
    signals.push(`Subject and topic: ${asString(classification.subject)}, ${asString(classification.topic)}`)
  }
  if (listLength(classification.key_terms) >= 3) signals.push(`${listLength(classification.key_terms)} key terms`)
  if (listLength(classification.mandatory_topics) >= 3) signals.push(`${listLength(classification.mandatory_topics)} mandatory topics`)
  if (hasPositiveNumber(students.total)) signals.push(`${asNumber(students.total)} students`)
  if (listLength(schedule.generated_entries) > 0) signals.push(`${listLength(schedule.generated_entries)} scheduled sessions`)
  if (listLength(curriculum.session_rows) > 0) signals.push(`${listLength(curriculum.session_rows)} sessions in the curriculum`)
  if (hasPedagogyPosition(layout)) signals.push("Your teaching approach")

  return signals.slice(0, 8)
}

export function evaluateCourseSetupReadiness(row: CourseSetupReadinessInput | null): SetupReadinessReport {
  const source = row ?? {}
  const settings = asRecord(source.generation_settings)
  const classification = asRecord(source.classification_data)
  const students = asRecord(source.students_overview)
  const schedule = asRecord(source.schedule_settings)
  const curriculum = asRecord(source.curriculum_data)
  const layout = asRecord(source.course_layout)
  const scheduleEntries = Array.isArray(schedule.generated_entries)
    ? schedule.generated_entries.map((item) => asRecord(item))
    : []

  const sections = [
    buildSection("essentials", "Essentials", [
      check("Title", hasUsefulText(source.course_name, 4), "required", "course_name"),
      check("Description of at least 12 words", hasReflectiveText(source.course_description, 12), "required", "course_description"),
      check("Language", hasUsefulText(source.course_language), "required", "course_language"),
      check("Type", hasUsefulText(source.course_type), "required", "course_type"),
      check("Teacher", hasUsefulText(source.teacher_id) || hasUsefulText(settings.teacher_id) || hasUsefulText(settings.teacher_name), "required", "teacher_id"),
      check("Institution", hasUsefulText(source.institution) || hasUsefulText(source.institution_id), "required", "institution"),
    ]),
    buildSection("classification", "Classification", [
      check("Class year", hasUsefulText(classification.class_year), "required", "classification_data.class_year"),
      check("Domain", hasClassificationValue(classification, "domain"), "required", "classification_data.domain"),
      check("Subject", hasClassificationValue(classification, "subject"), "required", "classification_data.subject"),
      check("Topic", hasClassificationValue(classification, "topic"), "required", "classification_data.topic"),
      check("What students already know, in a sentence", hasReflectiveText(classification.prior_knowledge, 5), "required", "classification_data.prior_knowledge"),
      check("3 key terms", listLength(classification.key_terms) >= 3, "required", "classification_data.key_terms"),
      check("3 mandatory topics", listLength(classification.mandatory_topics) >= 3, "required", "classification_data.mandatory_topics"),
      check("Where students will use it", hasReflectiveText(classification.application_context, 5), "quality", "classification_data.application_context"),
    ]),
    buildSection("students", "Students", [
      check("Class size", hasPositiveNumber(students.total) || listLength(students.students) > 0, "required", "students_overview.total"),
    ]),
    buildSection("schedule", "Schedule", [
      check("Generated schedule", scheduleEntries.length > 0, "required", "schedule_settings.generated_entries"),
      check("Session dates", scheduleHasDates(scheduleEntries), "required", "schedule_settings.generated_entries"),
      check("Session times", scheduleHasTimes(scheduleEntries, schedule), "quality", "schedule_settings.generated_entries"),
      check("Days of the week", listLength(schedule.active_days) > 0 || hasUsefulText(schedule.schedule_mode), "quality", "schedule_settings.active_days"),
    ]),
    buildSection("curriculum", "Curriculum", [
      check("Session count", hasPositiveNumber(curriculum.session_count) || scheduleEntries.length > 0, "required", "curriculum_data.session_count"),
      check("Module organization", hasUsefulText(curriculum.module_org), "required", "curriculum_data.module_org"),
      check("Content volume", hasUsefulText(curriculum.content_volume), "required", "curriculum_data.content_volume"),
      check("Topics per session", hasPositiveNumber(curriculum.topics), "required", "curriculum_data.topics"),
      check("Objectives per topic", hasPositiveNumber(curriculum.objectives), "required", "curriculum_data.objectives"),
      check("Tasks per objective", hasPositiveNumber(curriculum.tasks), "required", "curriculum_data.tasks"),
      check("Sequencing mode", hasUsefulText(curriculum.sequencing_mode), "required", "curriculum_data.sequencing_mode"),
      check("Session rows", listLength(curriculum.session_rows) > 0, "required", "curriculum_data.session_rows"),
      check("Naming rules", hasValue(curriculum.naming_rules), "quality", "curriculum_data.naming_rules"),
    ]),
    buildSection("pedagogy", "Pedagogy", [
      check("Teaching approach", hasPedagogyPosition(layout), "required", "course_layout.pedagogy"),
    ]),
  ]

  const requiredSections = sections.filter((section) => section.requiredForGeneration)
  const recommendedSections = sections.filter((section) => section.recommendedBeforeGeneration)
  const readyForGeneration = requiredSections.every((section) => section.complete)
  const missingCriticalFields = requiredSections.flatMap((section) => section.missing.map((item) => `${section.label}: ${item}`))

  return {
    readyForGeneration,
    requiredSections,
    recommendedSections,
    sections,
    missingCriticalFields,
    strongestSignals: buildStrongestSignals(source),
    missingBySection: sections.reduce<Record<string, boolean>>((acc, section) => {
      acc[section.id] = !section.complete
      return acc
    }, {}),
  }
}
