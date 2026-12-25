"use client"

import { useState } from "react"
import Cropper from "react-easy-crop"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Segmented } from "@/components/ui/segmented"
import { cropImageToFile, type PixelArea } from "@/lib/crop-image"

const ASPECTS = [
  { value: "4:3", label: "4:3", ratio: 4 / 3 },
  { value: "16:9", label: "16:9", ratio: 16 / 9 },
  { value: "1:1", label: "1:1", ratio: 1 },
  { value: "3:4", label: "3:4", ratio: 3 / 4 },
] as const

type AspectValue = (typeof ASPECTS)[number]["value"]

export default function CoverCropDialog({
  src,
  fileName,
  onCancel,
  onCropped,
}: {
  src: string
  fileName: string
  onCancel: () => void
  onCropped: (file: File) => void
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [aspect, setAspect] = useState<AspectValue>("4:3")
  const [area, setArea] = useState<PixelArea | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const apply = async () => {
    if (!area) return
    setBusy(true)
    setError(null)
    try {
      onCropped(await cropImageToFile(src, area, fileName))
    } catch {
      setError("This image could not be cropped. Try another file.")
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onCancel}
      title="Crop cover image"
      footer={(
        <>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={() => void apply()} disabled={!area || busy}>Use image</Button>
        </>
      )}
    >
      <div className="relative h-[52dvh] min-h-64 w-full overflow-hidden rounded-xl bg-[#111]">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          maxZoom={4}
          aspect={ASPECTS.find((option) => option.value === aspect)?.ratio}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixels) => setArea(pixels)}
        />
      </div>
      <div className="grid gap-4 py-4 sm:grid-cols-2 sm:items-center">
        <Segmented label="Shape" value={aspect} options={ASPECTS} onChange={setAspect} />
        <label className="flex items-center gap-3 font-sans text-sm font-medium">
          Zoom
          <input
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="h-11 w-full accent-primary"
          />
        </label>
      </div>
      {error && <p role="alert" className="pb-2 font-sans text-sm text-destructive">{error}</p>}
    </Dialog>
  )
}
