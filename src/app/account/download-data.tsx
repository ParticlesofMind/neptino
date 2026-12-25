"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { downloadRecording } from "@/lib/student-work/api"
import { createClient } from "@/lib/supabase/client"

function saveFile(file: Blob, name: string) {
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export function DownloadData() {
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [recordings, setRecordings] = useState<string[]>([])

  async function download() {
    setLoading(true)
    setFailed(false)
    const { data, error } = await createClient().rpc("export_my_data")
    setLoading(false)
    if (error || !data) {
      setFailed(true)
      return
    }

    saveFile(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "neptino-data.json")
    setRecordings((data as { voice_recordings?: string[] }).voice_recordings ?? [])
  }

  async function getRecording(path: string, number: number) {
    setFailed(false)
    try {
      const file = await downloadRecording(path)
      saveFile(file, `recording-${number}.${file.type.split("/")[1] ?? "webm"}`)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="mt-4">
      <Button variant="outline" onClick={download} disabled={loading}>
        {loading ? "Preparing…" : "Download my data"}
      </Button>
      {recordings.length > 0 && (
        <div className="mt-4">
          <p className="leading-relaxed text-muted-foreground">Your voice recordings are separate files:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {recordings.map((path, index) => (
              <li key={path}><Button variant="outline" onClick={() => void getRecording(path, index + 1)}>Recording {index + 1}</Button></li>
            ))}
          </ul>
        </div>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">Your data could not be downloaded. Please try again.</p>
      )}
    </div>
  )
}
