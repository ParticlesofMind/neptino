"use client"

import { Segmented } from "@/components/ui/segmented"
import type { CardType } from "../../types"

/** On a small screen an editor shows one of its two halves at a time. */
export type EditorPane = "content" | "settings"

const PANES: Array<{ value: EditorPane; label: string }> = [
  { value: "content", label: "Card" },
  { value: "settings", label: "Details" },
]

/** Maps and layouts have a single-pane editor, so there is nothing to switch. */
export const hasEditorPanes = (type: CardType) => type !== "map" && !type.startsWith("layout-")

export function EditorPaneSwitch({ pane, onChange }: { pane: EditorPane; onChange: (pane: EditorPane) => void }) {
  return (
    <div className="shrink-0 px-4 py-2 lg:hidden">
      <Segmented label="Part of the card" value={pane} options={PANES} onChange={onChange} />
    </div>
  )
}
