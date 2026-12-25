"use client"

import { useState } from "react"
import { SetupColumn, SetupPanelLayout, SetupSection, useCourseSetting } from "@/components/coursebuilder"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { PAGE_DIMS, computePageConfig, type CanvasPageConfig } from "@/lib/page-config"
import {
  formatMargin,
  parseMargin,
  readPageSettings,
  writePageSettings,
  type MarginSide,
  type PageSettings,
  type PageUnit,
} from "./page-settings"

const SIZES = [{ value: "a4", label: "A4" }, { value: "us-letter", label: "US Letter" }] as const
const ORIENTATIONS = [{ value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }] as const
const UNITS = [{ value: "cm", label: "Centimetres" }, { value: "in", label: "Inches" }] as const
const SIDES: Array<{ side: MarginSide; label: string }> = [
  { side: "top", label: "Top" },
  { side: "bottom", label: "Bottom" },
  { side: "left", label: "Left" },
  { side: "right", label: "Right" },
]

/** Keeps what is typed, such as "2.", while the saved margin stays a number. */
function MarginInput({ mm, unit, onChange }: { mm: number; unit: PageUnit; onChange: (mm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Input
      inputMode="decimal"
      value={draft ?? formatMargin(mm, unit)}
      onChange={(event) => {
        setDraft(event.target.value)
        const next = parseMargin(event.target.value, unit)
        if (next !== null) onChange(next)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

function PagePreview({ page }: { page: PageSettings }) {
  const { w, h } = PAGE_DIMS[page.size]
  const [width, height] = page.orientation === "landscape" ? [h, w] : [w, h]
  const { top, right, bottom, left } = page.margins
  return (
    <div className="flex justify-center py-2">
      <div
        role="img"
        aria-label="How the margins look on the page"
        className={`relative w-full bg-white shadow-md ${page.orientation === "landscape" ? "max-w-md" : "max-w-xs"}`}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <div
          className="absolute space-y-2 overflow-hidden border border-dashed border-primary/50 p-2"
          style={{ top: `${(top / height) * 100}%`, bottom: `${(bottom / height) * 100}%`, left: `${(left / width) * 100}%`, right: `${(right / width) * 100}%` }}
        >
          {[75, 90, 82, 60].map((length) => <div key={length} className="h-1 rounded-full bg-foreground/15" style={{ width: `${length}%` }} />)}
        </div>
      </div>
    </div>
  )
}

export function PageSetupSection({ courseId, onSaved }: { courseId: string | null; onSaved?: (config: CanvasPageConfig) => void }) {
  const [pickedUnit, setPickedUnit] = useState<PageUnit | null>(null)
  const { value: page, change } = useCourseSetting({
    courseId,
    column: "generation_settings",
    read: readPageSettings,
    write: writePageSettings,
    onSaved: (saved) => onSaved?.(computePageConfig(saved.size, saved.orientation, saved.pageCount, saved.margins)),
  })
  const unit = pickedUnit ?? (page?.size === "us-letter" ? "in" : "cm")

  return (
    <SetupSection title="Page setup" description="The paper your lessons are laid out and printed on.">
      <SetupPanelLayout>
        <SetupColumn className="space-y-6">
          {page && (
            <>
              <div>
                <p aria-hidden className="mb-1.5 text-sm font-medium">Paper</p>
                <Segmented label="Paper" value={page.size} options={SIZES} onChange={(size) => change({ ...page, size })} />
              </div>
              <div>
                <p aria-hidden className="mb-1.5 text-sm font-medium">Direction</p>
                <Segmented label="Direction" value={page.orientation} options={ORIENTATIONS} onChange={(orientation) => change({ ...page, orientation })} />
              </div>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Margins</legend>
                <Segmented label="Unit for margins" value={unit} options={UNITS} onChange={setPickedUnit} className="mb-4" />
                <div className="grid grid-cols-2 gap-4">
                  {SIDES.map(({ side, label }) => (
                    <Field key={side} label={label}>
                      <MarginInput key={unit} mm={page.margins[side]} unit={unit} onChange={(mm) => change({ ...page, margins: { ...page.margins, [side]: mm } })} />
                    </Field>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </SetupColumn>
        <SetupColumn>{page && <PagePreview page={page} />}</SetupColumn>
      </SetupPanelLayout>
    </SetupSection>
  )
}
