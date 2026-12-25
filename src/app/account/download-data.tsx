"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"

export function DownloadData() {
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  async function download() {
    setLoading(true)
    setFailed(false)
    const { data, error } = await createClient().rpc("export_my_data")
    setLoading(false)
    if (error || !data) {
      setFailed(true)
      return
    }

    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }))
    const link = document.createElement("a")
    link.href = url
    link.download = "neptino-data.json"
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mt-4">
      <Button variant="outline" onClick={download} disabled={loading}>
        {loading ? "Preparing…" : "Download my data"}
      </Button>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">Your data could not be downloaded. Please try again.</p>
      )}
    </div>
  )
}
