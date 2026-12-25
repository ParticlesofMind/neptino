"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { cardTypeLabel } from "../../phone/card-row"
import { useCanvasStore } from "../../store/canvasStore"
import { useCourseStore } from "../../store/courseStore"
import { GuideSwitch } from "./guide-switch"
import type { DroppedCard } from "../../types"
import { findPlacedCard } from "../../utils/lesson-placement"
import { EditorShell } from "./EditorShell"
import { EditorPaneSwitch, hasEditorPanes, type EditorPane } from "./editor-pane-switch"

/** Edits a placed card with the same editor that makes new ones. */
export function PlacedCardEditor({ card, onSave, onClose }: { card: DroppedCard; onSave: (content: Record<string, unknown>) => void; onClose: () => void }) {
  const [content, setContent] = useState(card.content)
  const [pane, setPane] = useState<EditorPane>("content")
  return (
    <Dialog
      open
      size="wide"
      onClose={onClose}
      title={`Edit ${cardTypeLabel(card.cardType).toLowerCase()}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(content)}>Save</Button>
        </>
      }
    >
      <div className="-mx-5 flex h-full min-h-[60dvh] flex-col lg:h-[calc(90dvh-9rem)]">
        {hasEditorPanes(card.cardType) && <EditorPaneSwitch pane={pane} onChange={setPane} />}
        <GuideSwitch cardType={card.cardType} content={content} onChange={(aiGuide) => setContent((current) => ({ ...current, aiGuide }))} />
        <div className="min-h-0 flex-1">
          <EditorShell
            cardType={card.cardType}
            content={content}
            onChange={(key, value) => setContent((current) => ({ ...current, [key]: value }))}
            phonePane={pane}
          />
        </div>
      </div>
    </Dialog>
  )
}

/** Opens the editor for the card whose pencil was clicked on the page. */
export function CanvasCardEditor() {
  const editing = useCanvasStore((s) => s.editingCard)
  const setEditing = useCanvasStore((s) => s.setEditingCard)
  const sessions = useCourseStore((s) => s.sessions)
  const updateDroppedCard = useCourseStore((s) => s.updateDroppedCard)
  const placed = editing && findPlacedCard(sessions, editing.taskId, editing.cardId)
  if (!placed) return null
  return (
    <PlacedCardEditor
      key={placed.card.id}
      card={placed.card}
      onSave={(content) => {
        updateDroppedCard(placed.sessionId, placed.taskId, placed.card.id, { content })
        setEditing(null)
      }}
      onClose={() => setEditing(null)}
    />
  )
}
