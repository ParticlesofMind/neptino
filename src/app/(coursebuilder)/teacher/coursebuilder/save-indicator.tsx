"use client"

import { AlertCircle, Check, LoaderCircle } from "lucide-react"
import { useCourseSaveStatus } from "@/components/coursebuilder/course-save-status"

/** Tells the teacher whether their latest change has reached the server. */
export function SaveIndicator() {
  const state = useCourseSaveStatus((s) => s.state)

  return (
    <div role="status" className="flex items-center gap-1.5 whitespace-nowrap font-sans text-[13px] text-muted-foreground">
      {state === "saving" && (
        <>
          <LoaderCircle aria-hidden className="h-3.5 w-3.5 animate-spin" />
          Saving
        </>
      )}
      {state === "saved" && (
        <>
          <Check aria-hidden className="h-3.5 w-3.5" />
          Saved
        </>
      )}
      {state === "error" && (
        <span className="flex items-center gap-1.5 font-medium text-destructive">
          <AlertCircle aria-hidden className="h-3.5 w-3.5" />
          Not saved
        </span>
      )}
    </div>
  )
}
