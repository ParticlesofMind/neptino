"use client"

import { useRef, useState } from "react"
import { Sparkles } from "lucide-react"
import { readRecords } from "@/components/lesson-cards/model"
import { Button } from "@/components/ui/button"
import { formatTimestampLabel, normalizeTranscriptSegments, serializeTranscriptSegments, type TranscriptSegment } from "@/lib/audio-transcript"
import { readNumber, readString } from "@/lib/student-work/card-content"
import { EditorSplitLayout } from "./editor-split-layout"
import { ItemList } from "./item-list"
import { StudentPreview } from "./student-preview"
import { StudioInput, StudioNumberInput, StudioOptionsPanel, StudioSection, StudioTextarea, StudioUrlInput } from "./studio-primitives"
import type { EditorProps } from "./types"

type Line = Record<string, unknown>

/** Lines still being written are kept, so this doesn't tidy the stored list. */
const readLines = (content: Record<string, unknown>): Line[] =>
  Array.isArray(content.transcriptSegments) ? readRecords(content.transcriptSegments) : normalizeTranscriptSegments(null, content.transcript).map((line) => ({ ...line }))

/** Works out a transcript with Neptino's own speech recognition. */
async function transcribe(audioUrl: string): Promise<TranscriptSegment[]> {
  const reply = await fetch("/api/transcribe-audio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audioUrl }) })
  const { error, segments } = (await reply.json().catch(() => ({}))) as { error?: string; segments?: unknown }
  const lines = normalizeTranscriptSegments(segments)
  if (!reply.ok || lines.length === 0) throw new Error(error || "No words were found in this recording.")
  return lines
}

/** A recording, and its words timed to light up as they are spoken. */
export function AudioEditor({ content, onChange }: EditorProps) {
  const preview = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<"idle" | "writing">("idle")
  const [error, setError] = useState("")
  const [replaced, setReplaced] = useState<Line[] | null>(null)
  const url = readString(content.url)
  const lines = readLines(content)

  const now = () => Math.round((preview.current?.querySelector("audio")?.currentTime ?? 0) * 10) / 10

  function save(next: Line[]) {
    const timed = next.map((line) => ({ start: readNumber(line.start, 0), text: readString(line.text) }))
    onChange("transcriptSegments", next)
    onChange("transcript", serializeTranscriptSegments(timed.filter(({ text }) => text.trim()).map((line) => ({ ...line, id: "", end: 0 }))))
  }

  async function write() {
    setState("writing")
    setError("")
    try {
      const found = await transcribe(url.trim())
      setReplaced(lines)
      save(found.map((line) => ({ ...line })))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The words could not be written down.")
    }
    setState("idle")
  }

  return (
    <EditorSplitLayout
      sidebar={(
        <StudioOptionsPanel>
          <StudioSection label="Recording" description="The address of an MP3, WAV or OGG file. For YouTube, use a video card.">
            <StudioUrlInput value={url} placeholder="https://" onCommit={(next) => onChange("url", next)} />
          </StudioSection>
          <StudioSection label="Words" description="Each line lights up when it is spoken. Students can tap a line to hear it again." noBorder>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={!url.trim() || state === "writing"} onClick={() => void write()}><Sparkles aria-hidden className="h-4 w-4" /> {state === "writing" ? "Listening…" : "Write them with AI"}</Button>
              {replaced && <Button variant="outline" onClick={() => { save(replaced); setReplaced(null) }}>Undo</Button>}
            </div>
            {error && <p role="alert" className="font-sans text-sm text-destructive">{error}</p>}
            <ItemList noun="line" items={lines} create={() => ({ id: crypto.randomUUID(), start: now(), text: "" })} onChange={save} empty="Play the recording, then add each line when you hear it start.">
              {(line, update) => (
                <>
                  <StudioTextarea label="Words" rows={2} value={readString(line.text)} onChange={(event) => update({ text: event.target.value })} />
                  <StudioInput label="Who speaks" value={readString(line.speaker)} onChange={(event) => update({ speaker: event.target.value })} />
                  <StudioNumberInput label={`Starts at ${formatTimestampLabel(readNumber(line.start, 0))}`} unit="seconds" min={0} step={0.1} value={readNumber(line.start, 0)} onChange={(start) => update({ start })} />
                  <Button variant="outline" onClick={() => update({ start: now() })}>Starts where the recording is now</Button>
                </>
              )}
            </ItemList>
          </StudioSection>
        </StudioOptionsPanel>
      )}
      preview={<div ref={preview} className="h-full"><StudentPreview cardType="audio" content={content} onTitleChange={(title) => onChange("title", title)} /></div>}
    />
  )
}
