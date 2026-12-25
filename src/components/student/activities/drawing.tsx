"use client"

import dynamic from "next/dynamic"
import type { ActivityProps } from "./activity-props"

const Board = dynamic(() => import("@/components/coursebuilder/create/cards/card-types/whiteboard-card-inner"), {
  ssr: false,
  loading: () => <div className="h-full bg-muted" />,
})

export function Drawing({ courseId, card, response, onChange, readOnly }: ActivityProps) {
  if (readOnly && !response.scene) return <p className="text-base text-muted-foreground">No drawing</p>
  return (
    <div className="paper:-mx-4 paper:rounded-none paper:border-x-0 h-[65dvh] min-h-96 overflow-hidden rounded-xl border border-border bg-white">
      <Board
        // The board reads its drawing once, so handing in opens it again as a picture.
        persistenceKey={`${courseId}:${card.id}:${readOnly}`}
        readOnly={readOnly}
        initialScene={response.scene ?? null}
        onSceneChange={(scene) => onChange({ scene })}
      />
    </div>
  )
}
