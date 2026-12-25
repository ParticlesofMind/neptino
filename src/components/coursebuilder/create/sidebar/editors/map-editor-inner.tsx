"use client"

import { useMemo } from "react"
import { readRecords } from "@/components/lesson-cards/model"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { LeafletMapView } from "../../cards/card-types/leaflet-map-view"
import { EditorPreviewFrame } from "./editor-preview-frame"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import {
  TILE_LAYERS,
  normalizeOverlayLayers,
  readPlaces,
  scoreToColor,
  type MapCell,
  type MapStyleName,
  type TerritoryLayer,
} from "./map-editor-config"
import { PictureFields } from "./picture-fields"
import { StudioOptionsPanel, StudioPillGroup, StudioSection, StudioSelect, StudioTextarea, StudioToggle } from "./studio-primitives"
import type { MapEditorProps } from "./types"

const STARTING_VIEWS = [
  { label: "World", lat: 20, lng: 0, zoom: 2 },
  { label: "Europe", lat: 50, lng: 10, zoom: 4 },
  { label: "Africa", lat: 2, lng: 20, zoom: 3 },
  { label: "Asia", lat: 35, lng: 100, zoom: 3 },
  { label: "North America", lat: 42, lng: -98, zoom: 3 },
  { label: "South America", lat: -18, lng: -60, zoom: 3 },
  { label: "Oceania", lat: -24, lng: 145, zoom: 3 },
]

export function MapEditorInner({ content, onChange }: MapEditorProps) {
  const lat = readNumber(content.lat, 20)
  const lng = readNumber(content.lng, 0)
  const zoom = readNumber(content.zoom, 2)
  const mapLayer = (readString(content.mapLayer) in TILE_LAYERS ? content.mapLayer : "Standard") as MapStyleName
  const layers = useMemo(() => normalizeOverlayLayers(content.layers), [content.layers])
  const points = readRecords(content.points)
  const places = useMemo(() => readPlaces(content.points), [content.points])
  const cells = useMemo(() => (Array.isArray(content.cells) ? (content.cells as MapCell[]) : []), [content.cells])
  const territories = useMemo(() => {
    const areas = Array.isArray(content.territories) ? content.territories : content.geojsonLayers
    return Array.isArray(areas) ? (areas as TerritoryLayer[]) : []
  }, [content.territories, content.geojsonLayers])
  const tile = TILE_LAYERS[mapLayer]

  function show(view: { lat: number; lng: number; zoom: number }) {
    onChange("lat", view.lat)
    onChange("lng", view.lng)
    onChange("zoom", view.zoom)
  }

  return (
    <EditorSplitLayout
      preview={(
        <div className="flex h-full min-h-0 items-center justify-center px-3 py-4 md:px-4">
          <EditorPreviewFrame cardType="map" title={readString(content.title)} onTitleChange={(title) => onChange("title", title)} className="w-full" bodyClassName="overflow-hidden">
            <div className="h-[min(60dvh,26rem)] overflow-hidden bg-muted">
              <LeafletMapView
                lat={lat}
                lng={lng}
                zoom={zoom}
                tileUrl={tile.url}
                tileAttribution={tile.attribution}
                layers={layers}
                points={places}
                route={content.route === true}
                cells={cells}
                territories={territories}
                fitToTerritories={territories.length > 0}
                interactive
                choroplethColor={scoreToColor}
                onPick={(pickedLat, pickedLng) => onChange("points", [...points, { label: "", lat: pickedLat, lng: pickedLng, description: "" }])}
                onViewportChange={(nextLat, nextLng, nextZoom) => show({ lat: nextLat, lng: nextLng, zoom: nextZoom })}
                style={{ height: "100%", width: "100%" }}
              />
            </div>
            <p className="px-4 py-3 font-sans text-sm text-muted-foreground">Tap the map to add a place. Students first see the part of the map shown here.</p>
          </EditorPreviewFrame>
        </div>
      )}
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Map">
            <StudioPillGroup
              label="Go to"
              value=""
              options={STARTING_VIEWS.map(({ label }) => ({ value: label, label }))}
              onChange={(label) => {
                const view = STARTING_VIEWS.find((entry) => entry.label === label)
                if (view) show(view)
              }}
            />
            <StudioSelect label="Style" value={mapLayer} onChange={(event) => onChange("mapLayer", event.target.value)}>
              {Object.keys(TILE_LAYERS).map((style) => <option key={style} value={style}>{style}</option>)}
            </StudioSelect>
          </StudioSection>
          <StudioSection label="Places" noBorder>
            <StudioToggle label="Join the places with a line" description="For a journey or a route, in this order." checked={content.route === true} onChange={(route) => onChange("route", route)} />
            <ItemList
              noun="place"
              items={points}
              onChange={(next) => onChange("points", next)}
              create={() => ({ label: "", lat, lng, description: "" })}
              empty="Tap the map, or add a place in the middle of it."
            >
              {(place, update) => (
                <>
                  <Field label="Name"><Input value={readString(place.label)} onChange={(event) => update({ label: event.target.value })} /></Field>
                  <Field label="Date" optional><Input value={readString(place.date)} onChange={(event) => update({ date: event.target.value })} /></Field>
                  <StudioTextarea label="What happened here" value={readString(place.description)} onChange={(event) => update({ description: event.target.value })} />
                  <PictureFields item={place} update={update} />
                  <Button variant="outline" onClick={() => update({ lat, lng })}>Move to the middle of the map</Button>
                </>
              )}
            </ItemList>
          </StudioSection>
        </StudioOptionsPanel>
      )}
    />
  )
}
