import { create } from "zustand"
import type { PlacementTarget } from "../utils/lesson-placement"

export type CreateMode = "curate" | "make"

/** A spot in the lesson that is waiting for a card being made in Add Card. */
export interface PendingPlacement {
  target: PlacementTarget
  /** Set once the card exists in the library. */
  libraryCardId?: string
}

interface CreateModeState {
  mode: CreateMode
  pendingPlacement: PendingPlacement | null
  setMode: (mode: CreateMode) => void
  /** Opens Add Card and remembers where the finished card should go. */
  makeCardFor: (target: PlacementTarget) => void
  setPendingPlacement: (pending: PendingPlacement | null) => void
}

export const useCreateModeStore = create<CreateModeState>((set) => ({
  mode: "curate",
  pendingPlacement: null,
  setMode: (mode) => set({ mode }),
  makeCardFor: (target) => set({ mode: "make", pendingPlacement: { target } }),
  setPendingPlacement: (pendingPlacement) => set({ pendingPlacement }),
}))
