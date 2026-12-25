"use client"

import { Suspense, useMemo } from "react"
import { Canvas } from "@react-three/fiber"
import { Bounds, Center, Environment, Html, Lightformer, OrbitControls, useGLTF } from "@react-three/drei"

const DIRECTIONS: Record<string, [number, number, number]> = {
  front: [0, 0.6, 6],
  side: [6, 0.6, 0],
  top: [0, 8, 0.01],
  iso: [4, 3.2, 4],
}

function Asset({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const copy = useMemo(() => scene.clone(true), [scene])
  return <Center><primitive object={copy} /></Center>
}

export default function ModelCanvas({ url, view, turning, label }: { url: string; view: string; turning: boolean; label: string }) {
  return (
    <Canvas
      key={view}
      dpr={[1, 2]}
      frameloop={turning ? "always" : "demand"}
      camera={{ position: DIRECTIONS[view] ?? DIRECTIONS.iso, fov: 40 }}
      // A finger still scrolls the page up and down over the model. The controls ask for every touch, so this has to win.
      className="**:touch-pan-y! touch-pan-y!"
      role="img"
      aria-label={label}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={1.6} />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 5, 2]} scale={[8, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} position={[-5, 1, 2]} scale={[4, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} position={[5, 1, -2]} scale={[4, 6, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
      <Suspense fallback={<Html center><p className="whitespace-nowrap font-sans text-base text-muted-foreground">Loading the model…</p></Html>}>
        <Bounds fit clip observe margin={1.25}><Asset url={url} /></Bounds>
      </Suspense>
      <OrbitControls makeDefault enablePan={false} autoRotate={turning} autoRotateSpeed={1.4} />
    </Canvas>
  )
}
