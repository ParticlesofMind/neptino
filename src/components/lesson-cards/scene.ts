import { readString } from "@/lib/student-work/card-content"
import { readRecords } from "./model"

type Point = [number, number, number]

/** Where a stop's marker sits, and where the visitor stands and looks when they choose it. In metres, stage at the back. */
export type Viewpoint = { name: string; marker: Point; camera: Point; target: Point; description: string }

export type SceneStop = { place: string; label: string; description: string }

export const OVERVIEW = { camera: [18, 21, 30] as Point, target: [0, 6, -1] as Point }

export const PLAYHOUSE_PLACES: Record<string, Viewpoint> = {
  yard: {
    name: "The yard",
    marker: [2.5, 2.6, 4],
    camera: [-1.5, 1.7, 8.4],
    target: [0, 3.6, -5],
    description: "People who paid the least stood here in the open air, close to the stage on three sides.",
  },
  stage: {
    name: "The stage",
    marker: [-3.2, 2.8, -2.6],
    camera: [-7, 6.5, 7],
    target: [0, 2.2, -5],
    description: "The stage reached out into the yard, so actors had people watching on three sides. They played in daylight with little scenery.",
  },
  trapdoor: {
    name: "The trapdoor",
    marker: [0, 2.1, -4.4],
    camera: [2.5, 6, 2],
    target: [0, 1.5, -4.6],
    description: "Ghosts and devils could rise through a door in the stage floor, from the space called hell.",
  },
  pillars: {
    name: "The pillars",
    marker: [3.9, 5, -2.9],
    camera: [-1.5, 3.4, 5.5],
    target: [3, 4.6, -3.6],
    description: "Two tall painted pillars held up the roof over the stage. Actors could hide behind them and listen.",
  },
  heavens: {
    name: "The heavens",
    marker: [0, 8, -4.4],
    camera: [0, 3, 1.4],
    target: [0, 7.6, -4.6],
    description: "The underside of the stage roof was painted like the sky. It sheltered the actors and their costly costumes.",
  },
  balcony: {
    name: "The balcony",
    marker: [0, 6.7, -8.8],
    camera: [2.5, 5.4, 1.5],
    target: [0, 5.8, -9],
    description: "This space above the doors could be a bedroom window, a city wall or a place for musicians.",
  },
  "tiring-house": {
    name: "The tiring-house",
    marker: [3.9, 3.8, -8.8],
    camera: [0.5, 3.2, 0.5],
    target: [2.6, 3.2, -9],
    description: "Actors changed costume, or attire, behind this wall, and came on through its doors.",
  },
  galleries: {
    name: "The galleries",
    marker: [11.2, 5.4, 4.6],
    camera: [9.6, 5.8, 7.4],
    target: [0, 3, -5],
    description: "For more money, people sat under cover on one of three levels.",
  },
  flag: {
    name: "The flag",
    marker: [0, 17.4, -7.6],
    camera: [11, 15, 14],
    target: [0, 13, -7],
    description: "A flag on the roof told the city that a play was on that day.",
  },
}

/** The teacher's stops, or every place with its own short text when the teacher chose none. */
export function readStops(content: Record<string, unknown>): SceneStop[] {
  const stops = readRecords(content.stops).flatMap((entry) => {
    const place = readString(entry.place)
    const viewpoint = Object.hasOwn(PLAYHOUSE_PLACES, place) ? PLAYHOUSE_PLACES[place] : null
    return viewpoint ? [{ place, label: readString(entry.label).trim() || viewpoint.name, description: readString(entry.description).trim() || viewpoint.description }] : []
  })
  if (stops.length > 0) return stops
  return Object.entries(PLAYHOUSE_PLACES).map(([place, { name, description }]) => ({ place, label: name, description }))
}
