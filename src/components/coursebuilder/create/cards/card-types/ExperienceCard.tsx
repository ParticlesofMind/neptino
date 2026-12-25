"use client"

import { SimulationSummary } from "@/components/lesson-cards"
import type { CardRenderProps } from "../CardRegistry"
import { ResourceCardFrame } from "./ResourceCardFrame"

/** A simulation or 3D place on the lesson page: a still picture of what students can open and use. */
export function ExperienceCard({ card, onRemove, fillAvailable }: CardRenderProps) {
  return (
    <ResourceCardFrame card={card} onRemove={onRemove} fillAvailable={fillAvailable} bodyClassName="relative min-h-0 flex-1 p-0">
      {card.cardType === "village-3d" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/lesson-cards/playhouse.webp" alt="An Elizabethan playhouse in 3D" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <SimulationSummary content={card.content} />
      )}
    </ResourceCardFrame>
  )
}
