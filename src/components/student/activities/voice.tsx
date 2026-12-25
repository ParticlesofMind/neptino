"use client"

import { useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Mic, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import { recordingUrl, uploadRecording } from "@/lib/student-work/api"
import { inApp, recordInApp } from "@/lib/app/host"
import { readNumber, readString } from "@/lib/student-work/card-content"
import type { ActivityProps } from "./activity-props"

const FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]
/** Speech stays clear at this rate, and a minute takes about a quarter of a megabyte. */
const BITS_PER_SECOND = 32_000
/** Recordings take the most storage of anything a student makes. */
const LONGEST_SECONDS = 300
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

type Phase = "ready" | "recording" | "sending"

export function Voice({ courseId, card, response, onChange, readOnly }: ActivityProps) {
  const limit = Math.min(LONGEST_SECONDS, Math.max(5, readNumber(card.content.maxDurationSeconds, 60)))
  const saved = response.recording
  const [phase, setPhase] = useState<Phase>("ready")
  const [seconds, setSeconds] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  const [unsent, setUnsent] = useState<{ blob: Blob; seconds: number } | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)

  const player = useQuery({
    queryKey: ["student-recording", saved?.path, saved?.recordedAt],
    queryFn: () => recordingUrl(saved!.path),
    enabled: Boolean(saved),
    staleTime: 50 * 60 * 1000,
    placeholderData: undefined,
  })

  useEffect(() => {
    if (phase !== "recording") return
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === "recording" && seconds >= limit && recorder.current?.state === "recording") recorder.current.stop()
  }, [limit, phase, seconds])

  useEffect(() => () => {
    if (recorder.current?.state === "recording") recorder.current.stop()
  }, [])

  async function send(blob: Blob, length: number) {
    setPhase("sending")
    setProblem(null)
    try {
      const path = await uploadRecording(courseId, card.id, blob)
      onChange({ recording: { path, seconds: length, recordedAt: new Date().toISOString() } })
      setUnsent(null)
    } catch {
      setUnsent({ blob, seconds: length })
      setProblem("Your recording was not sent. Check your connection and try again. Keep this page open until it is sent.")
    }
    setPhase("ready")
  }

  async function start() {
    setProblem(null)
    if (inApp()) {
      const made = await recordInApp(readString(card.content.title), limit).catch(() => undefined)
      if (made === undefined) setProblem("Nothing was recorded. Allow Neptino to use the microphone in your iPhone's Settings, then try again.")
      if (made) void send(made.blob, made.seconds)
      return
    }
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) {
      setProblem("This browser cannot record sound. Try another browser.")
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setProblem("Neptino needs your microphone for this task. Allow it in your browser settings, then try again.")
      return
    }
    const chunks: Blob[] = []
    const startedAt = Date.now()
    const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format))
    const next = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: BITS_PER_SECOND })
    next.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
    next.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      void send(new Blob(chunks, { type: next.mimeType }), Math.max(1, Math.round((Date.now() - startedAt) / 1000)))
    }
    recorder.current = next
    setSeconds(0)
    setPhase("recording")
    next.start()
  }

  return (
    <div className="space-y-4 rounded-xl border border-border bg-background p-4">
      {saved && phase !== "recording" && (
        player.isError
          ? <p className="text-[15px] text-destructive">The recording could not be opened. Reload the page to try again.</p>
          : <audio controls preload="metadata" src={player.data} className="w-full" aria-label={`Recording, ${clock(saved.seconds)}`} />
      )}
      {readOnly && !saved && <p className="text-base text-muted-foreground">No recording</p>}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-4">
          {phase === "recording" ? (
            <>
              <Button variant="destructive" size="lg" onClick={() => recorder.current?.stop()}><Square aria-hidden className="h-4 w-4" /> Stop</Button>
              <p className="font-sans text-base tabular-nums" role="timer">{clock(seconds)} of {clock(limit)}</p>
            </>
          ) : (
            <>
              <Button variant={saved ? "outline" : "primary"} size="lg" loading={phase === "sending"} onClick={() => void start()}>
                <Mic aria-hidden className="h-5 w-5" /> {phase === "sending" ? "Sending" : saved ? "Record again" : "Record"}
              </Button>
              {unsent
                ? <Button size="lg" onClick={() => void send(unsent.blob, unsent.seconds)}>Send again</Button>
                : <p className="font-sans text-sm text-muted-foreground">Up to {clock(limit)}</p>}
            </>
          )}
        </div>
      )}
      {problem && <p role="alert" className="text-[15px] leading-relaxed text-destructive">{problem}</p>}
    </div>
  )
}
