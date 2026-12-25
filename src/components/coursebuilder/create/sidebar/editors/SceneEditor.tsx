"use client"

import { SceneView } from "@/components/lesson-cards"
import { PLAYHOUSE_PLACES, readStops } from "@/components/lesson-cards/scene"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { LivePreview } from "./live-preview"
import { StudioOptionsPanel, StudioSection, StudioSelect, StudioTextarea } from "./studio-primitives"
import type { EditorProps } from "./types"

/** The tour of a 3D place. It starts with every stop and its own short text, to change or remove. */
export function SceneEditor({ content, onChange }: EditorProps) {
  const stops = readStops(content)
  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="An Elizabethan playhouse" description="Students can turn it, move around in it and visit your stops.">
            <StudioTextarea label="What should students look for?" value={readString(content.prompt)} onChange={(event) => onChange("prompt", event.target.value)} />
          </StudioSection>
          <StudioSection label="Stops" noBorder>
            <ItemList
              noun="stop"
              items={stops}
              onChange={(items) => onChange("stops", items)}
              create={() => {
                const place = Object.keys(PLAYHOUSE_PLACES).find((name) => !stops.some((stop) => stop.place === name)) ?? "stage"
                return { place, label: PLAYHOUSE_PLACES[place].name, description: PLAYHOUSE_PLACES[place].description }
              }}
            >
              {(item, update) => (
                <>
                  <StudioSelect
                    label="Place"
                    value={readString(item.place)}
                    onChange={(event) => {
                      const place = PLAYHOUSE_PLACES[event.target.value]
                      update({ place: event.target.value, label: place.name, description: place.description })
                    }}
                  >
                    {Object.entries(PLAYHOUSE_PLACES).map(([id, place]) => <option key={id} value={id}>{place.name}</option>)}
                  </StudioSelect>
                  <Field label="Name"><Input value={readString(item.label)} onChange={(event) => update({ label: event.target.value })} /></Field>
                  <StudioTextarea label="What to say here" value={readString(item.description)} onChange={(event) => update({ description: event.target.value })} />
                </>
              )}
            </ItemList>
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={(
        <LivePreview title={readString(content.title)} placeholder="Name this place" onTitleChange={(title) => onChange("title", title)}>
          <SceneView content={content} />
        </LivePreview>
      )}
    />
  )
}
