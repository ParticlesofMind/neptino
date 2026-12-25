"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  SetupSection,
  deleteCourseById,
  DANGER_ACTION_BUTTON_CLASS,
  SECONDARY_ACTION_BUTTON_CLASS,
} from "@/components/coursebuilder"

export function AdvancedSection({ courseId }: { courseId: string | null }) {
  const router = useRouter()
  const [confirm, setConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete() {
    if (!courseId) return
    setDeleting(true)
    setDeleteError(null)
    const { error } = await deleteCourseById(courseId)
    if (error) {
      setDeleteError(error.message)
      setDeleting(false)
      return
    }
    router.push("/teacher/courses")
  }

  return (
    <SetupSection title="Delete course" description="Remove this course and everything in it.">
      <div className="max-w-2xl space-y-4 rounded-xl bg-destructive/5 p-5">
        <p className="text-[15px] text-foreground">
          Deleting a course cannot be undone.
        </p>
        {!confirm ? (
          <button
            type="button"
            disabled={!courseId}
            onClick={() => setConfirm(true)}
            className={DANGER_ACTION_BUTTON_CLASS}
          >
            Delete course
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium text-destructive">
              Delete this course for good?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className={DANGER_ACTION_BUTTON_CLASS}
              >
                {deleting ? "Deleting..." : "Yes, delete it"}
              </button>
              <button
                type="button"
                onClick={() => { setConfirm(false); setDeleteError(null) }}
                disabled={deleting}
                className={SECONDARY_ACTION_BUTTON_CLASS}
              >
                Cancel
              </button>
            </div>
            {deleteError && (
              <p className="text-xs text-destructive">{deleteError}</p>
            )}
          </div>
        )}
      </div>
    </SetupSection>
  )
}
