"use client"

import { useMemo, useState } from "react"
import { Check, ChevronRight } from "lucide-react"
import { SetupSection, useCourseRowLoader } from "@/components/coursebuilder"
import { Button } from "@/components/ui/button"
import { evaluateCourseSetupReadiness, type CourseSetupReadinessInput, type SetupSectionQuality } from "@/lib/curriculum/setup-readiness"
import { SectionBody } from "./section-body"

const READINESS_SELECT =
  "id, updated_at, course_name, course_description, course_language, course_type, institution_id, institution, teacher_id, generation_settings, classification_data, students_overview, schedule_settings, curriculum_data, course_layout, template_settings"

function openSection(sectionId: string) {
  window.dispatchEvent(new CustomEvent("coursebuilder:navigate-section", { detail: { sectionId } }))
}

function StepRow({ section }: { section: SetupSectionQuality }) {
  const detail = section.complete ? section.weak : section.missing
  return (
    <li>
      <button
        type="button"
        onClick={() => openSection(section.id)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${section.complete ? "bg-primary text-primary-foreground" : "border-[1.5px] border-input"}`}>
          {section.complete && <Check aria-hidden className="h-4 w-4" strokeWidth={3} />}
          <span className="sr-only">{section.complete ? "Complete:" : "Not complete:"}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">{section.label}</span>
          {detail.length > 0 && (
            <span className="mt-0.5 block text-[15px] leading-snug text-muted-foreground">
              {section.complete ? "Could add: " : "Needs: "}{detail.join(", ")}
            </span>
          )}
        </span>
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  )
}

const LIST_CLASS = "divide-y divide-border overflow-hidden rounded-2xl border border-border"

export function ContextSection({ courseId }: { courseId: string | null }) {
  const [row, setRow] = useState<CourseSetupReadinessInput | null>(null)
  useCourseRowLoader<CourseSetupReadinessInput>({ courseId, select: READINESS_SELECT, onLoaded: setRow })
  const report = useMemo(() => evaluateCourseSetupReadiness(row), [row])
  const open = report.requiredSections.filter((section) => !section.complete).length

  return (
    <SetupSection title="Readiness" description="What the AI needs before it can draft your curriculum. Writing it yourself needs none of this.">
      <SectionBody loading={!row}>
        <div className="rounded-2xl bg-surface p-5">
          <p className="text-lg font-semibold">{open === 0 ? "Ready to draft" : open === 1 ? "1 step still needs something" : `${open} steps still need something`}</p>
          {open === 0 && <Button className="mt-3" onClick={() => openSection("curriculum")}>Go to Curriculum</Button>}
        </div>

        <h3 className="mb-3 mt-8 text-lg">Needed</h3>
        <ul className={LIST_CLASS}>{report.requiredSections.map((section) => <StepRow key={section.id} section={section} />)}</ul>

        {report.strongestSignals.length > 0 && (
          <>
            <h3 className="mb-3 mt-8 text-lg">What the AI knows so far</h3>
            <ul className="list-disc space-y-1.5 pl-5 text-base leading-relaxed">
              {report.strongestSignals.map((signal) => <li key={signal}>{signal}</li>)}
            </ul>
          </>
        )}
      </SectionBody>
    </SetupSection>
  )
}
