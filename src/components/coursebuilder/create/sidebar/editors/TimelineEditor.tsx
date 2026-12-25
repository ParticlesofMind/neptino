"use client"

import { readRecords } from "@/components/lesson-cards/model"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { GenericEditorPreview } from "./generic-editor-preview"
import { ItemList } from "./item-list"
import { PictureFields } from "./picture-fields"
import { StudioInput, StudioOptionsPanel, StudioSection, StudioTextarea } from "./studio-primitives"
import type { TimelineEditorProps } from "./types"

export function TimelineEditor({ content, onChange }: TimelineEditorProps) {
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection>
            <StudioInput label="Title" value={readString(content.title)} placeholder="A history of the internet" onChange={(event) => onChange("title", event.target.value)} />
          </StudioSection>
          <StudioSection label="Events" noBorder>
            <ItemList
              noun="event"
              items={readRecords(content.events)}
              onChange={(events) => onChange("events", events)}
              create={() => ({ date: "", label: "", description: "" })}
              empty="Add the first event."
            >
              {(event, update) => (
                <>
                  <Field label="Date"><Input value={readString(event.date)} placeholder="1599" onChange={(change) => update({ date: change.target.value })} /></Field>
                  <Field label="What happened"><Input value={readString(event.label)} onChange={(change) => update({ label: change.target.value })} /></Field>
                  <StudioTextarea label="More about it" value={readString(event.description)} onChange={(change) => update({ description: change.target.value })} />
                  <PictureFields item={event} update={update} />
                </>
              )}
            </ItemList>
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<GenericEditorPreview cardType="timeline" content={content} onTitleChange={(next) => onChange("title", next)} />}
    />
  )
}
