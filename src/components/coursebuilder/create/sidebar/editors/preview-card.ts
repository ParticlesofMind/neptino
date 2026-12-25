import type { CardId, CardType, DroppedCard, DroppedCardId, TaskId } from "../../types"

/** A card that is still being made, in the shape the student's viewers take. */
export const previewCard = (cardType: CardType, content: Record<string, unknown>): DroppedCard => ({
  id: "preview" as DroppedCardId,
  cardId: "preview" as CardId,
  taskId: "preview" as TaskId,
  cardType,
  content,
  areaKind: "practice",
  position: { x: 0, y: 0 },
  dimensions: { width: 0, height: 0 },
  order: 0,
})
