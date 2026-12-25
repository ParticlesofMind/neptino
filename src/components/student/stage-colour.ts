import type { CSSProperties } from "react"
import type { CourseSession } from "@/components/coursebuilder/create/types"

/** Deep enough for white text on all of them. A module keeps its colour on every page. */
const STAGES = ["#1b3560", "#6a2730", "#1d4a3c", "#57401a", "#44305f", "#234a5a"]

export function stageColour(sessions: CourseSession[], session: CourseSession): string {
  const modules = [...new Set(sessions.map((entry) => entry.moduleName ?? ""))]
  return STAGES[Math.max(0, modules.indexOf(session.moduleName ?? "")) % STAGES.length]!
}

export const stageStyle = (sessions: CourseSession[], session: CourseSession) =>
  ({ "--stage": stageColour(sessions, session) }) as CSSProperties
