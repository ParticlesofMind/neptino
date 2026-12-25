"use client"

import { useMemo, type ReactNode } from "react"
import { createStore } from "zustand/vanilla"
import type { DroppedCard } from "@/components/coursebuilder/create/types"
import { LessonCard, LessonWorkProvider, type LessonWork } from "@/components/student/lesson-card"
import { Framed } from "@/components/student/lesson-pages"
import type { LessonStep } from "@/components/student/lesson-steps"
import { DEFAULT_PAGE_CONFIG } from "@/lib/page-config"
import { newCardWork, type WorkStore } from "@/lib/student-work/work-store"

/** Answers stay on this page: handing in marks the card at once and sends nothing anywhere. */
function bookStore() {
  return createStore<WorkStore>((set, get) => ({
    cards: {},
    change: (cardId, response) => set({ cards: { ...get().cards, [cardId]: { ...(get().cards[cardId] ?? newCardWork), response } } }),
    handIn: async (cardId) => {
      set({ cards: { ...get().cards, [cardId]: { ...(get().cards[cardId] ?? newCardWork), status: "handed_in" } } })
      return true
    },
    settle: () => undefined,
    adopt: () => undefined,
    saveNow: () => undefined,
  }))
}

/** Every card in the book answers as it would in a lesson, with the answers kept here. */
export function BookWork({ children }: { children: ReactNode }) {
  const value = useMemo<LessonWork>(() => ({
    courseId: "card-book",
    studentId: "reader",
    store: bookStore(),
    isPreview: false,
    getContext: () => null,
    refresh: () => undefined,
  }), [])
  return <LessonWorkProvider value={value}>{children}</LessonWorkProvider>
}

const PAGE = DEFAULT_PAGE_CONFIG
const BAND = 24
/** The A4 sheet a lesson is laid out on for a computer, as lesson-pages draws it. */
export const SHEET = { width: PAGE.widthPx, height: PAGE.heightPx, inner: PAGE.widthPx - PAGE.margins.left - PAGE.margins.right }

const STEP: LessonStep = { id: "book", title: "", topic: "", objective: "", block: "", areas: [] }

/** A card on a page of the Shakespeare course, at the size it really has on a computer. The sheet grows if the card needs more. The card stands alone: the part name that the first card of a part carries in a lesson is left off. */
export function OnPage({ card, sideways = false }: { card: DroppedCard; sideways?: boolean }) {
  const width = sideways ? SHEET.height : SHEET.width
  const height = sideways ? SHEET.width : SHEET.height
  const inner = width - PAGE.margins.left - PAGE.margins.right
  return (
    <div data-format="pages" className="relative shrink-0 [--picture-height:40rem]" style={{ width }}>
      <div className="flex flex-col justify-between bg-white shadow-md ring-1 ring-neutral-200" style={{ minHeight: height }}>
        <div className="flex shrink-0 items-center justify-between gap-6 border-b border-border px-5 font-sans text-sm" style={{ height: PAGE.margins.top - BAND }}>
          <span className="truncate font-semibold">Shakespeare in Love</span>
          <span className="shrink-0 text-muted-foreground">Nora Whitfield</span>
        </div>
        <div className="mx-auto w-full flex-1 py-6" style={{ width: inner }}>
          <Framed card={card} part={null} step={STEP} topic="" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-6 border-t border-border px-5 font-sans text-sm text-muted-foreground" style={{ height: PAGE.margins.bottom - BAND }}>
          <span className="truncate">Across the river · Where he stood</span>
          <span className="tabular-nums">2</span>
        </div>
      </div>
    </div>
  )
}

/** The same card on a phone, the width of an iPhone, as the lesson flows there. */
export function OnPhone({ card }: { card: DroppedCard }) {
  return (
    <div className="@container/lesson w-[390px] shrink-0 overflow-hidden rounded-[2.5rem] border-[6px] border-neutral-900 bg-background shadow-xl" style={{ "--stage": "#1b3560" } as React.CSSProperties}>
      <div className="h-11 border-b border-border" />
      <div className="boxes space-y-8 px-4 pb-10 pt-5">
        <LessonCard card={card} />
      </div>
    </div>
  )
}
