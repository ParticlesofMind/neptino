import { CARD_TYPE_META } from "@/components/coursebuilder/create/cards/card-type-registry"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { readString } from "@/lib/student-work/card-content"

export const materialTitle = (card: DroppedCard) => readString(card.content.title).trim() || CARD_TYPE_META[card.cardType]?.label || ""
