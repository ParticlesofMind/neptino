import { resolveTemplatePartitions } from "@/lib/curriculum/template-partitions"
import type { CourseTemplate } from "./course-templates"
import { BLOCK_FIELDS, type BlockId } from "./template-fields"

export const BLOCK_LABELS: Record<BlockId, string> = {
  header: "Top of the page",
  program: "Program",
  resources: "Resources",
  content: "Lesson",
  assignment: "Assignment",
  scoring: "Scoring",
  footer: "Bottom of the page",
}

/** The page from top to bottom, with what each part of it shows. */
export function TemplateOutline({ template }: { template: CourseTemplate }) {
  return (
    <ol aria-label="What is on the page" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
      {template.blocks.map((block) => {
        const state = template.fieldState?.[block]
        const isDivided = block === "content" || block === "assignment"
        const shown = BLOCK_FIELDS[block].filter(({ key, forTypes }) => forTypes.includes(template.type) && state?.[key]).map(({ label }) => label)
        return (
          <li key={block} className="px-4 py-3">
            <p className="text-base font-semibold">{BLOCK_LABELS[block]}</p>
            {isDivided ? (
              <ul className="mt-2 space-y-1.5">
                {resolveTemplatePartitions(state, block).map(({ id, label }) => <li key={id} className="rounded-lg bg-surface px-3 py-2 text-[15px]">{label}</li>)}
              </ul>
            ) : (
              <p className="mt-0.5 text-[15px] text-muted-foreground">{shown.join(", ")}</p>
            )}
          </li>
        )
      })}
    </ol>
  )
}
