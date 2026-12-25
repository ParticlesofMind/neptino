"use client"

import { readRecords } from "@/components/lesson-cards/model"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { StudentPreview } from "./student-preview"
import { StudioInput, StudioOptionsPanel, StudioSection, StudioTextarea } from "./studio-primitives"
import type { EditorProps } from "./types"

/** Slides students step through, each with a heading, a few words and a picture. */
export function SlidesEditor({ content, onChange }: EditorProps) {
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Slides" noBorder>
            <ItemList noun="slide" items={readRecords(content.slides)} create={() => ({ title: "", body: "" })} onChange={(slides) => onChange("slides", slides)} empty="Add the first slide.">
              {(slide, update) => {
                const imageKey = readString(slide.imageUrl) && !readString(slide.image) ? "imageUrl" : "image"
                const image = readString(slide[imageKey])
                return (
                  <>
                    <StudioInput label="Heading" value={readString(slide.title)} onChange={(event) => update({ title: event.target.value })} />
                    <StudioTextarea label="Text" rows={3} value={readString(slide.body)} onChange={(event) => update({ body: event.target.value })} />
                    <StudioInput label="Picture" type="url" placeholder="https://" value={image} onChange={(event) => update({ [imageKey]: event.target.value })} />
                    {image && <StudioInput label="What the picture shows" value={readString(slide.alt)} onChange={(event) => update({ alt: event.target.value })} />}
                    <StudioTextarea label="Your notes" hint="Students don't see these." rows={2} value={readString(slide.notes)} onChange={(event) => update({ notes: event.target.value })} />
                  </>
                )
              }}
            </ItemList>
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<StudentPreview cardType="slides" content={content} onTitleChange={(title) => onChange("title", title)} />}
    />
  )
}
