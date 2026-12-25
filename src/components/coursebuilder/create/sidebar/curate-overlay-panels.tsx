"use client"

import { FilesBrowser } from "@/components/coursebuilder/create/sidebar/FilesBrowser"
import { CreateAtlasSidebar } from "@/components/coursebuilder/create/sidebar/create-atlas-sidebar"

const HANDLE_INSET = 16

interface CurateOverlayPanelsProps {
  filesWidth: number
  atlasWidth: number
  onResizeFilesStart: (event: React.MouseEvent) => void
  onResizeAtlasStart: (event: React.MouseEvent) => void
  onOpenFiles: () => void
  onOpenAtlas: () => void
  rightAttachedSlot?: React.ReactNode
}

export function getCurateOverlayInset(width: number): number {
  return width > 0 ? width + HANDLE_INSET : 0
}

export function CurateOverlayPanels({
  filesWidth,
  atlasWidth,
  onResizeFilesStart,
  onResizeAtlasStart,
  onOpenFiles,
  onOpenAtlas,
  rightAttachedSlot,
}: CurateOverlayPanelsProps) {
  const filesCollapsed = filesWidth === 0
  const atlasCollapsed = atlasWidth === 0

  return (
    <>
      <div className="absolute inset-y-0 left-0 z-20 flex">
        <div
          data-testid="curate-files-panel"
          style={{ width: filesWidth }}
          className="relative flex h-full flex-col overflow-hidden bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.04)]"
        >
          <FilesBrowser />
        </div>

        {/* Drag handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize cards panel"
          data-testid="resize-files-panel-handle"
          title={filesCollapsed ? "Drag or click to open cards" : "Resize cards panel"}
          className={[
            "group relative z-30 cursor-col-resize",
            filesCollapsed ? "w-4" : "-mx-1 w-3",
          ].join(" ")}
          onMouseDown={onResizeFilesStart}
          onClick={() => {
            if (filesCollapsed) onOpenFiles()
          }}
        >
          <div className={[
            "pointer-events-none absolute left-1/2 top-1/2 h-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-1 ring-neutral-300/70 transition-all group-hover:ring-neutral-500/60",
            filesCollapsed ? "w-3 shadow-sm" : "w-2 group-hover:w-2.5",
          ].join(" ")} />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-300/90 transition-colors group-hover:bg-neutral-600/80" />
        </div>
      </div>

      <div className="absolute inset-y-0 right-0 z-20 flex">
        {rightAttachedSlot ? (
          <div
            data-testid="canvas-page-nav-rail"
            className="pointer-events-none absolute inset-y-0 right-full flex items-center pr-2 z-30"
          >
            <div className="pointer-events-auto">{rightAttachedSlot}</div>
          </div>
        ) : null}

        {/* Drag handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Atlas panel"
          data-testid="resize-atlas-panel-handle"
          title={atlasCollapsed ? "Drag or click to open Atlas" : "Resize Atlas panel"}
          className={[
            "group relative z-30 cursor-col-resize",
            atlasCollapsed ? "w-4" : "-mx-1 w-3",
          ].join(" ")}
          onMouseDown={onResizeAtlasStart}
          onClick={() => {
            if (atlasCollapsed) onOpenAtlas()
          }}
        >
          <div className={[
            "pointer-events-none absolute left-1/2 top-1/2 h-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-1 ring-neutral-300/70 transition-all group-hover:ring-neutral-500/60",
            atlasCollapsed ? "w-3 shadow-sm" : "w-2 group-hover:w-2.5",
          ].join(" ")} />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-300/90 transition-colors group-hover:bg-neutral-600/80" />
        </div>

        <div
          data-testid="curate-atlas-panel"
          style={{ width: atlasWidth }}
          className="relative flex h-full flex-col overflow-hidden shadow-[0_0_0_1px_rgba(0,0,0,0.04)]"
        >
          <CreateAtlasSidebar />
        </div>
      </div>
    </>
  )
}
