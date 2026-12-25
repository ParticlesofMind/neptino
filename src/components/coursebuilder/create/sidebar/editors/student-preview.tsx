"use client"

import { useMemo } from "react"
import { Material } from "@/components/student/material"
import { readString } from "@/lib/student-work/card-content"
import { taskKind } from "@/lib/student-work/response"
import { CARD_TYPE_META } from "../../cards/card-type-registry"
import type { CardType } from "../../types"
import { hasActualContent } from "../make-panel-readiness"
import { ActivityPreview, EMPTY_CLASS } from "./activity-preview"
import { LivePreview } from "./live-preview"
import { previewCard } from "./preview-card"

/** Any card exactly as students get it, next to its editor. */
export function StudentPreview({ cardType, content, onTitleChange }: {
  cardType: CardType
  content: Record<string, unknown>
  onTitleChange: (title: string) => void
}) {
  const card = useMemo(() => previewCard(cardType, content), [cardType, content])
  const name = CARD_TYPE_META[cardType].label.toLowerCase()
  const placeholder = `Name this ${name}`
  const empty = `Fill in the details to see your ${name} here.`
  const isReady = hasActualContent(cardType, content)

  if (taskKind(card)) {
    return <ActivityPreview cardType={cardType} content={content} placeholder={placeholder} onTitleChange={onTitleChange} isReady={isReady} empty={empty} />
  }
  return (
    <LivePreview title={readString(content.title)} placeholder={placeholder} onTitleChange={onTitleChange}>
      {isReady ? <div className="overflow-hidden rounded-2xl"><Material card={card} /></div> : <p className={EMPTY_CLASS}>{empty}</p>}
    </LivePreview>
  )
}
