// Leaflet-based map editor configuration.
// Replaces the former maplibre-gl StyleSpecification approach.

import type { Feature, FeatureCollection, Geometry } from "geojson"

export type OverlayLayer = "Labels" | "Choropleth" | "Points" | "Territories"
export type MapStyleName = "Standard" | "Topographic" | "Dark"

export interface TileLayerConfig {
  url: string
  attribution: string
}

export const TILE_LAYERS: Record<MapStyleName, TileLayerConfig> = {
  Standard: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  Topographic: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors &copy; OpenTopoMap",
  },
  Dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
  },
}

const OVERLAY_ALIASES: Record<string, OverlayLayer> = {
  label: "Labels",
  labels: "Labels",
  "city label": "Labels",
  "city labels": "Labels",
  choropleth: "Choropleth",
  point: "Points",
  points: "Points",
  marker: "Points",
  markers: "Points",
  territory: "Territories",
  territories: "Territories",
  boundary: "Territories",
  boundaries: "Territories",
  polygon: "Territories",
  polygons: "Territories",
}

export function normalizeOverlayLayer(value: string): OverlayLayer | null {
  const normalized = value.trim().toLowerCase()
  if (!normalized) return null
  return OVERLAY_ALIASES[normalized] ?? null
}

export function normalizeOverlayLayers(raw: unknown): OverlayLayer[] {
  const values = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(",")
      : []

  const layers = values
    .filter((value): value is string => typeof value === "string")
    .map((value) => normalizeOverlayLayer(value))
    .filter((value): value is OverlayLayer => value !== null)

  return [...new Set(layers)]
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export interface MapPlace {
  lat: number
  lng: number
  label: string
}

/** The places a teacher or the Atlas put on the map. Entries without a position are left out. */
export function readPlaces(raw: unknown): MapPlace[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => {
    const { lat, lng, label } = (entry ?? {}) as Record<string, unknown>
    if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) return []
    return [{ lat, lng, label: typeof label === "string" ? label : "" }]
  })
}

export interface MapCell {
  /** [minLat, minLng, maxLat, maxLng] */
  id: number
  bounds: [number, number, number, number]
  score: number
}

export type TerritoryGeoJson =
  | Geometry
  | Feature<Geometry, Record<string, unknown>>
  | FeatureCollection<Geometry, Record<string, unknown>>

export interface TerritoryLayer {
  id: string
  label: string
  color: string
  geojson: TerritoryGeoJson
  fillOpacity?: number
  opacity?: number
  weight?: number
  dateRange?: string
  startYear?: number
  endYear?: number
  confidence?: number
  certainty?: "source-backed" | "review-needed" | "schematic"
  source?: string
  sourceUrl?: string
}

/** Light to dark blue, for a score from 0 to 1. */
export function scoreToColor(score: number): string {
  const [low, high] = [[219, 232, 246], [28, 79, 159]]
  return `rgb(${low.map((channel, index) => Math.round(channel + (high[index] - channel) * score)).join(",")})`
}
