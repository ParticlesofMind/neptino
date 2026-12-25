"use client"

import { useState } from "react"
import { updateCourseById } from "@/components/coursebuilder/course-mutations"
import { useCourseRowLoader } from "@/components/coursebuilder/use-course-row-loader"
import { Segmented } from "@/components/ui/segmented"

type Access = "closed" | "open" | "full"
type VisibilitySettings = Record<string, unknown>

const OPTIONS = [
  { value: "closed", label: "Closed" },
  { value: "open", label: "Open" },
  { value: "full", label: "Joined only" },
] as const

const MEANING: Record<Access, string> = {
  closed: "Students can't join or open this course. Work they already saved is kept.",
  open: "Anyone with the link can join, open the lessons and hand in work.",
  full: "Students who already joined can keep working. Nobody new can join.",
}

function readAccess(settings: VisibilitySettings): Access {
  if (settings.visible !== true) return "closed"
  return settings.enrollment === true ? "open" : "full"
}

/** Whether students can get into the course. The same settings as Setup's visibility section. */
export function useCourseAccess(courseId: string | null) {
  const [settings, setSettings] = useState<VisibilitySettings | null>(null)
  const [failed, setFailed] = useState(false)

  useCourseRowLoader<{ visibility_settings: VisibilitySettings | null }>({
    courseId,
    select: "visibility_settings",
    onLoaded: (row) => setSettings(row.visibility_settings ?? {}),
  })

  async function save(change: VisibilitySettings) {
    if (!courseId || !settings) return
    const next = { ...settings, ...change }
    setSettings(next)
    setFailed(false)
    const { error } = await updateCourseById(courseId, { visibility_settings: next, updated_at: new Date().toISOString() })
    if (error) {
      setSettings(settings)
      setFailed(true)
    }
  }

  return {
    access: settings ? readAccess(settings) : null,
    approval: settings?.approval === true,
    failed,
    setAccess: (access: Access) => save({ visible: access !== "closed", enrollment: access === "open" }),
    setApproval: (approval: boolean) => save({ approval }),
  }
}

export function AccessControl({ access, approval, failed, setAccess, setApproval }: ReturnType<typeof useCourseAccess>) {
  return (
    <section aria-labelledby="launch-access">
      <h3 id="launch-access" className="mb-3 text-lg">Who can use this course</h3>
      <Segmented label="Who can use this course" value={access ?? ""} options={OPTIONS} onChange={(next) => void setAccess(next)} className="max-w-md" />
      <p role="status" className="mt-2.5 min-h-6 text-[15px] leading-relaxed text-muted-foreground">{access && (access === "open" && approval ? "Anyone with the link can ask to join. They get in when you approve them." : MEANING[access])}</p>
      {access === "open" && (
        <label className="mt-1 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-base">
          <input type="checkbox" checked={approval} onChange={(event) => void setApproval(event.target.checked)} className="h-5 w-5 shrink-0 cursor-pointer accent-primary" />
          Approve each student first
        </label>
      )}
      {failed && <p role="alert" className="mt-1 text-[15px] text-destructive">That didn&apos;t save. Check your connection and try again.</p>}
    </section>
  )
}
