"use client"

import dynamic from "next/dynamic"
import type { ComponentType } from "react"
import { ModelView, SceneView, SimulationView } from "@/components/lesson-cards"
import { CardTypePreview } from "@/components/coursebuilder/create/cards/CardTypePreview"
import { CARD_TYPE_META } from "@/components/coursebuilder/create/cards/card-type-registry"
import type { CardType, DroppedCard } from "@/components/coursebuilder/create/types"
import { htmlToPlainText } from "@/lib/lesson-chat/card-material"
import { readString } from "@/lib/student-work/card-content"
import { RichText } from "../rich-text"
import { Chart } from "./chart"
import { Dataset } from "./dataset"
import { Flashcards, Slides } from "./decks"
import { Diagram } from "./diagram"
import { Embed, Film } from "./film"
import { Legend } from "./legend"
import type { ViewerProps } from "./parts"
import { Picture } from "./picture"
import { Quote } from "./quote"
import { DocumentText, Snippet, Sources, Table } from "./reference"
import { Sound } from "./sound"
import { Timeline } from "./timeline"

const Waiting = () => <div className="h-96 animate-pulse bg-muted motion-reduce:animate-none" />

/**
 * How each card looks to a reader. A viewer takes only the card's content and
 * fills the width it is given, so any page can show it.
 */
const VIEWERS: Partial<Record<CardType, ComponentType<ViewerProps>>> = {
  text: ({ content }) => <RichText html={readString(content.text)} />,
  image: Picture,
  video: Film,
  audio: Sound,
  animation: dynamic(() => import("./motion-picture"), { ssr: false, loading: Waiting }),
  slides: Slides,
  flashcards: Flashcards,
  document: DocumentText,
  "source-excerpt": Quote,
  citation: Quote,
  bibliography: Sources,
  table: Table,
  dataset: Dataset,
  legend: Legend,
  timeline: Timeline,
  chart: Chart,
  diagram: Diagram,
  map: dynamic(() => import("./place-map"), { ssr: false, loading: Waiting }),
  "gis-layer": dynamic(() => import("./map-layer"), { ssr: false, loading: Waiting }),
  embed: Embed,
  "code-snippet": Snippet,
  "rich-sim": SimulationView,
  "village-3d": SceneView,
  "model-3d": ModelView,
}

/** Viewers that bring their own panel, and run to the edges of a phone. The rest sit in the text. */
const PANELS = new Set<string>(["image", "video", "audio", "animation", "slides", "flashcards", "document", "source-excerpt", "citation", "timeline", "chart", "diagram", "map", "gis-layer", "embed", "code-snippet"])
export const isPanel = (cardType: string) => PANELS.has(cardType)

export { materialTitle } from "./title"

/** A text card only has the heading its teacher gave it, and not when the text opens with the same words. */
export function showsTitle({ cardType, content }: DroppedCard) {
  const title = readString(content.title).trim()
  if (title === "" || title === CARD_TYPE_META[cardType]?.label) return false
  return cardType !== "text" || !htmlToPlainText(readString(content.text)).startsWith(title)
}

/** Something to read, watch or explore, sized for reading on any screen. */
export function Material({ card }: { card: DroppedCard }) {
  const Viewer = VIEWERS[card.cardType]
  return Viewer ? <Viewer content={card.content} /> : <CardTypePreview cardType={card.cardType} content={card.content} hideTitle />
}
