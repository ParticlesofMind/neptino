"use client"

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type Ref, useImperativeHandle } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Html, OrbitControls } from "@react-three/drei"
import { Color, DoubleSide, Matrix4, Quaternion, Spherical, Vector3, type Group, type InstancedMesh, type PerspectiveCamera } from "three"
import type { OrbitControls as Controls } from "three-stdlib"
import { BAYS, OUTER_RADIUS, YARD_RADIUS, buildBay, buildFlag, buildGable, paintHeavens, paintThatch, seatAudience, type Spectator } from "./playhouse-geometry"
import { OVERVIEW, PLAYHOUSE_PLACES, type SceneStop } from "./scene"

export type SceneHandle = { turn: (degrees: number) => void; zoom: (factor: number) => void }

const OAK = "#6f4e33"
const DARK_OAK = "#4a3222"
const BOARD = "#a98660"
const PLASTER = "#efe5d2"
const GOLD = "#c79a3e"
const RED = "#8e3b2f"
const TRAVEL_SECONDS = 1.3

function Building() {
  const bay = useMemo(() => buildBay(), [])
  const thatch = useMemo(() => paintThatch(), [])
  const people = useMemo(() => seatAudience(Object.values(PLAYHOUSE_PLACES).map(({ camera }) => camera)), [])
  const bays = useRef<(Group | null)[]>([])
  useEffect(() => () => {
    Object.values(bay).forEach((geometry) => geometry.dispose())
    thatch.dispose()
  }, [bay, thatch])

  // From outside, the sides nearest the visitor open up so they can always see in.
  useFrame(({ camera }) => {
    const { x, z } = camera.position
    const outside = Math.hypot(x, z) > OUTER_RADIUS + 0.5
    const towards = Math.atan2(x, z)
    bays.current.forEach((group, index) => {
      if (!group) return
      const apart = Math.abs(((index / BAYS) * Math.PI * 2 - towards + Math.PI * 5) % (Math.PI * 2) - Math.PI)
      group.visible = !outside || apart > 0.95
    })
  })

  return (
    <>
      <People people={people.filter((person) => person.bay === null)} />
      {Array.from({ length: BAYS }, (_, index) => (
        <group key={index} ref={(group) => { bays.current[index] = group }}>
          <group rotation-y={(index / BAYS) * Math.PI * 2}>
            <mesh geometry={bay.timber} castShadow receiveShadow><meshStandardMaterial color={OAK} roughness={0.85} /></mesh>
            <mesh geometry={bay.boards} castShadow receiveShadow><meshStandardMaterial color={BOARD} roughness={0.9} side={DoubleSide} /></mesh>
            <mesh geometry={bay.plaster} receiveShadow><meshStandardMaterial color={PLASTER} roughness={1} side={DoubleSide} /></mesh>
            <mesh geometry={bay.thatch} castShadow receiveShadow><meshStandardMaterial map={thatch} roughness={1} side={DoubleSide} /></mesh>
          </group>
          <People people={people.filter((person) => person.bay === index)} />
        </group>
      ))}
    </>
  )
}

function Box({ size, at, colour }: { size: [number, number, number]; at: [number, number, number]; colour: string }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={colour} roughness={0.85} />
    </mesh>
  )
}

function Pillar({ x }: { x: number }) {
  return (
    <group position={[x, 1.5, -2.9]}>
      <mesh position-y={3.5} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.38, 7, 20]} />
        <meshStandardMaterial color={RED} roughness={0.45} />
      </mesh>
      {[0.25, 6.75].map((y) => (
        <mesh key={y} position-y={y} castShadow>
          <cylinderGeometry args={[0.55, 0.55, 0.5, 20]} />
          <meshStandardMaterial color={GOLD} roughness={0.4} metalness={0.25} />
        </mesh>
      ))}
    </group>
  )
}

function Stage() {
  const heavens = useMemo(() => paintHeavens(), [])
  const thatch = useMemo(() => paintThatch(), [])
  const roof = useMemo(() => buildGable(12, 9, 3), [])
  const hutRoof = useMemo(() => buildGable(5, 4, 1.6), [])
  const flag = useMemo(() => buildFlag(), [])
  useEffect(() => () => [heavens, thatch, roof, hutRoof, flag].forEach((made) => made.dispose()), [heavens, thatch, roof, hutRoof, flag])

  return (
    <group>
      <Box size={[12.6, 1.5, 8.6]} at={[0, 0.75, -5.1]} colour={BOARD} />
      {Array.from({ length: 17 }, (_, index) => <Box key={index} size={[0.03, 0.02, 8.6]} at={[-5.6 + index * 0.7, 1.505, -5.1]} colour={OAK} />)}
      <Box size={[1.7, 0.03, 1.4]} at={[0, 1.52, -4.6]} colour={DARK_OAK} />
      <Box size={[1.5, 0.03, 1.2]} at={[0, 1.535, -4.6]} colour="#8b6a48" />
      <Pillar x={-3.9} />
      <Pillar x={3.9} />

      {/* The wall in front of the tiring-house, with its doors and the balcony above */}
      <Box size={[12, 7.1, 0.5]} at={[0, 5.05, -9.5]} colour={PLASTER} />
      {[-3.9, 0, 3.9].map((x) => (
        <group key={x}>
          <Box size={[2.1, 3, 0.2]} at={[x, 3, -9.2]} colour={x === 0 ? RED : DARK_OAK} />
          <Box size={[2.5, 0.25, 0.4]} at={[x, 4.6, -9.15]} colour={GOLD} />
          <Box size={[0.2, 3, 0.4]} at={[x - 1.15, 3, -9.15]} colour={GOLD} />
          <Box size={[0.2, 3, 0.4]} at={[x + 1.15, 3, -9.15]} colour={GOLD} />
        </group>
      ))}
      <Box size={[12, 0.35, 0.7]} at={[0, 5.05, -9.1]} colour={OAK} />
      <Box size={[10.8, 2.3, 0.1]} at={[0, 6.6, -9.22]} colour="#2c211b" />
      <Box size={[11.4, 0.14, 0.2]} at={[0, 6.15, -8.85]} colour={OAK} />
      {Array.from({ length: 23 }, (_, index) => <Box key={index} size={[0.1, 1, 0.1]} at={[-5.5 + index * 0.5, 5.7, -8.85]} colour={OAK} />)}
      {[-5.6, -1.9, 1.9, 5.6].map((x) => <Box key={x} size={[0.26, 3, 0.26]} at={[x, 6.7, -8.95]} colour={RED} />)}

      {/* The roof over the stage, with the painted heavens underneath */}
      <Box size={[12, 0.4, 8]} at={[0, 8.72, -5.4]} colour={OAK} />
      <mesh position={[0, 8.5, -5.4]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[11.6, 7.6]} />
        <meshStandardMaterial map={heavens} emissiveMap={heavens} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.8} />
      </mesh>
      <Box size={[12.1, 0.5, 0.12]} at={[0, 8.72, -1.36]} colour={GOLD} />
      <mesh geometry={roof} position={[0, 8.9, -5.4]} castShadow receiveShadow><meshStandardMaterial map={thatch} side={DoubleSide} roughness={1} /></mesh>
      <Box size={[4.4, 2.6, 3.4]} at={[0, 11.8, -7.6]} colour={PLASTER} />
      <Box size={[1.1, 1.2, 0.1]} at={[0, 11.9, -5.86]} colour={DARK_OAK} />
      <mesh geometry={hutRoof} position={[0, 13.1, -7.6]} castShadow><meshStandardMaterial map={thatch} side={DoubleSide} roughness={1} /></mesh>
      <Box size={[0.12, 4.4, 0.12]} at={[0, 16.2, -7.6]} colour={DARK_OAK} />
      <mesh geometry={flag} position={[1.35, 17.5, -7.6]} castShadow><meshStandardMaterial color="#b8322a" side={DoubleSide} roughness={0.8} /></mesh>
    </group>
  )
}

const UP = new Vector3(0, 1, 0)

function People({ people }: { people: Spectator[] }) {
  const bodies = useRef<InstancedMesh>(null)
  const heads = useRef<InstancedMesh>(null)
  const caps = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const place = new Matrix4()
    const turn = new Quaternion()
    const put = (mesh: InstancedMesh | null, index: number, at: Vector3, size: Vector3, colour: string) => {
      mesh?.setMatrixAt(index, place.compose(at, turn, size))
      mesh?.setColorAt(index, new Color(colour))
    }
    people.forEach(({ position: [x, y, z], facing, height, colour }, index) => {
      turn.setFromAxisAngle(UP, facing)
      put(bodies.current, index, new Vector3(x, y + 0.72 * height, z), new Vector3(1, height, 0.72), colour)
      put(heads.current, index, new Vector3(x, y + 1.56 * height, z), new Vector3(1, 1.12, 1), ["#e2b994", "#c99873", "#d8ab86"][index % 3])
      // Everyone wore something on their head: a cap, a coif or a hat.
      put(caps.current, index, new Vector3(x, y + 1.56 * height + 0.085, z), new Vector3(1, 1, 1), ["#3a2f28", "#e9e2d3", "#54402f", "#6b2d2a", "#2d3440"][index % 5])
    })
    for (const mesh of [bodies.current, heads.current, caps.current]) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [people])
  if (people.length === 0) return null
  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, people.length]} castShadow receiveShadow>
        <capsuleGeometry args={[0.24, 0.9, 4, 14]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, people.length]} castShadow>
        <sphereGeometry args={[0.14, 14, 12]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={caps} args={[undefined, undefined, people.length]} castShadow>
        <cylinderGeometry args={[0.13, 0.19, 0.13, 14]} />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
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
        <Building />
        <Stage />
        {stops.map((stop, index) => index !== active && (
          <Html key={`${stop.place}-${index}`} position={PLAYHOUSE_PLACES[stop.place].marker} center zIndexRange={[20, 0]}>
            <button
              type="button"
              aria-label={stop.label}
              onClick={() => onChoose(index)}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-primary font-sans text-[13px] font-semibold text-white shadow-md">{index + 1}</span>
            </button>
          </Html>
        ))}
      </Suspense>
      <Visitor place={place} handle={handle} />
    </Canvas>
  )
}
