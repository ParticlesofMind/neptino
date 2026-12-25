"use client"

import { readRecords } from "@/components/lesson-cards/model"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { StudentPreview } from "./student-preview"
import { StudioInput, StudioOptionsPanel, StudioSection, StudioTextarea, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

/** The parts of a document worth reading here, and a link to the rest. */
export function DocumentEditor({ content, onChange }: EditorProps) {
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection>
            <StudioUrlInput label="Link to the document" value={readString(content.url)} placeholder="https://" onCommit={(url) => onChange("url", url)} />
            <StudioTextarea label="Summary or key passage" rows={5} value={readString(content.excerpt)} onChange={(event) => onChange("excerpt", event.target.value)} />
          </StudioSection>
          <StudioSection label="Sections" description="Paste the parts students should read, so they don't have to leave the lesson." noBorder>
            <ItemList noun="section" items={readRecords(content.sections)} create={() => ({ heading: "", body: "" })} onChange={(sections) => onChange("sections", sections)}>
              {(section, update) => (
                <>
                  <StudioInput label="Heading" value={readString(section.heading)} onChange={(event) => update({ heading: event.target.value })} />
                  <StudioTextarea label="Text" rows={5} value={readString(section.body)} onChange={(event) => update({ body: event.target.value })} />
                </>
              )}
            </ItemList>
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<StudentPreview cardType="document" content={content} onTitleChange={(title) => onChange("title", title)} />}
    />
  )
}
