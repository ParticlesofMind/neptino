/**
 * Holds a student's answers while they work and saves them in the background.
 *
 * Each change is copied to the device first and then sent, so a lost connection
 * or a closed tab does not lose work: the copy is picked up again next time.
 */

import { createStore, type StoreApi } from "zustand/vanilla"
import { saveWork, type WorkRow } from "./api"
import { emptyResponse, type StudentResponse } from "./response"

export interface CardWork {
  response: StudentResponse
  status: "draft" | "handed_in"
  revision: number
  feedback: string | null
  /** Changed here and not yet saved. */
  dirty: boolean
  problem: string | null
  /** The same answer was changed on another device. */
  conflict: boolean
}

export interface WorkStore {
  cards: Record<string, CardWork>
  change: (cardId: string, response: StudentResponse) => void
  handIn: (cardId: string) => Promise<boolean>
  /** Settles a conflict by keeping this device's answer or the saved one. */
  settle: (cardId: string, saved: WorkRow | undefined, keepMine: boolean) => void
  adopt: (rows: WorkRow[]) => void
  saveNow: () => void
}

const SAVE_DELAY_MS = 900
const RETRY_DELAY_MS = 6_000
const CONFLICT = "PT409"
const REFUSED = new Set(["42501", "22023", "55000"])

export const newCardWork: CardWork = {
  response: emptyResponse, status: "draft", revision: 0, feedback: null, dirty: false, problem: null, conflict: false,
}

function fromRow(row: WorkRow): CardWork {
  return { ...newCardWork, response: row.response, status: row.status, revision: row.revision, feedback: row.feedback }
}

interface LocalCopy {
  response: StudentResponse
  revision: number
}

function localCopies(prefix: string) {
  const attempt = <T,>(action: () => T): T | null => {
    // Storage can be full or blocked. Saving to the server still works then.
    try { return action() } catch { return null }
  }
  return {
    read: (cardId: string) => attempt(() => JSON.parse(localStorage.getItem(prefix + cardId) ?? "null") as LocalCopy | null),
    write: (cardId: string, copy: LocalCopy) => attempt(() => localStorage.setItem(prefix + cardId, JSON.stringify(copy))),
    clear: (cardId: string) => attempt(() => localStorage.removeItem(prefix + cardId)),
    cardIds: () => attempt(() => Object.keys(localStorage).filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length))) ?? [],
  }
}

export function createWorkStore({ courseId, studentId, rows }: {
  courseId: string
  studentId: string
  rows: WorkRow[]
}): StoreApi<WorkStore> {
  const copies = localCopies(`neptino:work:${studentId}:${courseId}:`)
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const sending = new Map<string, Promise<boolean>>()

  const store = createStore<WorkStore>()((set, get) => {
    const card = (cardId: string) => get().cards[cardId] ?? newCardWork
    const patch = (cardId: string, change: Partial<CardWork>) =>
      set((state) => ({ cards: { ...state.cards, [cardId]: { ...(state.cards[cardId] ?? newCardWork), ...change } } }))

    const schedule = (cardId: string, delay: number) => {
      clearTimeout(timers.get(cardId))
      timers.set(cardId, setTimeout(() => void send(cardId, false), delay))
    }

    async function sendOnce(cardId: string, handIn: boolean): Promise<boolean> {
      const { response, revision } = card(cardId)
      try {
        const row = await saveWork({ courseId, cardId, response, revision, handIn })
        const changedSince = !handIn && card(cardId).response !== response
        patch(cardId, { revision: row.revision, status: row.status, dirty: changedSince, problem: null, conflict: false })
        if (changedSince) {
          copies.write(cardId, { response: card(cardId).response, revision: row.revision })
          schedule(cardId, SAVE_DELAY_MS)
        } else {
          copies.clear(cardId)
        }
        return true
      } catch (cause) {
        const { code, message } = (cause ?? {}) as { code?: string; message?: string }
        if (code === CONFLICT) {
          patch(cardId, { conflict: true, dirty: true, problem: null })
        } else if (code && REFUSED.has(code)) {
          patch(cardId, { dirty: true, problem: message ?? "This could not be saved." })
        } else {
          patch(cardId, { dirty: true, problem: "Not saved yet. Your answer is kept on this device and will be sent when you are back online." })
          schedule(cardId, RETRY_DELAY_MS)
        }
        return false
      }
    }

    /** One request at a time per card, so revisions stay in step. */
    async function send(cardId: string, handIn: boolean): Promise<boolean> {
      clearTimeout(timers.get(cardId))
      await sending.get(cardId)
      const { dirty, conflict, status } = card(cardId)
      if (conflict || status === "handed_in" || (!dirty && !handIn)) return false
      const request = sendOnce(cardId, handIn).finally(() => sending.delete(cardId))
      sending.set(cardId, request)
      return request
    }

    return {
      cards: Object.fromEntries(rows.map((row) => [row.card_id, fromRow(row)])),

      change: (cardId, response) => {
        const { status, revision, conflict } = card(cardId)
        if (status === "handed_in") return
        patch(cardId, { response, dirty: true })
        copies.write(cardId, { response, revision })
        if (!conflict) schedule(cardId, SAVE_DELAY_MS)
      },

      handIn: (cardId) => send(cardId, true),

      settle: (cardId, saved, keepMine) => {
        const mine = card(cardId).response
        copies.clear(cardId)
        set((state) => ({ cards: { ...state.cards, [cardId]: saved ? fromRow(saved) : newCardWork } }))
        if (keepMine) get().change(cardId, mine)
      },

      adopt: (latest) => {
        const cards = { ...get().cards }
        for (const row of latest) {
          const held = cards[row.card_id]
          if (held?.dirty || sending.has(row.card_id) || (held && held.revision > row.revision)) continue
          cards[row.card_id] = fromRow(row)
        }
        set({ cards })
      },

      saveNow: () => {
        for (const [cardId, { dirty }] of Object.entries(get().cards)) {
          if (dirty) void send(cardId, false)
        }
      },
    }
  })

  // Pick up answers that never reached the server.
  for (const cardId of copies.cardIds()) {
    const copy = copies.read(cardId)
    const held = store.getState().cards[cardId] ?? newCardWork
    if (!copy || held.status === "handed_in") {
      copies.clear(cardId)
      continue
    }
    store.setState((state) => ({
      cards: { ...state.cards, [cardId]: { ...held, response: copy.response, revision: copy.revision, dirty: true } },
    }))
  }
  store.getState().saveNow()

  return store
}
