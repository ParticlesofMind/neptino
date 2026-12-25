"use client"

import { ModelView } from "@/components/lesson-cards"
import { POLY_PIZZA_MODELS } from "@/lib/poly-pizza-models"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { LivePreview } from "./live-preview"
import { StudioInput, StudioOptionsPanel, StudioPillGroup, StudioSection, StudioTextarea, StudioToggle, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

const VIEWS = [
  { value: "iso", label: "From a corner" },
  { value: "front", label: "Front" },
  { value: "side", label: "Side" },
  { value: "top", label: "Above" },
]

export function Model3DEditor({ content, onChange }: EditorProps) {
  const title = readString(content.title)

  function pickSample(id: string) {
    const sample = POLY_PIZZA_MODELS.find((entry) => entry.id === id)
    if (!sample) return
    onChange("modelId", sample.id)
    onChange("url", sample.assetUrl)
    onChange("format", "glb")
    if (!title.trim()) onChange("title", sample.title)
  }

  function pickAddress(url: string) {
    if (url === readString(content.url)) return
    onChange("modelId", "")
    onChange("url", url.trim())
    onChange("format", /\.gltf(\?|$)/i.test(url) ? "gltf" : "glb")
  }

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Model">
            <StudioUrlInput label="Web address" value={readString(content.url)} placeholder="https://" onCommit={pickAddress} hint="A .glb or .gltf file that other sites may show." />
            <StudioPillGroup label="Or a sample" value={readString(content.modelId)} options={POLY_PIZZA_MODELS.map((sample) => ({ value: sample.id, label: sample.title }))} onChange={pickSample} />
          </StudioSection>
          <StudioSection label="First view">
            <StudioPillGroup value={readString(content.cameraPreset, "iso")} options={VIEWS} onChange={(view) => onChange("cameraPreset", view)} />
            <StudioToggle label="Turn slowly by itself" checked={content.autoRotate === true} onChange={(turning) => onChange("autoRotate", turning)} />
          </StudioSection>
          <StudioSection label="Text" noBorder>
            <StudioTextarea label="Caption" value={readString(content.caption)} onChange={(event) => onChange("caption", event.target.value)} />
            <StudioInput label="Credit" value={readString(content.attribution)} placeholder="Maker and licence" onChange={(event) => onChange("attribution", event.target.value)} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={(
        <LivePreview title={title} placeholder="Name this model" onTitleChange={(next) => onChange("title", next)}>
          <ModelView key={String(content.autoRotate === true)} content={content} />
        </LivePreview>
      )}
    />
  )
}
