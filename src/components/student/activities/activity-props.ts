import type { DroppedCard } from "@/components/coursebuilder/create/types"
import type { StudentResponse } from "@/lib/student-work/response"

/** Shared by every activity. The teacher's review shows the same components, read-only. */
export interface ActivityProps {
  courseId: string
  card: DroppedCard
  response: StudentResponse
  onChange: (response: StudentResponse) => void
  readOnly: boolean
  /** Which parts are right, once the work is handed in and the task has a key. */
  marks: boolean[] | null
}
