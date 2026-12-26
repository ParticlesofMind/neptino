import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

export const BAYS = 20
export const YARD_RADIUS = 10.5
export const OUTER_RADIUS = 14.6
const HALF_ANGLE = Math.PI / BAYS
const FLOORS = [0.6, 3.8, 6.8]
const EAVES = 9.7
const RIDGE = 12.4

type Corner = [number, number, number]

/** A point on the ring, seen from a bay that faces +z. side is -1 for its left edge and 1 for its right. */
const onRing = (radius: number, side: number, y: number): Corner => [Math.sin(HALF_ANGLE * side) * radius, y, Math.cos(HALF_ANGLE * side) * radius]

function box(width: number, height: number, depth: number, position: Corner, rotation: Corner = [0, 0, 0]) {
  return new BoxGeometry(width, height, depth).applyMatrix4(
    new Matrix4().compose(new Vector3(...position), new Quaternion().setFromEuler(new Euler(...rotation)), new Vector3(1, 1, 1)),
  )
}

/** A straight piece of timber from one point to another. */
function beam(from: Corner, to: Corner, thickness: number) {
  const start = new Vector3(...from)
  const end = new Vector3(...to)
  const direction = end.clone().sub(start)
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize())
  return new BoxGeometry(thickness, direction.length(), thickness).applyMatrix4(new Matrix4().compose(start.add(end).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)))
}

function quads(faces: [Corner, Corner, Corner, Corner][]) {
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  faces.forEach((face, at) => {
    face.forEach((corner) => positions.push(...corner))
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
    index.push(...[0, 1, 2, 0, 2, 3].map((corner) => corner + at * 4))
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

function slab(inner: number, outer: number, top: number, thickness: number) {
  const low = top - thickness
  const [a, b, c, d] = [onRing(inner, -1, top), onRing(inner, 1, top), onRing(outer, 1, top), onRing(outer, -1, top)]
  const [e, f, g, h] = [onRing(inner, -1, low), onRing(inner, 1, low), onRing(outer, 1, low), onRing(outer, -1, low)]
  return quads([[d, c, b, a], [e, f, g, h], [a, b, f, e], [c, d, h, g]])
}

const OAK = "#6f4e33"
const DARK_OAK = "#4a3222"
const BOARD = "#a98660"
const PLASTER = "#efe5d2"
const GOLD = "#c79a3e"
const RED = "#8e3b2f"

/** The colour goes into the shape, so that shapes of different colours can be drawn as one. */
function tinted(geometry: BufferGeometry, colour: string) {
  const { r, g, b } = new Color(colour)
  const count = geometry.getAttribute("position").count
  geometry.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3))
  return geometry
}

/** One of the twenty sides of the building: all its wood and plaster as one shape, and its roof. */
export function buildBay() {
  const timber: BufferGeometry[] = [
    beam(onRing(YARD_RADIUS, -1, 0), onRing(YARD_RADIUS, -1, EAVES), 0.3),
    beam(onRing(OUTER_RADIUS + 0.06, -1, 0), onRing(OUTER_RADIUS + 0.06, -1, EAVES), 0.34),
    beam(onRing(YARD_RADIUS, -1, EAVES), onRing(YARD_RADIUS, 1, EAVES), 0.3),
  ]
  const boards: BufferGeometry[] = []
  FLOORS.forEach((floor, level) => {
    const ceiling = FLOORS[level + 1] ?? EAVES
    boards.push(slab(YARD_RADIUS - 0.1, OUTER_RADIUS, floor, 0.22))
    for (const row of [0, 1]) boards.push(slab(YARD_RADIUS + 1.5 + row * 1.2, YARD_RADIUS + 2 + row * 1.2, floor + 0.45 + row * 0.4, 0.45 + row * 0.4))
    timber.push(
      beam(onRing(YARD_RADIUS, -1, floor), onRing(YARD_RADIUS, 1, floor), 0.3),
      beam(onRing(YARD_RADIUS, -1, floor + 1), onRing(YARD_RADIUS, 1, floor + 1), 0.13),
      beam(onRing(OUTER_RADIUS + 0.1, -1, ceiling - 0.1), onRing(OUTER_RADIUS + 0.1, 1, ceiling - 0.1), 0.26),
      beam(onRing(OUTER_RADIUS + 0.1, level % 2 ? -1 : 1, floor), onRing(OUTER_RADIUS + 0.1, 0, ceiling), 0.17),
      beam(onRing(OUTER_RADIUS + 0.1, level % 2 ? 1 : -1, floor), onRing(OUTER_RADIUS + 0.1, 0, ceiling), 0.17),
    )
    for (let post = 1; post < 8; post += 1) {
      const along = (post / 8) * 2 - 1
      const [x, , z] = onRing(YARD_RADIUS, along, 0)
      timber.push(box(0.08, 1, 0.08, [x, floor + 0.5, Math.max(z, Math.cos(HALF_ANGLE) * YARD_RADIUS)]))
    }
  })
  const plaster = quads([[onRing(OUTER_RADIUS, -1, 0), onRing(OUTER_RADIUS, 1, 0), onRing(OUTER_RADIUS, 1, EAVES), onRing(OUTER_RADIUS, -1, EAVES)]])
  const middle = (YARD_RADIUS + OUTER_RADIUS) / 2
  const thatch = quads([
    [onRing(middle, -1, RIDGE), onRing(middle, 1, RIDGE), onRing(YARD_RADIUS - 0.7, 1, EAVES - 0.15), onRing(YARD_RADIUS - 0.7, -1, EAVES - 0.15)],
    [onRing(OUTER_RADIUS + 0.8, -1, EAVES - 0.15), onRing(OUTER_RADIUS + 0.8, 1, EAVES - 0.15), onRing(middle, 1, RIDGE), onRing(middle, -1, RIDGE)],
  ])
  return { walls: merge([tinted(merge(timber), OAK), tinted(merge(boards), BOARD), tinted(plaster, PLASTER)]), thatch }
}

function merge(parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))
  parts.forEach((part) => part.dispose())
  return merged
}

/** The stage and the house behind it, as one shape for each kind of surface. */
export function buildStage() {
  const block = (size: Corner, at: Corner, colour: string) => tinted(box(...size, at), colour)
  const boxes: [Corner, Corner, string][] = [
    [[12.6, 1.5, 8.6], [0, 0.75, -5.1], BOARD],
    [[1.7, 0.03, 1.4], [0, 1.52, -4.6], DARK_OAK],
    [[1.5, 0.03, 1.2], [0, 1.535, -4.6], "#8b6a48"],
    // The wall in front of the tiring-house, with the balcony above.
    [[12, 7.1, 0.5], [0, 5.05, -9.5], PLASTER],
    [[12, 0.35, 0.7], [0, 5.05, -9.1], OAK],
    [[10.8, 2.3, 0.1], [0, 6.6, -9.22], "#2c211b"],
    [[11.4, 0.14, 0.2], [0, 6.15, -8.85], OAK],
    // The roof over the stage, and the hut on top of it.
    [[12, 0.4, 8], [0, 8.72, -5.4], OAK],
    [[12.1, 0.5, 0.12], [0, 8.72, -1.36], GOLD],
    [[4.4, 2.6, 3.4], [0, 11.8, -7.6], PLASTER],
    [[1.1, 1.2, 0.1], [0, 11.9, -5.86], DARK_OAK],
    [[0.12, 4.4, 0.12], [0, 16.2, -7.6], DARK_OAK],
  ]
  for (let plank = 0; plank < 17; plank += 1) boxes.push([[0.03, 0.02, 8.6], [-5.6 + plank * 0.7, 1.505, -5.1], OAK])
  for (let post = 0; post < 23; post += 1) boxes.push([[0.1, 1, 0.1], [-5.5 + post * 0.5, 5.7, -8.85], OAK])
  for (const x of [-5.6, -1.9, 1.9, 5.6]) boxes.push([[0.26, 3, 0.26], [x, 6.7, -8.95], RED])
  for (const door of [-3.9, 0, 3.9]) {
    boxes.push(
      [[2.1, 3, 0.2], [door, 3, -9.2], door === 0 ? RED : DARK_OAK],
      [[2.5, 0.25, 0.4], [door, 4.6, -9.15], GOLD],
      [[0.2, 3, 0.4], [door - 1.15, 3, -9.15], GOLD],
      [[0.2, 3, 0.4], [door + 1.15, 3, -9.15], GOLD],
    )
  }
  const pillars = [-3.9, 3.9].flatMap((x) => [
    tinted(new CylinderGeometry(0.3, 0.38, 7, 20).translate(x, 5, -2.9), RED),
    ...[0.25, 6.75].map((y) => tinted(new CylinderGeometry(0.55, 0.55, 0.5, 20).translate(x, 1.5 + y, -2.9), GOLD)),
  ])
  return {
    wood: merge(boxes.map((piece) => block(...piece))),
    pillars: merge(pillars),
    roofs: merge([buildGable(12, 9, 3).translate(0, 8.9, -5.4), buildGable(5, 4, 1.6).translate(0, 13.1, -7.6)]),
  }
}

/** A sloped roof with its ridge running from side to side. */
function buildGable(width: number, depth: number, height: number) {
  const [x, z] = [width / 2, depth / 2]
  return quads([
    [[-x, 0, z], [x, 0, z], [x, height, 0], [-x, height, 0]],
    [[x, 0, -z], [-x, 0, -z], [-x, height, 0], [x, height, 0]],
    [[x, 0, z], [x, 0, -z], [x, height, 0], [x, height, 0]],
    [[-x, 0, -z], [-x, 0, z], [-x, height, 0], [-x, height, 0]],
  ])
}

export function buildFlag() {
  const flag = new PlaneGeometry(2.6, 1.5, 24, 1)
  const position = flag.getAttribute("position")
  for (let at = 0; at < position.count; at += 1) {
    const along = position.getX(at) + 1.3
    position.setZ(at, Math.sin(along * 2.6) * 0.14 * along)
  }
  flag.computeVertexNormals()
  return flag
}

function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (context) draw(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** The painted sky under the stage roof: a sun, and stars in a regular pattern. */
export function paintHeavens() {
  return paint(1024, 640, (context) => {
    context.fillStyle = "#23407e"
    context.fillRect(0, 0, 1024, 640)
    context.strokeStyle = "#c79a3e"
    context.lineWidth = 14
    context.strokeRect(18, 18, 988, 604)
    context.fillStyle = "#e7c566"
    const star = (x: number, y: number, size: number, points: number) => {
      context.beginPath()
      for (let point = 0; point < points * 2; point += 1) {
        const radius = point % 2 ? size * 0.45 : size
        const angle = (point * Math.PI) / points
        context.lineTo(x + Math.sin(angle) * radius, y - Math.cos(angle) * radius)
      }
      context.fill()
    }
    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 11; column += 1) {
        const [x, y] = [88 + column * 85, 82 + row * 95]
        if (Math.hypot(x - 512, y - 320) > 130) star(x, y, 15, 5)
      }
    }
    star(512, 320, 108, 16)
    context.beginPath()
    context.arc(512, 320, 46, 0, Math.PI * 2)
    context.fill()
  })
}

export function paintThatch() {
  return paint(256, 256, (context) => {
    context.fillStyle = "#b99b63"
    context.fillRect(0, 0, 256, 256)
    const next = randomFrom(7)
    for (let straw = 0; straw < 1500; straw += 1) {
      context.fillStyle = ["#a3854f", "#c9ad76", "#93773f", "#d4bb88"][Math.floor(next() * 4)]
      context.fillRect(next() * 256, next() * 256, 1.5, 10 + next() * 26)
    }
  })
}

/** The same "random" numbers every time, so the building never changes between visits. */
function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

/** bay is the side of the building they sit in, or null for the yard. */
export type Spectator = { position: Corner; facing: number; height: number; colour: string; bay: number | null }

const CLOTHES = ["#5b4636", "#7a5c43", "#3f4a52", "#6d2f2b", "#8a7a5c", "#2f3d33", "#94805f", "#4d3a4f", "#a08a63"]

export function seatAudience(clearings: Corner[]): Spectator[] {
  const next = randomFrom(1599)
  const people: Spectator[] = []
  const add = (x: number, y: number, z: number, height: number, bay: number | null = null) => {
    if (clearings.some(([cx, cy, cz]) => Math.hypot(cx - x, cz - z) < 2.4 && Math.abs(cy - y) < 3)) return
    people.push({ position: [x, y, z], facing: Math.atan2(-x, -5 - z), height, colour: CLOTHES[Math.floor(next() * CLOTHES.length)], bay })
  }
  while (people.length < 170) {
    const [angle, radius] = [next() * Math.PI * 2, Math.sqrt(next()) * (YARD_RADIUS - 0.8)]
    const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius]
    const besideStage = Math.abs(x) < 6.7 && z < 0
    if (!besideStage && z > -6 && !people.some(({ position }) => Math.hypot(position[0] - x, position[2] - z) < 0.6)) add(x, 0, z, 0.93 + next() * 0.16)
  }
  for (const floor of FLOORS) {
    for (const row of [0, 1]) {
      for (let seat = 0; seat < 74; seat += 1) {
        const angle = (seat / 74) * Math.PI * 2 + next() * 0.03
        const radius = YARD_RADIUS + 1.75 + row * 1.2
        if (Math.cos(angle) > -0.55 && next() > 0.34) add(Math.sin(angle) * radius, floor + row * 0.4 + 0.12, Math.cos(angle) * radius, 0.78, Math.round((angle / (Math.PI * 2)) * BAYS) % BAYS)
      }
    }
  }
  return people
}
