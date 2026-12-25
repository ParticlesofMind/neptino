"use client"

import { Debate } from "@/components/student/activities/debate"
import { readString } from "@/lib/student-work/card-content"
import { readDebate } from "@/lib/student-work/debate"
import { ActivityPreview } from "./activity-preview"
import { newId, readItems } from "./card-text"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { StartingPoint } from "./starting-point"
import { StudioInput, StudioOptionsPanel, StudioSection, StudioTextarea } from "./studio-primitives"
import type { EditorProps } from "./types"

/** Makes a debate: positions to take, and the best evidence against each. */
export function DebateEditor({ content, onChange }: EditorProps) {
  const positions = readItems(content.positions)
  const setText = (key: string) => (event: { target: { value: string } }) => onChange(key, event.target.value)
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StartingPoint content={content} onChange={onChange} hasContent={readDebate(content).positions.length > 0 || readString(content.passage) !== ""} draftKind="debate" />
          <StudioSection label="The question">
            <StudioTextarea label="What should students decide?" rows={3} placeholder="Is this love?" value={readString(content.prompt)} onChange={setText("prompt")} />
          </StudioSection>
          <StudioSection label="Positions" description="Give each the strongest evidence against it, so students have something to answer.">
            <ItemList noun="position" items={positions} onChange={(next) => onChange("positions", next)} create={() => ({ id: newId(), label: "", quote: "", source: "", challenge: "" })}>
              {(position, update) => (
                <>
                  <StudioInput label="Position" placeholder="Yes, this is love" value={readString(position.label)} onChange={(event) => update({ label: event.target.value })} />
                  <StudioTextarea label="Quotation against it" rows={3} value={readString(position.quote)} onChange={(event) => update({ quote: event.target.value })} />
                  <StudioInput label="Where it comes from" value={readString(position.source)} onChange={(event) => update({ source: event.target.value })} />
                  <StudioTextarea label="The challenge" rows={3} placeholder="Why should we believe him this time?" value={readString(position.challenge)} onChange={(event) => update({ challenge: event.target.value })} />
                </>
              )}
            </ItemList>
          </StudioSection>
          <StudioSection label="Their answer" noBorder>
            <StudioInput label="Writing task" placeholder="Answer back" value={readString(content.task)} onChange={setText("task")} />
            <StudioTextarea label="Text they can quote" rows={6} hint="Students are told when their answer uses these words." value={readString(content.passage)} onChange={setText("passage")} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={(
        <ActivityPreview
          Component={Debate}
          cardType="debate"
          content={content}
          placeholder="Name this debate"
          onTitleChange={(title) => onChange("title", title)}
          isReady={readDebate(content).positions.length > 0}
          empty="Write the first position in Details to see it here."
        />
      )}
    />
  )
}
