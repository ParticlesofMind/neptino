"use client"

import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { StudentPreview } from "./student-preview"
import { StudioInput, StudioOptionsPanel, StudioSection, StudioTextarea, StudioToggle, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

const formatOf = (url: string) => (/\.gif(\?|$)/i.test(url) ? "gif" : /\.svg(\?|$)/i.test(url) ? "svg" : "lottie")

/** A short animation: a Lottie file, a GIF or an SVG. */
export function AnimationEditor({ content, onChange }: EditorProps) {
  const url = readString(content.url)
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Animation" description="The address of a GIF, an SVG or a Lottie JSON file.">
            <StudioUrlInput value={url} placeholder="https://" onCommit={(next) => { onChange("url", next); onChange("format", formatOf(next)) }} />
            {formatOf(url) === "lottie" && (
              <StudioToggle label="Play again and again" checked={content.loop !== false} onChange={(loop) => onChange("loop", loop)} />
            )}
          </StudioSection>
          <StudioSection label="Words around it" noBorder>
            <StudioInput label="What it shows" hint="Read out to students who can't see it." value={readString(content.alt)} onChange={(event) => onChange("alt", event.target.value)} />
            <StudioTextarea label="Caption" rows={2} value={readString(content.caption)} onChange={(event) => onChange("caption", event.target.value)} />
            <StudioInput label="Credit" value={readString(content.attribution)} onChange={(event) => onChange("attribution", event.target.value)} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<StudentPreview cardType="animation" content={content} onTitleChange={(title) => onChange("title", title)} />}
    />
  )
}
