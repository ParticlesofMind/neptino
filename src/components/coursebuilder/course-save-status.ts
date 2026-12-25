import { create } from "zustand"

export type CourseSaveState = "idle" | "saving" | "saved" | "error"

interface CourseSaveStatusStore {
  pending: number
  state: CourseSaveState
  begin: () => void
  end: (ok: boolean) => void
}

/**
 * One save indicator for the whole builder. Every course write goes through
 * course-mutations, which reports here, so no section can fail silently.
 */
export const useCourseSaveStatus = create<CourseSaveStatusStore>((set) => ({
  pending: 0,
  state: "idle",
  begin: () => set((s) => ({ pending: s.pending + 1, state: "saving" })),
  end: (ok) =>
    set((s) => {
      const pending = Math.max(0, s.pending - 1)
      if (!ok) return { pending, state: "error" }
      return { pending, state: pending > 0 ? "saving" : "saved" }
    }),
}))
