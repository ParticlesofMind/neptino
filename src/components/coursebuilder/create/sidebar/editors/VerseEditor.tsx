"use client"

import { useMemo, useState } from "react"
import { Verse } from "@/components/student/activities/verse"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { loadRhymeBook } from "@/lib/card-draft/rhymes"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { beatKey, hasBeats, readVerse } from "@/lib/student-work/verse"
import { ActivityPreview } from "./activity-preview"
import { newId, readItems, verseFromPoem, type Item } from "./card-text"
import { DraftVerse } from "./draft-verse"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { StartingPoint } from "./starting-point"
import { StudioInput, StudioNumberInput, StudioOptionsPanel, StudioSection, StudioSelect, StudioTextarea, StudioToggle } from "./studio-primitives"
import type { EditorProps } from "./types"
import { VerseLineList } from "./verse-line-list"

const newOption = (): Item => ({ id: newId(), text: "", keepsRhyme: false, note: "" })

/** Makes a poem to take apart: its rhymes, the shape they show, and a line to change. */
export function VerseEditor({ content, onChange }: EditorProps) {
  const verse = useMemo(() => readVerse(content), [content])
  const lines = readItems(content.lines)
  const parts = readItems(content.parts)
  const swap = (typeof content.swap === "object" ? content.swap : null) as Item | null
  /** What removing a line, or switching the swap off, took away. */
  const [removed, setRemoved] = useState<{ lines: Item[]; swap: Item | null } | null>(null)
  const [lastSwap, setLastSwap] = useState<Item | null>(null)
  const listenFor = hasBeats(verse) ? "beat" : "rhyme"
  /** The beats and rhymes that changing what to listen for took away, by line. */
  const [set, setSet] = useState<Item[]>([])
  const inParts = parts.reduce((total, part) => total + readNumber(part.lines, 0), 0)
  const setText = (key: string) => (event: { target: { value: string } }) => onChange(key, event.target.value)
  const setSwap = (changes: Item) => onChange("swap", { ...swap, ...changes })

  /** A line starts with every syllable weak and one syllable to a word, for the teacher to mark. */
  function listen(next: "rhyme" | "beat") {
    if (next === listenFor) return
    setSet(lines)
    onChange("lines", lines.map((line, index) => {
      const before = readString(set[index]?.text) === readString(line.text) ? set[index] : undefined
      const plain = readString(line.text).toLowerCase().replace(/[^\p{L}’'\s-]/gu, " ").replace(/\s+/g, " ").trim()
      return next === "beat" ? { ...line, beat: readString(before?.beat) || plain } : { ...line, beat: "" }
    }))
  }

  function removeLine(index: number) {
    setRemoved({ lines, swap })
    onChange("lines", lines.toSpliced(index, 1))
    const at = readNumber(swap?.line, 0)
    if (swap && (index < at || at >= lines.length - 1)) setSwap({ line: Math.max(0, at - 1) })
  }

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StartingPoint
            content={content}
            onChange={onChange}
            hasContent={lines.length > 0}
            paste={{
              label: "Paste the poem",
              placeholder: "One line per row, with an empty row between parts",
              button: "Make the lines",
              read: async (text) => ({
                changes: { ...verseFromPoem(text, await loadRhymeBook()), swap: null },
                note: "The rhyme letters are a guess. Read the lines aloud and correct them.",
              }),
            }}
          />
          {lines.length > 0 && (
            <>
              <StudioSection label="What students listen for">
                <Segmented
                  label="What students listen for"
                  value={listenFor}
                  options={[{ value: "rhyme", label: "Rhymes" }, { value: "beat", label: "Beat" }]}
                  onChange={listen}
                />
              </StudioSection>
              <StudioSection label="Lines" description={listenFor === "beat" ? "Write the strong syllables in capitals, and put a hyphen between the syllables of a word: YON-der." : "Lines with the same letter rhyme."}>
                <VerseLineList lines={lines} listenFor={listenFor} onRemove={removeLine} onChange={(next) => { setRemoved(null); onChange("lines", next) }} />
                {removed && (
                  <Button variant="ghost" onClick={() => { onChange("lines", removed.lines); onChange("swap", removed.swap); setRemoved(null) }}>Undo remove</Button>
                )}
              </StudioSection>
              {listenFor === "rhyme" && <StudioSection label="Write the rest with AI" description="Check the letters first. The AI relies on them.">
                <DraftVerse content={content} lines={verse.lines} parts={verse.parts} onChange={onChange} />
              </StudioSection>}
              {listenFor === "rhyme" && <StudioSection label="Parts" description="The poem opens up into these when every rhyme is found.">
                <ItemList noun="part" items={parts} onChange={(next) => onChange("parts", next)} create={() => ({ lines: Math.max(1, lines.length - inParts), label: "" })}>
                  {(part, update) => (
                    <>
                      <StudioInput label="Name" placeholder="First four lines" value={readString(part.label)} onChange={(event) => update({ label: event.target.value })} />
                      <StudioNumberInput label="Lines" min={1} max={lines.length} value={readNumber(part.lines, 1)} onChange={(count) => update({ lines: count })} />
                    </>
                  )}
                </ItemList>
                {parts.length > 0 && inParts !== lines.length && (
                  <p role="status" className="text-sm text-destructive">These parts have {inParts} lines together, and the poem has {lines.length}.</p>
                )}
              </StudioSection>}
              <StudioSection label="What students find out">
                <StudioInput label="Title" placeholder="You’ve found a sonnet" value={readString(content.foundTitle)} onChange={setText("foundTitle")} />
                <StudioTextarea label="Text" rows={4} value={readString(content.foundText)} onChange={setText("foundText")} />
              </StudioSection>
              {listenFor === "rhyme" && <StudioSection label="Then change a line" noBorder>
                <StudioToggle
                  label="Let students swap a line"
                  description="They see what holds and what breaks."
                  checked={swap !== null}
                  onChange={(on) => {
                    if (!on) setLastSwap(swap)
                    onChange("swap", on ? lastSwap ?? { line: lines.length - 1, prompt: "Change this line. What happens to the pattern?", options: [newOption(), newOption()] } : null)
                  }}
                />
                {swap && (
                  <>
                    <StudioSelect label="Line to change" value={readNumber(swap.line, 0)} onChange={(event) => setSwap({ line: Number(event.target.value) })}>
                      {lines.map((line, index) => <option key={index} value={index}>{index + 1}. {readString(line.text)}</option>)}
                    </StudioSelect>
                    <StudioTextarea label="Question" rows={2} value={readString(swap.prompt)} onChange={(event) => setSwap({ prompt: event.target.value })} />
                    <ItemList noun="new line" items={readItems(swap.options)} onChange={(options) => setSwap({ options })} create={newOption}>
                      {(option, update) => (
                        <>
                          <StudioInput label="Words" value={readString(option.text)} onChange={(event) => update({ text: event.target.value })} />
                          <StudioToggle label="Keeps the rhyme" checked={option.keepsRhyme === true} onChange={(keepsRhyme) => update({ keepsRhyme })} />
                          <StudioTextarea label="What this changes" rows={2} value={readString(option.note)} onChange={(event) => update({ note: event.target.value })} />
                        </>
                      )}
                    </ItemList>
                  </>
                )}
              </StudioSection>}
            </>
          )}
          <StudioSection label="Instruction" className="order-first">
            <StudioTextarea label="What should students listen for?" rows={2} value={readString(content.prompt)} onChange={setText("prompt")} />
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={(
        <ActivityPreview
          key={`${listenFor}-${lines.length}`}
          Component={Verse}
          cardType="verse"
          content={content}
          placeholder="Name this card"
          onTitleChange={(title) => onChange("title", title)}
          isReady={lines.length > 0}
          empty="Paste a poem in Details to see it here."
          solved={{
            label: listenFor === "beat" ? "Show every beat" : "Show every rhyme",
            response: { found: verse.lines.map((_, index) => index), beats: Object.fromEntries(verse.lines.map(({ beat }, index) => [index, beatKey(beat)])) },
          }}
        />
      )}
    />
  )
}
