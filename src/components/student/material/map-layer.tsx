"use client"

import { readString } from "@/lib/student-work/card-content"
import { readShapes } from "@/lib/student-work/geo-shapes"
import { NOTE_CLASS, SafeLink, type ViewerProps } from "./parts"
import PlaceMap from "./place-map"

/** Borders, routes or sites on a map, with the time they belong to. */
export default function MapLayer({ content }: ViewerProps) {
  const shapes = readShapes(content.geojson)
  const range = readString(content.dateRange)
  return (
    <div className="space-y-3">
      {shapes && <PlaceMap content={{ title: content.title, zoom: 6, territories: [{ geojson: shapes, color: readString(content.color, "#2467d4") }] }} />}
      {range && <p className={NOTE_CLASS}>{range}</p>}
      <SafeLink url={readString(content.sourceUrl)}>Open the source</SafeLink>
    </div>
  )
}
