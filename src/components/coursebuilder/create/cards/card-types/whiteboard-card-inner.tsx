"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Excalidraw, restore, serializeAsJSON } from "@excalidraw/excalidraw"
import type { ExcalidrawInitialDataState, ExcalidrawProps } from "@excalidraw/excalidraw/types"
import "@excalidraw/excalidraw/index.css"
import { useNight } from "@/lib/use-night"
import { loadWhiteboard, saveWhiteboard } from "./whiteboard-storage"

const SAVE_DELAY_MS = 600

declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string | string[]
  }
}

// Without this, Excalidraw downloads its fonts from a public CDN.
if (typeof window !== "undefined") {
  window.EXCALIDRAW_ASSET_PATH = "/vendor/excalidraw/"
}

/** A drawing as plain JSON, without images, so it is small enough for a database row. */
export interface WhiteboardScene {
  elements: Record<string, unknown>[]
  backgroundColor: string
}

export interface WhiteboardCardInnerProps {
  persistenceKey: string
  readOnly?: boolean
  /** Read once, when the board opens. Change `persistenceKey` to open another drawing. */
  initialScene?: WhiteboardScene | null
  /** Called shortly after each change. */
  onSceneChange?: (scene: WhiteboardScene) => void
}

/** A student draws on the page itself, not on a white sheet laid over it. */
const NO_SHEET = "transparent"
const WHITE = "#ffffff"

const EMPTY: ExcalidrawInitialDataState = { appState: { viewBackgroundColor: NO_SHEET } }
const PEN_IN_HAND: ExcalidrawInitialDataState = {
  appState: { viewBackgroundColor: NO_SHEET, activeTool: { type: "freedraw", customType: null, locked: false, lastActiveTool: null } },
}

function parseScene(saved: string | null): ExcalidrawInitialDataState | null {
  if (!saved) return null
  try {
    return restore(JSON.parse(saved), null, null)
  } catch {
    return null
  }
}

function fromWhiteboardScene(scene: WhiteboardScene): ExcalidrawInitialDataState | null {
  try {
    return restore(
      {
        elements: scene.elements as unknown as ExcalidrawInitialDataState["elements"],
        appState: { viewBackgroundColor: scene.backgroundColor === WHITE ? NO_SHEET : scene.backgroundColor },
      },
      null,
      null,
    )
  } catch {
    return null
  }
}

/** With `initialScene` or `onSceneChange`, the caller stores the drawing and this device keeps no copy. */
function Board({ persistenceKey, readOnly = false, initialScene, onSceneChange }: WhiteboardCardInnerProps) {
  const [callerStores] = useState(initialScene !== undefined || onSceneChange !== undefined)
  const [scene, setScene] = useState<{ data: ExcalidrawInitialDataState | null } | null>(
    () => (callerStores ? { data: initialScene ? fromWhiteboardScene(initialScene) : null } : null),
  )
  const [saveFailed, setSaveFailed] = useState(false)
  // A finger on an empty board means to draw. A mouse starts with the pointer, as in any drawing program.
  const [withFinger] = useState(() => !readOnly && callerStores && window.matchMedia("(pointer: coarse)").matches)
  const isNight = useNight()
  const pendingRef = useRef<(() => void) | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  const lastSentRef = useRef<string | null>(null)
  const onSceneChangeRef = useRef(onSceneChange)

  useEffect(() => {
    onSceneChangeRef.current = onSceneChange
  }, [onSceneChange])

  useEffect(() => {
    if (callerStores) return
    let cancelled = false
    void loadWhiteboard(persistenceKey).then((saved) => {
      if (!cancelled) setScene({ data: parseScene(saved) })
    })
    return () => {
      cancelled = true
    }
  }, [callerStores, persistenceKey])

  const flush = useCallback(() => {
    window.clearTimeout(timerRef.current)
    pendingRef.current?.()
    pendingRef.current = null
  }, [])

  useEffect(() => {
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [flush])

  const handleChange = useCallback<NonNullable<ExcalidrawProps["onChange"]>>(
    (elements, appState, files) => {
      if (readOnly) return
      pendingRef.current = () => {
        if (callerStores) {
          const next: WhiteboardScene = {
            elements: elements
              .filter((element) => !element.isDeleted && element.type !== "image")
              .map((element) => ({ ...element })),
            backgroundColor: appState.viewBackgroundColor,
          }
          // Excalidraw also reports pointer moves and selections, which are not changes to the drawing.
          const serialized = JSON.stringify(next)
          const isUntouched = lastSentRef.current === null && !initialScene && next.elements.length === 0
          if (isUntouched || serialized === lastSentRef.current) return
          lastSentRef.current = serialized
          onSceneChangeRef.current?.(next)
          return
        }
        void saveWhiteboard(persistenceKey, serializeAsJSON(elements, appState, files, "local"))
          .then((saved) => setSaveFailed(!saved))
      }
      window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(flush, SAVE_DELAY_MS)
    },
    [callerStores, flush, initialScene, persistenceKey, readOnly],
  )

  if (!scene) return <div className="h-full w-full bg-neutral-50" />

  return (
    <div className="relative h-full w-full">
      <Excalidraw
        initialData={scene.data && readOnly ? { ...scene.data, scrollToContent: true } : scene.data ?? (withFinger ? PEN_IN_HAND : callerStores ? EMPTY : null)}
        onChange={handleChange}
        viewModeEnabled={readOnly}
        zenModeEnabled={readOnly}
        theme={callerStores && isNight ? "dark" : "light"}
        UIOptions={{ canvasActions: { loadScene: false, toggleTheme: false }, tools: { image: !callerStores } }}
      />
      {saveFailed && (
        <p role="status" className="absolute inset-x-3 bottom-16 z-30 rounded-lg bg-white px-3 py-2 text-xs text-neutral-700 shadow-sm">
          This drawing can&apos;t be saved on this device.
        </p>
      )}
    </div>
  )
}

export default function WhiteboardCardInner(props: WhiteboardCardInnerProps) {
  return <Board key={props.persistenceKey} {...props} />
}
