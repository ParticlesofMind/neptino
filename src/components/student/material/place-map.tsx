"use client"

import { useEffect, useRef, useState } from "react"
import type { Map as MapLibre, Marker, StyleSpecification } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { readShapes, shapeBounds } from "@/lib/student-work/geo-shapes"
import { records, Stepper, type ViewerProps } from "./parts"

const STYLES: Record<string, string> = {
  Dark: "https://tiles.openfreemap.org/styles/dark",
  Topographic: "https://tiles.openfreemap.org/styles/liberty",
}
const STANDARD = "https://tiles.openfreemap.org/styles/positron"

/** Used when the main map service cannot be reached, so a lesson never loses its map. */
const PLAIN: StyleSpecification = {
  version: 8,
  sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap contributors" } },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
}

const ROUTE = "neptino-route"
const isReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches

interface Place { lat: number; lng: number; label: string; description: string; image: string; alt: string; date: string }

function markerButton(number: number, place: Place, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button")
  button.type = "button"
  button.setAttribute("aria-label", place.label || `Place ${number}`)
  button.className = "group flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
  const face = document.createElement("span")
  face.className = "flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0e1116] font-sans text-sm font-semibold text-white shadow-md transition-transform duration-300 group-aria-pressed:scale-125 group-aria-pressed:bg-[#2467d4]"
  face.textContent = String(number)
  button.append(face)
  button.addEventListener("click", (event) => { event.stopPropagation(); onClick() })
  return button
}

/** Places to travel between: the map flies to each one, with what happened there beside it. */
export default function PlaceMap({ content }: ViewerProps) {
  const places = records(content.points)
    .map((point): Place => ({
      lat: readNumber(point.lat, NaN),
      lng: readNumber(point.lng, NaN),
      label: readString(point.label),
      description: readString(point.description),
      image: readString(point.image),
      alt: readString(point.alt),
      date: readString(point.date),
    }))
    .filter(({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng))
  const [index, setIndex] = useState(-1)
  const [failed, setFailed] = useState(false)
  const holder = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibre | null>(null)
  const markers = useRef<Marker[]>([])
  const key = JSON.stringify([content.points, content.lat, content.lng, content.zoom, content.route, content.mapLayer, content.territories ?? content.geojsonLayers])
  const placesRef = useRef(places)
  useEffect(() => { placesRef.current = places })

  useEffect(() => {
    let gone = false
    void import("maplibre-gl").then(({ default: maplibre }) => {
      if (gone || !holder.current) return
      const spots = placesRef.current
      const bounds = new maplibre.LngLatBounds()
      spots.forEach(({ lng, lat }) => bounds.extend([lng, lat]))
      const areas = records(content.territories ?? content.geojsonLayers).filter(({ geojson, visible }) => geojson && visible !== false)
      // Shapes set the view when there are no places to do it.
      if (spots.length === 0) {
        areas.forEach(({ geojson }) => {
          const shapes = readShapes(geojson)
          const box = shapes && shapeBounds(shapes)
          if (box) bounds.extend([box[0], box[1]]).extend([box[2], box[3]])
        })
      }
      const start = spots.length > 1 || !bounds.isEmpty() && spots.length === 0
        ? { bounds, fitBoundsOptions: { padding: 56, maxZoom: 13 } }
        : { center: [spots[0]?.lng ?? readNumber(content.lng, 10), spots[0]?.lat ?? readNumber(content.lat, 20)] as [number, number], zoom: readNumber(content.zoom, 5) }
      const view = new maplibre.Map({
        container: holder.current,
        style: STYLES[readString(content.mapLayer)] ?? STANDARD,
        attributionControl: { compact: true },
        // One finger or the wheel scrolls the lesson, two fingers move the map.
        cooperativeGestures: true,
        ...start,
      })
      map.current = view
      view.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right")
      let styled = false
      view.once("error", () => { if (!styled) view.setStyle(PLAIN) })
      view.on("style.load", () => {
        styled = true
        areas.forEach((area, order) => {
          const id = `area-${order}`
          view.addSource(id, { type: "geojson", data: area.geojson as GeoJSON.GeoJSON })
          view.addLayer({ id, type: "fill", source: id, filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": readString(area.color, "#2467d4"), "fill-opacity": readNumber(area.fillOpacity, 0.25) } })
          view.addLayer({ id: `${id}-edge`, type: "line", source: id, paint: { "line-color": readString(area.color, "#2467d4"), "line-width": readNumber(area.weight, 2) } })
          view.addLayer({ id: `${id}-sites`, type: "circle", source: id, filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": readString(area.color, "#2467d4"), "circle-radius": 6, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 } })
        })
        if (content.route === true && spots.length > 1) {
          view.addSource(ROUTE, { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: spots.map(({ lng, lat }) => [lng, lat]) } } })
          view.addLayer({ id: ROUTE, type: "line", source: ROUTE, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#2467d4", "line-width": 3, "line-dasharray": [0.1, 2] } })
        }
      })
      markers.current = spots.map((spot, order) =>
        new maplibre.Marker({ element: markerButton(order + 1, spot, () => setIndex(order)) }).setLngLat([spot.lng, spot.lat]).addTo(view))
    }).catch(() => { if (!gone) setFailed(true) })
    return () => {
      gone = true
      markers.current = []
      map.current?.remove()
      map.current = null
    }
    // The key covers every field of the content that this reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    markers.current.forEach((marker, order) => marker.getElement().setAttribute("aria-pressed", String(order === index)))
    const spot = placesRef.current[index]
    if (!spot || !map.current) return
    const zoom = Math.max(map.current.getZoom(), readNumber(content.zoom, 11))
    if (isReduced()) map.current.jumpTo({ center: [spot.lng, spot.lat], zoom })
    else map.current.flyTo({ center: [spot.lng, spot.lat], zoom, pitch: 40, speed: 0.9, curve: 1.5 })
  }, [content.zoom, index])

  const place = places[index]
  return (
    <div className="@container ink">
      <div className={places.length > 0 ? "@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_23rem]" : ""}>
        {failed ? (
          <ol className="space-y-1 px-5 py-6">{places.map((spot, order) => <li key={order} className="text-base">{order + 1}. {spot.label}</li>)}</ol>
        ) : <div ref={holder} role="region" aria-label={readString(content.title) || "Map"} className="relative h-[min(26rem,60dvh)] paper:h-[60dvh] w-full text-[#0e1116] @4xl:h-[36rem]" />}
        {places.length > 0 && (
          <div className="flex min-h-56 flex-col justify-between gap-5 border-border @4xl:h-[36rem] @4xl:overflow-y-auto @4xl:border-l">
            <div key={index} aria-live="polite" className="animate-fade-up">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {place?.image && <img src={place.image} alt={place.alt || place.label} className="aspect-[3/2] w-full object-cover" />}
              <div className="px-4 pt-5 @2xl:px-6">
                {place?.date && <p className="font-sans text-[15px] text-primary">{place.date}</p>}
                <p className="text-2xl font-semibold leading-tight">{place ? place.label : `${places.length} ${places.length === 1 ? "place" : "places"}`}</p>
                {!place && <p className="mt-2 text-base leading-relaxed text-muted-foreground">{places.map(({ label }) => label).filter(Boolean).join(", ")}</p>}
                {place?.description && <p className="mt-2.5 text-[17px] leading-relaxed text-muted-foreground">{place.description}</p>}
              </div>
            </div>
            <div className="px-4 pb-5 @2xl:px-6"><Stepper index={index} count={places.length} onChange={setIndex} noun="place" /></div>
          </div>
        )}
      </div>
      {readString(content.caption) && <p className="border-t border-border px-4 py-3.5 text-[15px] leading-relaxed @2xl:px-6">{readString(content.caption)}</p>}
    </div>
  )
}
