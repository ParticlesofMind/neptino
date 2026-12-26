"use client"

import { Suspense, useEffect, useMemo, useRef, type Ref, useImperativeHandle } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Html, OrbitControls } from "@react-three/drei"
import { Color, DoubleSide, Matrix4, Quaternion, Spherical, Vector3, type InstancedMesh, type PerspectiveCamera, type Texture } from "three"
import type { OrbitControls as Controls } from "three-stdlib"
import { BAYS, OUTER_RADIUS, YARD_RADIUS, buildBay, buildFlag, buildStage, paintHeavens, paintThatch, seatAudience } from "./playhouse-geometry"
import { OVERVIEW, PLAYHOUSE_PLACES, type SceneStop } from "./scene"

export type SceneHandle = { turn: (degrees: number) => void; zoom: (factor: number) => void }

const TRAVEL_SECONDS = 1.3

const UP = new Vector3(0, 1, 0)
const ONE = new Vector3(1, 1, 1)
const SKIN = ["#e2b994", "#c99873", "#d8ab86"]
// Everyone wore something on their head: a cap, a coif or a hat.
const HATS = ["#3a2f28", "#e9e2d3", "#54402f", "#6b2d2a", "#2d3440"]

/** Which sides of the building are open, as one number with a bit for each. */
function openBays(x: number, z: number) {
  if (Math.hypot(x, z) <= OUTER_RADIUS + 0.5) return 0
  const towards = Math.atan2(x, z)
  let open = 0
  for (let bay = 0; bay < BAYS; bay += 1) {
    const apart = Math.abs(((bay / BAYS) * Math.PI * 2 - towards + Math.PI * 5) % (Math.PI * 2) - Math.PI)
    if (apart <= 0.95) open |= 1 << bay
  }
  return open
}

/**
 * The twenty sides and everyone in them. Each kind of shape is drawn once for all its copies,
 * and nothing is worked out again until another side opens.
 */
function Building({ thatch }: { thatch: Texture }) {
  const bay = useMemo(() => buildBay(), [])
  const people = useMemo(() => seatAudience(Object.values(PLAYHOUSE_PLACES).map(({ camera }) => camera)), [])
  const walls = useRef<InstancedMesh>(null)
  const roof = useRef<InstancedMesh>(null)
  const bodies = useRef<InstancedMesh>(null)
  const heads = useRef<InstancedMesh>(null)
  const hats = useRef<InstancedMesh>(null)
  const shown = useRef(-1)
  useEffect(() => () => Object.values(bay).forEach((geometry) => geometry.dispose()), [bay])

  // From outside, the sides nearest the visitor open up so they can always see in.
  useFrame(({ camera, gl }) => {
    const open = openBays(camera.position.x, camera.position.z)
    if (open === shown.current) return
    shown.current = open
    const isOpen = (side: number | null) => side !== null && Boolean(open & (1 << side))
    const [place, turn, at, size, tint] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Color()]

    const sides = Array.from({ length: BAYS }, (_, side) => side).filter((side) => !isOpen(side))
    sides.forEach((side, index) => {
      place.compose(at.set(0, 0, 0), turn.setFromAxisAngle(UP, (side / BAYS) * Math.PI * 2), ONE)
      walls.current?.setMatrixAt(index, place)
      roof.current?.setMatrixAt(index, place)
    })

    let count = 0
    people.forEach(({ position: [x, y, z], facing, height, colour, bay: side }, person) => {
      if (isOpen(side)) return
      turn.setFromAxisAngle(UP, facing)
      const put = (mesh: InstancedMesh | null, up: number, shape: Vector3, paint: string) => {
        mesh?.setMatrixAt(count, place.compose(at.set(x, y + up, z), turn, shape))
        mesh?.setColorAt(count, tint.set(paint))
      }
      put(bodies.current, 0.72 * height, size.set(1, height, 0.72), colour)
      put(heads.current, 1.56 * height, size.set(1, 1.12, 1), SKIN[person % SKIN.length])
      put(hats.current, 1.56 * height + 0.1, ONE, HATS[person % HATS.length])
      count += 1
    })

    for (const [mesh, copies] of [[walls.current, sides.length], [roof.current, sides.length], [bodies.current, count], [heads.current, count], [hats.current, count]] as const) {
      if (!mesh) continue
      mesh.count = copies
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    // The light never moves, so the shadows only change with the building.
    gl.shadowMap.needsUpdate = true
  })

  // The copies stand all around the visitor, so there is nothing to gain from checking whether they are in view.
  return (
    <>
      <instancedMesh ref={walls} args={[bay.walls, undefined, BAYS]} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.9} side={DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={roof} args={[bay.thatch, undefined, BAYS]} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={thatch} roughness={1} side={DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={bodies} args={[undefined, undefined, people.length]} castShadow receiveShadow frustumCulled={false}>
        <capsuleGeometry args={[0.24, 0.9, 3, 10]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, people.length]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.14, 10, 8]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={hats} args={[undefined, undefined, people.length]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.13, 0.19, 0.13, 10]} />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
    </>
  )
}

function Stage({ thatch }: { thatch: Texture }) {
  const stage = useMemo(() => buildStage(), [])
  const heavens = useMemo(() => paintHeavens(), [])
  const flag = useMemo(() => buildFlag(), [])
  useEffect(() => () => [...Object.values(stage), heavens, flag].forEach((made) => made.dispose()), [stage, heavens, flag])

  return (
    <>
      <mesh geometry={stage.wood} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.85} /></mesh>
      <mesh geometry={stage.pillars} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.43} metalness={0.1} /></mesh>
      <mesh geometry={stage.roofs} castShadow receiveShadow><meshStandardMaterial map={thatch} side={DoubleSide} roughness={1} /></mesh>
      {/* The painted heavens, under the roof over the stage */}
      <mesh position={[0, 8.5, -5.4]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[11.6, 7.6]} />
        <meshStandardMaterial map={heavens} emissiveMap={heavens} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.8} />
      </mesh>
      <mesh geometry={flag} position={[1.35, 17.5, -7.6]} castShadow><meshStandardMaterial color="#b8322a" side={DoubleSide} roughness={0.8} /></mesh>
    </>
  )
}

function Playhouse() {
  const thatch = useMemo(() => paintThatch(), [])
  useEffect(() => () => thatch.dispose(), [thatch])
  return (
    <>
      <Building thatch={thatch} />
      <Stage thatch={thatch} />
    </>
  )
}

/** Moves the visitor smoothly to a stop, and answers the buttons under the scene. */
function Visitor({ place, handle }: { place: string | null; handle: Ref<SceneHandle> }) {
  const controls = useRef<Controls>(null)
  const get = useThree((state) => state.get)
  const invalidate = useThree((state) => state.invalidate)
  const journey = useRef<{ fromCamera: Vector3; toCamera: Vector3; fromTarget: Vector3; toTarget: Vector3; done: number } | null>(null)

  function travel(toCamera: Vector3, toTarget: Vector3) {
    if (!controls.current) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    journey.current = { fromCamera: get().camera.position.clone(), toCamera, fromTarget: controls.current.target.clone(), toTarget, done: still ? 1 : 0 }
    invalidate()
  }

  useEffect(() => {
    const view = place ? PLAYHOUSE_PLACES[place] : OVERVIEW
    // On a tall, narrow screen the whole building only fits from further away.
    const { aspect } = get().camera as PerspectiveCamera
    const target = new Vector3(...view.target)
    const camera = new Vector3(...view.camera)
    if (!place && aspect < 1.3) camera.sub(target).multiplyScalar(Math.min(1.7, 1.3 / aspect)).add(target)
    travel(camera, target)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- travels when the stop changes, not on every render
  }, [place])

  useImperativeHandle(handle, () => {
    const around = (change: (offset: Spherical) => void) => {
      if (!controls.current) return
      const target = controls.current.target.clone()
      const from = journey.current?.toCamera ?? get().camera.position
      const offset = new Spherical().setFromVector3(from.clone().sub(target))
      change(offset)
      travel(new Vector3().setFromSpherical(offset).add(target), target)
    }
    return {
      turn: (degrees) => around((offset) => { offset.theta += (degrees * Math.PI) / 180 }),
      zoom: (factor) => around((offset) => { offset.radius = Math.min(60, Math.max(3, offset.radius * factor)) }),
    }
  })

  useFrame(({ camera }, delta) => {
    const trip = journey.current
    if (!trip || !controls.current) return
    trip.done = Math.min(1, trip.done + Math.min(delta, 0.05) / TRAVEL_SECONDS)
    const eased = trip.done * trip.done * (3 - 2 * trip.done)
    camera.position.lerpVectors(trip.fromCamera, trip.toCamera, eased)
    controls.current.target.lerpVectors(trip.fromTarget, trip.toTarget, eased)
    controls.current.update()
    if (trip.done === 1) journey.current = null
    else invalidate()
  })

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableDamping={false}
      enableZoom
      minDistance={3}
      maxDistance={60}
      maxPolarAngle={place ? Math.PI * 0.8 : Math.PI * 0.48}
      onStart={() => { journey.current = null }}
    />
  )
}

export default function PlayhouseScene({ stops, active, onChoose, handle, label }: {
  stops: SceneStop[]
  active: number | null
  onChoose: (index: number) => void
  handle: Ref<SceneHandle>
  label: string
}) {
  const place = active === null ? null : stops[active]?.place ?? null
  return (
    <Canvas
      shadows="soft"
      onCreated={({ gl }) => { gl.shadowMap.autoUpdate = false }}
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: OVERVIEW.camera, fov: 42, near: 0.1, far: 160 }}
      // A finger can still scroll the page up and down over the scene, and turns the building sideways.
      // The controls ask for every touch, so this has to win.
      className="**:touch-pan-y! touch-pan-y!"
      aria-label={label}
      role="img"
    >
      {/* No sky of its own: the model stands on the paper, whatever the light. */}
      <hemisphereLight args={["#f4f7ff", "#b79a74", 2.5]} />
      <directionalLight
        position={[16, 30, 14]}
        intensity={2.6}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-far={80}
      />
      <Suspense fallback={null}>
        {/* The ground is the paper itself; this plane only catches the building's shadow. */}
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[90, 48]} />
          <shadowMaterial opacity={0.18} transparent />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow>
          <circleGeometry args={[YARD_RADIUS + 0.6, 40]} />
          <meshStandardMaterial color="#b59c77" roughness={1} />
        </mesh>
        <Playhouse />
        {stops.map((stop, index) => index !== active && (
          <Html key={`${stop.place}-${index}`} position={PLAYHOUSE_PLACES[stop.place].marker} center zIndexRange={[20, 0]}>
            <button
              type="button"
              aria-label={stop.label}
              onClick={() => onChoose(index)}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary font-sans text-[13px] font-semibold text-background shadow-md">{index + 1}</span>
            </button>
          </Html>
        ))}
      </Suspense>
      <Visitor place={place} handle={handle} />
    </Canvas>
  )
}
