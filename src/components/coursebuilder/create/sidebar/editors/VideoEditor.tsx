"use client"

import { readNumber, readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { StudentPreview } from "./student-preview"
import { StudioFieldGrid, StudioInput, StudioNumberInput, StudioOptionsPanel, StudioSection, StudioSelect, StudioTextarea, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

/** A video from YouTube, Vimeo or a file, with what students need around it. */
export function VideoEditor({ content, onChange }: EditorProps) {
  const setText = (key: string) => (event: { target: { value: string } }) => onChange(key, event.target.value)
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Video" description="A YouTube or Vimeo link, or the address of an MP4 file.">
            <StudioUrlInput value={readString(content.url)} placeholder="https://" onCommit={(url) => onChange("url", url)} />
            <StudioFieldGrid>
              <StudioNumberInput label="Start at" unit="seconds" min={0} value={readNumber(content.startAtSeconds, 0)} onChange={(seconds) => onChange("startAtSeconds", seconds)} />
              <StudioSelect label="Shape" value={readString(content.aspectRatio, "16:9")} onChange={setText("aspectRatio")}>
                <option value="16:9">Wide (16:9)</option><option value="4:3">Older film (4:3)</option><option value="1:1">Square</option><option value="9:16">Upright, from a phone</option>
              </StudioSelect>
            </StudioFieldGrid>
          </StudioSection>
          <StudioSection label="Words around it">
            <StudioTextarea label="What to watch for" rows={2} value={readString(content.caption)} onChange={setText("caption")} />
            <StudioInput label="Credit" value={readString(content.attribution)} onChange={setText("attribution")} />
          </StudioSection>
          <StudioSection label="Extras" noBorder>
            <StudioInput label="Picture before it plays" type="url" placeholder="https://" value={readString(content.poster)} onChange={setText("poster")} />
            <StudioInput label="Subtitles file" type="url" placeholder="https://" hint="A WebVTT file, for videos that are not on YouTube or Vimeo." value={readString(content.captionsUrl)} onChange={setText("captionsUrl")} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<StudentPreview cardType="video" content={content} onTitleChange={(title) => onChange("title", title)} />}
    />
  )
}
