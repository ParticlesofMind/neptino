"use client"

import { SimulationSummary } from "@/components/lesson-cards"
import type { CardRenderProps } from "../CardRegistry"
import { ActivityPicture } from "./activity-picture"
import { ResourceCardFrame } from "./ResourceCardFrame"

/** A card students explore, on the lesson page: a still picture of what students can open and use. */
export function ExperienceCard({ card, onRemove, fillAvailable }: CardRenderProps) {
  return (
    <ResourceCardFrame card={card} onRemove={onRemove} fillAvailable={fillAvailable} bodyClassName="relative min-h-0 flex-1 p-0">
      {card.cardType === "village-3d" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/lesson-cards/playhouse.webp" alt="An Elizabethan playhouse in 3D" className="absolute inset-0 h-full w-full object-cover" />
      ) : card.cardType === "rich-sim" ? (
        <SimulationSummary content={card.content} />
      ) : (
        <ActivityPicture cardType={card.cardType} content={card.content} />
      )}
    </ResourceCardFrame>
  )
}
