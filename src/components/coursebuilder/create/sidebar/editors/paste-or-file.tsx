"use client"

import { useId, useState } from "react"
import { StudioTextarea } from "./studio-primitives"

/** Text pasted by the teacher, or read from a file. `read` takes it in and says whether that worked. */
export function PasteOrFile({ label, hint, accept, status, problem, read }: {
  label: string
  hint: string
  accept: string
  /** What the card holds now. */
  status: string
  problem: string
  read: (text: string) => boolean
}) {
  const id = useId()
  const [text, setText] = useState("")
  const [failed, setFailed] = useState(false)
  const take = (next: string) => {
    setText(next)
    setFailed(next.trim() !== "" && !read(next))
  }
  return (
    <div className="space-y-3">
      <StudioTextarea label={label} hint={hint} rows={5} value={text} spellCheck={false} onChange={(event) => take(event.target.value)} />
      <div className="space-y-1.5">
        <label htmlFor={id} className="font-sans text-sm font-medium">Or choose a file</label>
        <input
          id={id}
          type="file"
          accept={accept}
          className="block min-h-11 w-full font-sans text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-input file:bg-background file:px-4 file:font-medium"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void file.text().then((next) => { setText(""); setFailed(!read(next)) }, () => setFailed(true))
          }}
        />
      </div>
      <p role="status" className={`font-sans text-sm ${failed ? "text-destructive" : "text-muted-foreground"}`}>{failed ? problem : status}</p>
    </div>
  )
}
