"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { ExternalLink, Pause, Play } from "lucide-react"
import { resolveModel3DAsset } from "@/lib/poly-pizza-models"
import { readString } from "@/lib/student-work/card-content"
import { DrawingBoundary, use3D } from "./scene-view"
import { useNearScreen } from "./use-near-screen"

const ModelCanvas = dynamic(() => import("./model-canvas"), { ssr: false })

/** A 3D object to turn around and look at closely. */
export function ModelView({ content }: { content: Record<string, unknown> }) {
  const { model, url, format } = resolveModel3DAsset(content)
  const [frame, near] = useNearScreen<HTMLDivElement>()
  const [turning, setTurning] = useState(content.autoRotate === true)
  const drawable = use3D() && (format === "glb" || format === "gltf")
  const title = readString(content.title).trim() || model?.title || "3D model"
  const caption = readString(content.caption).trim()
  const credit = readString(content.attribution).trim() || (model ? `${model.title} by ${model.creator}, ${model.license}` : "")
  const unavailable = (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
      <p className="text-base text-muted-foreground">This model can&apos;t be shown here.</p>
      <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-1.5 font-sans text-base font-medium text-primary underline-offset-4 hover:underline">
        Open the file <ExternalLink aria-hidden className="h-4 w-4" />
      </a>
    </div>
  )

  return (
    <figure>
      <div ref={frame} className="relative isolate h-[min(60dvh,24rem)] overflow-hidden rounded-2xl paper:-mx-4 paper:h-[68dvh]! paper:rounded-none paper:landscape:mx-[calc(-1*max(1rem,env(safe-area-inset-left,0px)))]! paper:landscape:h-dvh! paper:landscape:snap-start bg-surface sm:h-[28rem]">
        {drawable ? (
          <DrawingBoundary key={url} fallback={unavailable}>
            {near && <ModelCanvas url={url} view={readString(content.cameraPreset, "iso")} turning={turning} label={title} />}
            <button
              type="button"
              aria-label={turning ? "Stop turning" : "Turn the model"}
              onClick={() => setTurning(!turning)}
              className="absolute bottom-3 paper:landscape:bottom-20 right-3 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-background/90 shadow-sm transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-primary"
            >
              {turning ? <Pause aria-hidden className="h-5 w-5" /> : <Play aria-hidden className="h-5 w-5" />}
            </button>
          </DrawingBoundary>
        ) : unavailable}
      </div>
      {(caption || credit) && (
        <figcaption className="mt-2.5 space-y-1">
          {caption && <p className="text-[15px] leading-relaxed text-muted-foreground">{caption}</p>}
          {credit && <p className="text-[13px] leading-snug text-muted-foreground">{credit}</p>}
        </figcaption>
      )}
    </figure>
  )
}
