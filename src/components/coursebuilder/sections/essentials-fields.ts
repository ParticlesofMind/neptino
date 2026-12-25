import type { CourseEssentials } from "@/components/coursebuilder/builder-types"

export const TITLE_MAX = 50
export const SUBTITLE_MAX = 75
export const DESCRIPTION_MAX = 999

export const COURSE_LANGUAGES = ["English", "French", "Spanish", "German", "Arabic", "Mandarin"]
export const COURSE_TYPES = ["In-person", "Online", "Hybrid"].map((value) => ({ value, label: value }))

export type EssentialsErrors = Partial<Record<"title" | "description" | "language" | "courseType", string>>

export function validateEssentials(data: CourseEssentials): EssentialsErrors {
  const errors: EssentialsErrors = {}
  if (data.title.trim().length < 3) errors.title = "Use at least 3 characters."
  if (data.description.trim().length < 10) errors.description = "Use at least 10 characters."
  if (!data.language) errors.language = "Choose a language."
  if (!data.courseType) errors.courseType = "Choose a course type."
  return errors
}

/** Course row columns for the fields that are valid. An invalid field is left out, never saved half-typed. */
export function toEssentialsRow(data: CourseEssentials): Record<string, unknown> {
  const errors = validateEssentials(data)
  return {
    ...(errors.title ? {} : { course_name: data.title.trim() }),
    course_subtitle: data.subtitle.trim() || null,
    ...(errors.description ? {} : { course_description: data.description.trim() }),
    ...(errors.language ? {} : { course_language: data.language }),
    ...(errors.courseType ? {} : { course_type: data.courseType }),
    institution_id: data.institutionId,
    institution: data.institution,
  }
}

/** The columns in `next` that differ from what was last saved. */
export function changedColumns(saved: Record<string, unknown>, next: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(next).filter(([column, value]) => saved[column] !== value))
}
