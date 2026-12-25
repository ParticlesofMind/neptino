"use client"

import { useState } from "react"
import Cropper, { type Area } from "react-easy-crop"
import { Crop, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { cropPicture, readPicture } from "./image-file"
import { ImageSpots } from "./image-spots"
import { StudentPreview } from "./student-preview"
import { StudioDropZone, StudioInput, StudioOptionsPanel, StudioSection, StudioTextarea, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

/** A picture, with spots to tap and the words around it. */
export function ImageEditor({ content, onChange }: EditorProps) {
  const [cropping, setCropping] = useState(false)
  const [uncropped, setUncropped] = useState<{ url: string; hotspots: unknown; cropped: string } | null>(null)
  const [error, setError] = useState("")
  const url = readString(content.url)
  const hasSpots = Array.isArray(content.hotspots) && content.hotspots.length > 0
  const setText = (key: string) => (event: { target: { value: string } }) => onChange(key, event.target.value)

  function setPicture(next: string) {
    if (next === url) return
    setError("")
    onChange("url", next)
  }

  async function open(files: FileList) {
    const file = files[0]
    if (!file) return
    try {
      setPicture(await readPicture(file))
    } catch {
      setError("That file could not be opened. Choose a PNG, JPG, WebP or GIF picture.")
    }
  }

  async function crop(area: Area) {
    try {
      const cropped = await cropPicture(url, area)
      setUncropped({ url, hotspots: content.hotspots, cropped })
      setPicture(cropped)
      // Spots are measured on the whole picture, so they would point at the wrong places.
      if (hasSpots) onChange("hotspots", [])
    } catch {
      setError("The website this picture comes from doesn't allow cropping. Save the picture and choose it from your device.")
    }
    setCropping(false)
  }

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Picture">
            <StudioDropZone icon={<Upload aria-hidden size={20} />} label="Choose a picture" hint="PNG, JPG, WebP or GIF" accept="image/*" onDrop={(files) => void open(files)} />
            <StudioUrlInput label="Or its web address" value={url.startsWith("data:") ? "" : url} placeholder="https://" onCommit={(next) => { if (next || !url.startsWith("data:")) setPicture(next) }} />
            {url && !cropping && <Button variant="outline" onClick={() => setCropping(true)}><Crop aria-hidden className="h-4 w-4" /> Crop</Button>}
            {uncropped?.cropped === url && (
              <Button variant="outline" onClick={() => { setPicture(uncropped.url); onChange("hotspots", uncropped.hotspots); setUncropped(null) }}>Undo crop</Button>
            )}
            {error && <p role="alert" className="font-sans text-sm text-destructive">{error}</p>}
          </StudioSection>
          {url && <ImageSpots url={url} value={content.hotspots} onChange={(spots) => onChange("hotspots", spots)} />}
          <StudioSection label="Words around it" noBorder>
            <StudioInput label="What it shows" hint="Read out to students who can't see it." value={readString(content.alt)} onChange={setText("alt")} />
            <StudioTextarea label="Caption" rows={2} value={readString(content.caption)} onChange={setText("caption")} />
            <StudioInput label="Credit" placeholder="Who made it, and its licence" value={readString(content.attribution)} onChange={setText("attribution")} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={cropping
        ? <CropStep url={url} losesSpots={hasSpots} onCancel={() => setCropping(false)} onCrop={crop} />
        : <StudentPreview cardType="image" content={content} onTitleChange={(title) => onChange("title", title)} />}
    />
  )
}

function CropStep({ url, losesSpots, onCancel, onCrop }: { url: string; losesSpots: boolean; onCancel: () => void; onCrop: (area: Area) => Promise<void> }) {
  const [at, setAt] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [saving, setSaving] = useState(false)
  return (
    <div className="flex h-full min-h-96 flex-col">
      <div className="relative min-h-0 flex-1">
        <Cropper image={url} crop={at} zoom={zoom} onCropChange={setAt} onZoomChange={setZoom} onCropComplete={(_, pixels) => setArea(pixels)} />
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-border bg-background p-4">
        <label className="flex min-h-11 flex-1 items-center gap-3 font-sans text-sm font-medium">
          Zoom
          <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="h-11 min-w-32 flex-1 accent-primary" />
        </label>
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button disabled={!area || saving} onClick={() => { if (area) { setSaving(true); void onCrop(area) } }}>Crop</Button>
        {losesSpots && <p className="w-full font-sans text-sm text-muted-foreground">Cropping removes the spots, because they would no longer be in the right place.</p>}
      </div>
    </div>
  )
}
