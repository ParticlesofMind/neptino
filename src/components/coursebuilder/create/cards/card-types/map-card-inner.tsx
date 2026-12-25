"use client"

import { useMemo } from "react"
import {
  TILE_LAYERS,
  normalizeOverlayLayers,
  readPlaces,
  scoreToColor,
  type MapCell,
  type MapStyleName,
  type TerritoryLayer,
} from "../../sidebar/editors/map-editor-config"
import { LeafletMapView } from "./leaflet-map-view"
import { useSimulationTime } from "./simulation-time-context"

// ─── MapCardInner ──────────────────────────────────────────────────────────────

export default function MapCardInner({ content }: { content: Record<string, unknown> }) {
  const simulation = useSimulationTime()
  const lat = typeof content.lat === "number" ? content.lat : 20
  const lng = typeof content.lng === "number" ? content.lng : 10
  const zoom = typeof content.zoom === "number" ? content.zoom : 2
  const mapLayer =
    (typeof content.mapLayer === "string" ? content.mapLayer : "Standard") as MapStyleName
  const layers = useMemo(() => normalizeOverlayLayers(content.layers), [content.layers])
  const places = useMemo(() => readPlaces(content.points), [content.points])
  const cells = useMemo(() => (Array.isArray(content.cells) ? (content.cells as MapCell[]) : []), [content.cells])
  const territoryLayers = useMemo<TerritoryLayer[]>(() => (
    Array.isArray(content.territories)
      ? (content.territories as TerritoryLayer[])
      : Array.isArray(content.geojsonLayers)
        ? (content.geojsonLayers as TerritoryLayer[])
        : []
  ), [content.geojsonLayers, content.territories])

  const tile = TILE_LAYERS[mapLayer] ?? TILE_LAYERS.Standard
  const visibleTerritories = useMemo(() => {
    if (!simulation) return territoryLayers
    const timedTerritories = territoryLayers.filter((territory) => (
      typeof territory.startYear === "number" || typeof territory.endYear === "number"
    ))
    if (timedTerritories.length === 0) return territoryLayers

    const visible = timedTerritories.filter((territory) => {
      const startYear = territory.startYear ?? Number.NEGATIVE_INFINITY
      const endYear = territory.endYear ?? Number.POSITIVE_INFINITY
      return simulation.year >= startYear && simulation.year <= endYear
    })

    return visible.length > 0 ? visible : timedTerritories
  }, [simulation, territoryLayers])

  return (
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
      choroplethColor={scoreToColor}
      territories={visibleTerritories}
      fitToTerritories={visibleTerritories.length > 0}
      style={{ height: "100%", width: "100%", minHeight: 200 }}
    />
  )
}
