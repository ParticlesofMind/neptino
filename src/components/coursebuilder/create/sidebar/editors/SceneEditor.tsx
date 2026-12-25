"use client"

import { useMemo, useState } from "react"
import { Scene } from "@/components/student/activities/scene"
import { Segmented } from "@/components/ui/segmented"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { readScene, sceneAsks } from "@/lib/student-work/scene"
import { useCanvasStore } from "../../store/canvasStore"
import { useCourseStore } from "../../store/courseStore"
import type { CourseSession, DroppedCard } from "../../types"
import { ActivityPreview } from "./activity-preview"
import { readItems, sceneFromPassage } from "./card-text"
import { describeDistance } from "./decision-fields"
import { EditorSplitLayout } from "./editor-split-layout"
import { SceneScriptList } from "./scene-script-list"
import { StartingPoint } from "./starting-point"
import { StudioFieldGrid, StudioInput, StudioOptionsPanel, StudioSection, StudioSelect, StudioSlider, StudioTextarea } from "./studio-primitives"
import type { EditorProps } from "./types"

/** Every scene card in a lesson, also those inside a layout. */
function scenesIn(session: CourseSession | undefined): DroppedCard[] {
  const open = (cards: DroppedCard[]): DroppedCard[] => cards.flatMap((card) => {
    const slots = card.content.slots
    return typeof slots === "object" && slots !== null ? open(Object.values(slots as Record<string, DroppedCard[]>).flat()) : [card]
  })
  return (session?.topics ?? [])
    .flatMap((topic) => topic.objectives.flatMap((objective) => objective.tasks.flatMap((task) => open(task.droppedCards))))
    .filter((card) => card.cardType === "scene")
}

/** Makes a scene that students direct: two characters, their lines, and the moments where the student decides. */
export function SceneEditor({ content, onChange }: EditorProps) {
  const script = useMemo(() => readScene(content), [content])
  const cast = readItems(content.cast)
  const steps = readItems(content.script)
  const [firstScript] = useState(content.script)
  const session = useCourseStore((state) => state.sessions.find(({ id }) => id === state.activeSessionId))
  const editingId = useCanvasStore((state) => state.editingCard?.cardId)
  const others = useMemo(
    () => scenesIn(session).filter((card) => card.id !== editingId && (!firstScript || card.content.script !== firstScript)),
    [session, editingId, firstScript],
  )
  const earlierScene = others.find((card) => card.id === script.basedOn)
  const earlier = useMemo(() => (earlierScene ? sceneAsks(readScene(earlierScene.content)) : []), [earlierScene])
  const setText = (key: string) => (event: { target: { value: string } }) => onChange(key, event.target.value)

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StartingPoint
            content={content}
            onChange={onChange}
            hasContent={steps.length > 0}
            draftKind="scene"
            paste={{
              label: "Paste the lines",
              placeholder: "Romeo: If I profane with my unworthiest hand…\nJuliet: Good pilgrim, you do wrong your hand too much…",
              button: "Make the lines",
              read: (text) => {
                const { leftOut, ...changes } = sceneFromPassage(text, cast)
                return {
                  changes,
                  note: leftOut > 0 ? `Two characters fit on the stage. ${leftOut === 1 ? "One speech by someone else was" : `${leftOut} speeches by others were`} left out.` : undefined,
                }
              },
            }}
          />
          <StudioSection label="Characters">
            <StudioFieldGrid>
              {["On the left", "On the right"].map((label, index) => (
                <StudioInput
                  key={label}
                  label={label}
                  value={readString(cast[index]?.name)}
                  onChange={(event) => onChange("cast", [0, 1].map((at) => ({ id: `character-${at + 1}`, name: "", ...cast[at], ...(at === index ? { name: event.target.value } : {}) })))}
                />
              ))}
            </StudioFieldGrid>
          </StudioSection>
          <StudioSection label="Lines and decisions" description="Tap a line to change it, or to put a decision after it.">
            <SceneScriptList steps={steps} cast={cast} earlier={earlier} onChange={(next) => onChange("script", next)} />
          </StudioSection>
          <StudioSection label="The stage" noBorder={others.length === 0}>
            <Segmented
              label="The stage"
              value={script.stage}
              options={[{ value: "candle", label: "Indoors, at night" }, { value: "daylight", label: "Open air, by day" }]}
              onChange={(stage) => onChange("stage", stage)}
            />
            <StudioInput label="Where and when" placeholder="Verona. A party, after dark." value={readString(content.place)} onChange={setText("place")} />
            <StudioTextarea label="Before the first line" rows={3} value={readString(content.opening)} onChange={setText("opening")} />
            <StudioTextarea label="After the last line" rows={3} value={readString(content.closing)} onChange={setText("closing")} />
            <StudioSlider label="They start" min={0} max={100} value={readNumber(content.distance, 80)} format={describeDistance} onChange={(distance) => onChange("distance", distance)} />
          </StudioSection>
          {others.length > 0 && (
            <StudioSection label="An earlier scene" description="Decisions here can look back at what a student chose there." noBorder>
              <StudioSelect label="Builds on" value={earlierScene?.id ?? ""} onChange={setText("basedOn")}>
                <option value="">No earlier scene</option>
                {others.map((card) => <option key={card.id} value={card.id}>{readString(card.content.title) || "Scene without a name"}</option>)}
              </StudioSelect>
            </StudioSection>
          )}
        </StudioOptionsPanel>
      )}
      preview={(
        <ActivityPreview
          key={script.steps.length}
          Component={Scene}
          cardType="scene"
          content={content}
          placeholder="Name this scene"
          onTitleChange={(title) => onChange("title", title)}
          isReady={script.steps.length > 0}
          empty="Paste the lines of a scene in Details to see it here."
        />
      )}
    />
  )
}
