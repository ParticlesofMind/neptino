/** Shapes for a map, as GeoJSON from a teacher's file. */

import type { FeatureCollection, Geometry, Position } from "geojson"

const GEOMETRIES = new Set(["Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon", "GeometryCollection"])

function eachPosition(geometry: Geometry | null, visit: (position: Position) => void) {
  if (!geometry) return
  if (geometry.type === "GeometryCollection") return geometry.geometries.forEach((part) => eachPosition(part, visit))
  const walk = (value: unknown): void => {
    if (!Array.isArray(value)) return
    if (typeof value[0] === "number") visit(value as Position)
    else value.forEach(walk)
  }
  walk(geometry.coordinates)
}

/** West, south, east and north, or null when there is nothing on the globe to show. */
export function shapeBounds(shapes: FeatureCollection): [number, number, number, number] | null {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  let isValid = true
  shapes.features.forEach(({ geometry }) => eachPosition(geometry, ([lng, lat]) => {
    if (typeof lng !== "number" || typeof lat !== "number" || Math.abs(lng) > 180 || Math.abs(lat) > 90) { isValid = false; return }
    box[0] = Math.min(box[0], lng); box[1] = Math.min(box[1], lat)
    box[2] = Math.max(box[2], lng); box[3] = Math.max(box[3], lat)
  }))
  return isValid && Number.isFinite(box[0]) ? box : null
}

/** Accepts a collection, one feature, or a bare shape. Null when it can't be drawn. */
export function readShapes(value: unknown): FeatureCollection | null {
  let raw = value
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw) } catch { return null }
  }
  if (typeof raw !== "object" || raw === null) return null
  const { type, features } = raw as { type?: string; features?: unknown }
  const list = type === "FeatureCollection" && Array.isArray(features)
    ? features
    : type === "Feature" ? [raw] : GEOMETRIES.has(type ?? "") ? [{ type: "Feature", properties: {}, geometry: raw }] : []
  const drawn = list.filter((feature) => GEOMETRIES.has((feature as { geometry?: { type?: string } } | null)?.geometry?.type ?? ""))
  const shapes = { type: "FeatureCollection", features: drawn } as FeatureCollection
  return shapeBounds(shapes) ? shapes : null
}
