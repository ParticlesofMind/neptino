/**
 * What the AI guides have said since the page was loaded, so moving between tasks
 * keeps it. Keys hold the student as well as the card, for shared computers.
 */

import { createStore } from "zustand/vanilla"
import type { ChatTurn } from "@/lib/student-work/response"

export interface GuideTalk {
  turns: ChatTurn[]
  /** The answer the guide last responded to. */
  seen: string
  /** How often it spoke without being asked. */
  unasked: number
}

export interface GuideStore {
  talks: Record<string, GuideTalk>
  update: (key: string, change: (talk: GuideTalk) => GuideTalk) => void
}

export const newGuideTalk: GuideTalk = { turns: [], seen: "", unasked: 0 }

export const guideStore = createStore<GuideStore>()((set) => ({
  talks: {},
  update: (key, change) =>
    set(({ talks }) => ({ talks: { ...talks, [key]: change(talks[key] ?? newGuideTalk) } })),
}))
