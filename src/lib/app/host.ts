/**
 * The site inside the iPhone app. The app draws the title, menus and buttons itself, so pages leave
 * theirs out (the `in-app` variant in globals.css), say where they are, and do what the app asks.
 */

interface Handler { postMessage: (message: AppMessage) => Promise<unknown> }

declare global {
  interface Window {
    webkit?: { messageHandlers?: { neptino?: Handler } }
    /** Called by the app's own buttons. */
    neptino?: AppCommands
  }
}

export interface AppCommands {
  /** Goes to a part of the open lesson. */
  goToPart?: (index: number) => void
  /** Switches between Setup, Canvas, Preview and Launch. */
  setStage?: (stage: string) => void
  /** Saves a course for use without a connection. */
  keepCourse?: typeof import("./keep-course").keepCourse
}

export type SaveStatus = "" | "saving" | "saved" | "failed"

export type AppMessage =
  | { type: "lesson"; current: number; parts: Array<{ title: string; block: string; tasks: number; handedIn: number }>; save: SaveStatus; next: { order: number; title: string } | null }
  | { type: "builder"; stage: string; title: string; courseId: string | null; save: SaveStatus }
  | { type: "closed" }
  /** A film has the whole screen, on its side. */
  | { type: "wide"; on: boolean }
  | { type: "record"; title: string; limit: number }

const handler = () => (typeof window === "undefined" ? undefined : window.webkit?.messageHandlers?.neptino)

export const inApp = () => handler() !== undefined

export function tellApp(message: AppMessage) {
  handler()?.postMessage(message).catch(() => undefined)
}

export interface Recording { blob: Blob; seconds: number }

/** Records with the iPhone's own recorder. Null when the person cancels. */
export async function recordInApp(title: string, limit: number): Promise<Recording | null> {
  const result = await handler()?.postMessage({ type: "record", title, limit }) as { audio: string; seconds: number } | null | undefined
  if (!result) return null
  const bytes = Uint8Array.from(atob(result.audio), (char) => char.charCodeAt(0))
  return { blob: new Blob([bytes], { type: "audio/mp4" }), seconds: result.seconds }
}
