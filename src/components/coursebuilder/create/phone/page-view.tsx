"use client"

import { ChevronDown, ChevronUp, ZoomIn, ZoomOut } from "lucide-react"
import { useEffect, type ReactNode } from "react"
import { CanvasVirtualizer } from "../canvas/CanvasVirtualizer"
import { usePageNavigation } from "../canvas/CanvasPageNavStrip"
import { useCanvasStore } from "../store/canvasStore"
import type { CanvasRenderMode, CourseSession } from "../types"

/** The real pages at phone size, with the tools in one bar under them instead of on top of them. */
export function PhonePageView({ sessions, renderMode = "editor" }: { sessions: CourseSession[]; renderMode?: CanvasRenderMode }) {
  const zoomLevel = useCanvasStore((s) => s.zoomLevel)
  const setZoom = useCanvasStore((s) => s.setZoom)
  const resetView = useCanvasStore((s) => s.resetView)
  // Zoom is shared by every canvas, so start each visit with the whole page in view.
  useEffect(() => resetView(), [resetView])
  const { currentIndex, total, goTo } = usePageNavigation(sessions)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CanvasVirtualizer sessions={sessions} leftOverlayInset={0} rightOverlayInset={0} renderMode={renderMode} touch />
      <div className="flex h-12 shrink-0 items-center justify-between border-t border-border bg-background px-2">
        <div className="flex items-center">
          <Tool label="Previous page" disabled={currentIndex <= 0} onClick={() => goTo(currentIndex - 1)}><ChevronUp size={20} /></Tool>
          <span className="min-w-20 text-center text-sm tabular-nums">Page {currentIndex + 1} of {total}</span>
          <Tool label="Next page" disabled={currentIndex >= total - 1} onClick={() => goTo(currentIndex + 1)}><ChevronDown size={20} /></Tool>
        </div>
        <div className="flex items-center">
          <Tool label="Zoom out" disabled={zoomLevel <= 100} onClick={() => setZoom(Math.max(100, zoomLevel - 50))}><ZoomOut size={20} /></Tool>
          <button
            type="button"
            aria-label="Fit page to screen"
            onClick={() => setZoom(100)}
            className="h-11 min-w-14 rounded-lg font-sans text-sm tabular-nums active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            {zoomLevel === 100 ? "Fit" : `${zoomLevel}%`}
          </button>
          <Tool label="Zoom in" disabled={zoomLevel >= 400} onClick={() => setZoom(zoomLevel + 50)}><ZoomIn size={20} /></Tool>
        </div>
      </div>
    </div>
  )
}

function Tool({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center rounded-lg active:bg-muted disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-primary"
    >
      {children}
    </button>
  )
}
