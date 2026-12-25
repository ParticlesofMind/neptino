"use client"

import { isQuotedFrom } from "@/lib/card-draft/passage"
import { readNumber, readString } from "@/lib/student-work/card-content"
import type { Ask } from "@/lib/student-work/scene"
import { newChoice, readItems, type Item } from "./card-text"
import { ItemList } from "./item-list"
import { StudioFieldGrid, StudioInput, StudioSelect, StudioSlider, StudioTextarea, StudioToggle } from "./studio-primitives"

export const describeDistance = (distance: number) =>
  distance <= 5 ? "Touching" : distance <= 30 ? "Very close" : distance <= 60 ? "Close" : distance <= 85 ? "Apart" : "Far apart"

/** One moment where the student decides: the question, the choices, and what the text says back to each. */
export function DecisionFields({ step, update, spoken, earlier }: {
  step: Item
  update: (changes: Item) => void
  /** Every line of the scene, to check quotations against. */
  spoken: string
  /** Decisions of the earlier scene that this one builds on. */
  earlier: Ask[]
}) {
  const recall = (typeof step.recall === "object" && step.recall !== null ? step.recall : {}) as Item
  const notes = (typeof recall.notes === "object" && recall.notes !== null ? recall.notes : {}) as Item
  const recalled = earlier.find((ask) => ask.id === recall.ask)
  return (
    <>
      <StudioTextarea label="Question" rows={2} placeholder="What is he doing with her hand?" value={readString(step.question)} onChange={(event) => update({ question: event.target.value })} />
      <ItemList noun="choice" items={readItems(step.options)} onChange={(options) => update({ options })} create={newChoice}>
        {(option, change) => {
          const evidence = readString(option.evidence)
          return (
            <>
              <StudioInput label="Choice" placeholder="He touches it, and waits" value={readString(option.label)} onChange={(event) => change({ label: event.target.value })} />
              <StudioTextarea
                label="Words from the text"
                rows={2}
                value={evidence}
                hint={evidence && !isQuotedFrom(spoken, evidence) ? "These words are not in the lines of this scene. Check the quotation." : "Quote the words that support this choice, or push against it."}
                onChange={(event) => change({ evidence: event.target.value })}
              />
              <StudioTextarea label="What those words do to the choice" rows={3} value={readString(option.answer)} onChange={(event) => change({ answer: event.target.value })} />
              <StudioToggle label="They move" checked={typeof option.distance === "number"} onChange={(moves) => change({ distance: moves ? 40 : null })} />
              {typeof option.distance === "number" && (
                <StudioSlider label="How far apart" min={0} max={100} value={option.distance} format={describeDistance} onChange={(distance) => change({ distance })} />
              )}
              <StudioFieldGrid>
                <StudioSelect label="Next lines are said" value={readString(option.pace) || "even"} onChange={(event) => change({ pace: event.target.value })}>
                  <option value="slow">Slowly</option><option value="even">Normally</option><option value="quick">Quickly</option>
                </StudioSelect>
                <StudioSelect label="Silence first" value={readNumber(option.hold, 0)} onChange={(event) => change({ hold: Number(event.target.value) })}>
                  {[0, 1, 2, 3, 4, 5, 6].map((seconds) => <option key={seconds} value={seconds}>{seconds === 0 ? "None" : seconds === 1 ? "1 second" : `${seconds} seconds`}</option>)}
                </StudioSelect>
              </StudioFieldGrid>
            </>
          )
        }}
      </ItemList>
      {earlier.length > 0 && (
        <>
          <StudioSelect
            label="Looks back at"
            hint="Reminds students what they chose in the earlier scene."
            value={recalled?.id ?? ""}
            onChange={(event) => update({ recall: event.target.value ? { ask: event.target.value, notes: {} } : undefined })}
          >
            <option value="">Nothing</option>
            {earlier.map((ask) => <option key={ask.id} value={ask.id}>{ask.question}</option>)}
          </StudioSelect>
          {recalled?.options.map((option) => (
            <StudioTextarea
              key={option.id}
              label={`If they chose “${option.label}”`}
              rows={2}
              value={readString(notes[option.id])}
              onChange={(event) => update({ recall: { ...recall, notes: { ...notes, [option.id]: event.target.value } } })}
            />
          ))}
        </>
      )}
    </>
  )
}
