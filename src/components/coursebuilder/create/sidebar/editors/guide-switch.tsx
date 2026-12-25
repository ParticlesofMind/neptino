import type { CardType } from "../../types"
import { taskKind } from "@/lib/student-work/response"

/** Lets the teacher turn off the AI guide on one task, for example for a test. */
export function GuideSwitch({ cardType, content, onChange }: {
  cardType: CardType
  content: Record<string, unknown>
  onChange: (on: boolean) => void
}) {
  const kind = taskKind({ cardType, content })
  if (!kind || kind === "chat") return null
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border px-5 py-2">
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={content.aiGuide !== false} onChange={(event) => onChange(event.target.checked)} />
      <span className="text-sm leading-snug">
        <span className="font-semibold">AI guide</span>
        <span className="text-muted-foreground"> responds to what the student does here, without giving answers</span>
      </span>
    </label>
  )
}
