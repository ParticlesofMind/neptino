"use client"

import { useEffect, useMemo, useState } from "react"
import { ChevronDown, ListChecks, FileText } from "lucide-react"
import { Sheet } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { useCourseStore } from "../store/courseStore"
import { useCreateModeStore } from "../store/createModeStore"
import { useMakeLibraryStore } from "../store/makeLibraryStore"
import type { CardId, CourseSession, SessionId } from "../types"
import {
  cardTitle,
  findTask,
  outlineLesson,
  type AreaTarget,
  type CardSource,
  type PlacementTarget,
} from "../utils/lesson-placement"
import { cardTypeLabel } from "./card-row"
import { CardPicker, LayoutPicker } from "./card-picker"
import { LessonOutline } from "./lesson-outline"
import { PhonePageView } from "./page-view"
import { MoveCardDialog, PlacedCardSheet } from "./placed-card-sheet"
import { PlacedCardEditor } from "../sidebar/editors/placed-card-editor"
import { useLessonPlacement, type PlacedCard } from "./use-lesson-placement"

type Open =
  | { type: "lessons" }
  | { type: "pick"; target: PlacementTarget; label: string }
  | { type: "layout"; target: AreaTarget; source: CardSource }
  | { type: "card" | "edit" | "move"; placed: PlacedCard }

const UNDO_MS = 6000

/** The canvas on a phone: one lesson at a time as a list, or its real pages. */
export function PhoneCanvas({ sessions }: { sessions: CourseSession[] }) {
  const activeSessionId = useCourseStore((s) => s.activeSessionId)
  const setActiveSession = useCourseStore((s) => s.setActiveSession)
  const makeCardFor = useCreateModeStore((s) => s.makeCardFor)
  const pending = useCreateModeStore((s) => s.pendingPlacement)
  const setPending = useCreateModeStore((s) => s.setPendingPlacement)
  const placement = useLessonPlacement()

  const [view, setView] = useState<"lesson" | "pages">("lesson")
  const [open, setOpen] = useState<Open | null>(null)
  const [removed, setRemoved] = useState<PlacedCard | null>(null)
  const session = sessions.find((entry) => entry.id === activeSessionId) ?? sessions[0]
  const close = () => setOpen(null)

  const place = (source: CardSource, target: PlacementTarget) => {
    if (placement.add(source, target)) close()
    else if (target.kind === "area") setOpen({ type: "layout", target, source })
  }

  // Coming back from Add Card: put the new card where the teacher was about to add one.
  // If it needs a layout first, it stays pending and the layout choice opens.
  const madeSource = useMemo((): CardSource | null => {
    const card = pending && useMakeLibraryStore.getState().cards.find((entry) => entry.id === pending.libraryCardId)
    return card ? { cardId: card.id as CardId, cardType: card.cardType, title: card.title, content: card.content } : null
  }, [pending])
  const { add } = placement
  useEffect(() => {
    // Read from the store, not the closure, so a repeated effect cannot place the card twice.
    if (!pending || useCreateModeStore.getState().pendingPlacement !== pending) return
    if (!madeSource || add(madeSource, pending.target)) setPending(null)
  }, [add, madeSource, pending, setPending])

  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [removed])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-surface in-app:bg-background">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background pl-4 pr-2">
        <button
          type="button"
          onClick={() => setOpen({ type: "lessons" })}
          className="flex h-11 min-w-0 flex-1 items-center gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold leading-tight">{session.title}</span>
            <span className="block text-[13px] leading-tight text-muted-foreground">Lesson {sessions.indexOf(session) + 1} of {sessions.length}</span>
          </span>
          <ChevronDown size={18} aria-hidden className="shrink-0 text-muted-foreground" />
        </button>
        <button
          type="button"
          onClick={() => setView(view === "lesson" ? "pages" : "lesson")}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 font-sans text-[15px] font-medium text-primary active:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
        >
          {view === "lesson" ? <FileText size={18} aria-hidden /> : <ListChecks size={18} aria-hidden />}
          {view === "lesson" ? "Pages" : "List"}
        </button>
      </div>

      {view === "pages" ? (
        <PhonePageView sessions={[session]} />
      ) : (
        <div key={session.id} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <LessonOutline
            session={session}
            onAdd={(target, label) => setOpen({ type: "pick", target, label })}
            onOpen={(placed) => setOpen({ type: "card", placed })}
          />
        </div>
      )}

      <Sheet open={open?.type === "lessons"} onOpenChange={(next) => { if (!next) close() }} title="Lessons">
        <ul className="px-3">
          {sessions.map((entry, index) => (
            <li key={entry.id}>
              <button
                type="button"
                aria-current={entry.id === session.id}
                onClick={() => { setActiveSession(entry.id as SessionId); close() }}
                className={cn(
                  "flex min-h-13 w-full items-center gap-3 rounded-lg px-2 text-left text-base active:bg-muted focus-visible:outline-2 focus-visible:outline-primary",
                  entry.id === session.id && "font-semibold text-primary",
                )}
              >
                <span className="w-6 shrink-0 text-center tabular-nums text-muted-foreground">{index + 1}</span>
                <span className="min-w-0 flex-1 py-2">{entry.title}</span>
                <span className="shrink-0 text-[13px] font-normal text-muted-foreground">{countLabel(entry)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      {open?.type === "pick" && (
        <CardPicker
          target={open.target}
          label={open.label}
          onPick={(source) => place(source, open.target)}
          onMakeNew={() => makeCardFor(open.target)}
          onClose={close}
        />
      )}
      {open?.type === "layout" && (
        <LayoutPicker
          source={open.source}
          onPick={(layoutType, title) => { placement.addInLayout(open.source, open.target, layoutType, title); close() }}
          onClose={close}
        />
      )}
      {madeSource && pending?.target.kind === "area" && (
        <LayoutPicker
          source={madeSource}
          onPick={(layoutType, title) => {
            placement.addInLayout(madeSource, pending.target as AreaTarget, layoutType, title)
            setPending(null)
          }}
          onClose={() => setPending(null)}
        />
      )}
      {open?.type === "card" && (
        <PlacedCardSheet
          placed={open.placed}
          position={positionOf(session, open.placed)}
          onClose={close}
          onEdit={() => setOpen({ type: "edit", placed: open.placed })}
          onMove={() => setOpen({ type: "move", placed: open.placed })}
          onShift={(by) => { placement.shift(open.placed, by); close() }}
          onRemove={() => { placement.remove(open.placed); setRemoved(open.placed); close() }}
        />
      )}
      {open?.type === "edit" && (
        <PlacedCardEditor card={open.placed.card} onSave={(content) => { placement.edit(open.placed, content); close() }} onClose={close} />
      )}
      {open?.type === "move" && (
        <MoveCardDialog
          placed={open.placed}
          sessions={sessions}
          onMove={(target) => { placement.move(open.placed, target); setActiveSession(target.sessionId); close() }}
          onClose={close}
        />
      )}

      {removed && (
        <div role="status" className="absolute inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-foreground py-1.5 pl-4 pr-1.5 text-[15px] text-background shadow-lg">
          <span className="min-w-0 truncate">Removed {cardTitle(removed.card, cardTypeLabel(removed.card.cardType))}</span>
          <button
            type="button"
            onClick={() => { placement.restore(removed); setRemoved(null) }}
            className="h-11 shrink-0 rounded-lg px-3 font-sans font-semibold focus-visible:outline-2 focus-visible:outline-background"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  )
}

function countLabel(session: CourseSession): string {
  const count = session.topics
    .flatMap((topic) => topic.objectives)
    .flatMap((objective) => objective.tasks)
    .reduce((sum, task) => sum + task.droppedCards.length, 0)
  return count === 0 ? "Empty" : count === 1 ? "1 card" : `${count} cards`
}

function positionOf(session: CourseSession, { card, at }: PlacedCard): { index: number; count: number } | null {
  if (at.kind !== "area" || !findTask(session, at.taskId)) return null
  const area = outlineLesson(session)
    .find((block) => block.key === at.blockKey)?.tasks
    .find((task) => task.id === at.taskId)?.areas
    .find((entry) => entry.target.areaKind === at.areaKind)
  if (!area) return null
  return { index: area.cards.findIndex((entry) => entry.id === card.id), count: area.cards.length }
}
