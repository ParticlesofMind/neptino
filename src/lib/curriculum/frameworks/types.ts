/** One place (or awarding body) and the curricula in use there. */
export interface FrameworkSource {
  /** Shown first in the label, e.g. "Germany — Bavaria". */
  place: string
  /** Other names a teacher may search for: native names, abbreviations. */
  aliases?: string
  frameworks: string[]
}

export interface FrameworkRegion {
  region: string
  sources: FrameworkSource[]
}

export interface FrameworkOption {
  /** Stored in classification_data.curricular_framework and sent to the AI prompt. */
  value: string
  group: string
  keywords: string
}
