"use client"

import { Children, useState, type ReactNode } from "react"
import { Segmented } from "@/components/ui/segmented"
import { buttonVariants } from "@/components/ui/button"

export type SaveStatus = "empty" | "saving" | "saved" | "error"

// Class strings for call sites that style a raw <button>. New code should use Button.
export const PRIMARY_ACTION_BUTTON_CLASS = buttonVariants({ variant: "primary" })
export const PRIMARY_ACTION_BUTTON_SM_CLASS = buttonVariants({ variant: "primary", size: "sm" })
export const SECONDARY_ACTION_BUTTON_CLASS = buttonVariants({ variant: "outline" })
export const SECONDARY_ACTION_BUTTON_SM_CLASS = buttonVariants({ variant: "outline", size: "sm" })
const QUIET_DANGER_CLASS = "text-destructive hover:border-destructive/40 hover:bg-destructive/5 focus-visible:outline-destructive"
export const DANGER_ACTION_BUTTON_CLASS = buttonVariants({ variant: "outline", className: QUIET_DANGER_CLASS })
export const DANGER_ACTION_BUTTON_SM_CLASS = buttonVariants({ variant: "outline", size: "sm", className: QUIET_DANGER_CLASS })
export const SEGMENTED_CONTROL_GROUP_CLASS = "flex rounded-lg bg-muted p-0.5"
export const SEGMENTED_CONTROL_BUTTON_BASE_CLASS = "h-9 min-w-0 flex-1 cursor-pointer truncate rounded-md px-3 font-sans text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:h-10"
export const SEGMENTED_CONTROL_BUTTON_ACTIVE_CLASS = "bg-background text-foreground shadow-sm"
export const SEGMENTED_CONTROL_BUTTON_INACTIVE_CLASS = "text-muted-foreground hover:text-foreground"
export const TOGGLE_SWITCH_TRACK_BASE_CLASS = "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition"
export const TOGGLE_SWITCH_TRACK_ON_CLASS = "bg-primary"
export const TOGGLE_SWITCH_TRACK_OFF_CLASS = "bg-foreground/20"

function formatLastSaved(ts: string | null) {
  if (!ts) return "No data submitted yet"
  return `Last Saved: ${new Date(ts).toLocaleString()}`
}

/*
 * Below lg a section is one scrolling page, as on a phone. From lg up the two
 * columns scroll on their own so the preview stays in view while editing.
 */
export function SetupSection({
  title,
  description,
  headerActions,
  children,
  className = "",
}: {
  title: string
  description?: string
  headerActions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`no-scrollbar flex h-full min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain px-4 pb-8 pt-5 sm:px-6 lg:overflow-hidden lg:px-8 lg:pb-0 lg:pt-7 ${className}`}>
      {(title || headerActions) && (
        <div className="mb-5 flex shrink-0 flex-wrap items-end justify-between gap-3 lg:mb-6">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
            {description && <p className="mt-1 max-w-[60ch] text-[15px] text-muted-foreground">{description}</p>}
          </div>
          {headerActions ? <div className="flex flex-wrap items-center gap-2">{headerActions}</div> : null}
        </div>
      )}
      {children}
    </div>
  )
}

export function SetupColumn({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`no-scrollbar min-w-0 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pb-8 [&_button:not(:disabled)]:cursor-pointer ${className}`}>
      {children}
    </div>
  )
}

const PANEL_OPTIONS = [
  { value: "config", label: "Edit" },
  { value: "preview", label: "Preview" },
] as const

export function SetupPanelLayout({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  const [panel, setPanel] = useState<"config" | "preview">("config")
  const kids = Children.toArray(children)

  return (
    <div className={`flex min-w-0 flex-col lg:min-h-0 lg:flex-1 ${className}`}>
      <Segmented
        label="Show"
        value={panel}
        options={PANEL_OPTIONS}
        onChange={setPanel}
        className="mb-6 shrink-0 sm:max-w-xs lg:hidden"
      />

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-8">
        {/* Padding and matching negative margin keep focus rings from being cut off by the scroller. */}
        <div className={`min-w-0 max-w-2xl lg:-mx-1 lg:min-h-0 lg:[&>*]:px-1 ${panel === "preview" ? "hidden lg:block" : ""}`}>
          {kids[0]}
        </div>
        <div className={`min-w-0 lg:min-h-0 lg:rounded-t-2xl lg:bg-surface lg:px-6 lg:pt-6 ${panel === "config" ? "hidden lg:block" : ""}`}>
          {kids[1]}
        </div>
      </div>
    </div>
  )
}

export function SetupPanels({
  config,
  preview,
  className = "",
  configClassName = "",
  previewClassName = "",
}: {
  config: ReactNode
  preview: ReactNode
  className?: string
  configClassName?: string
  previewClassName?: string
}) {
  return (
    <SetupPanelLayout className={className}>
      <SetupColumn className={configClassName}>{config}</SetupColumn>
      <SetupColumn className={previewClassName}>{preview}</SetupColumn>
    </SetupPanelLayout>
  )
}

export function SaveStatusBar({
  status,
  lastSavedAt,
  sticky = false,
}: {
  status: SaveStatus
  lastSavedAt: string | null
  sticky?: boolean
}) {
  const text =
    status === "saving"
      ? "Saving…"
      : status === "error"
        ? "Could not save changes"
        : formatLastSaved(lastSavedAt)

  return (
    <div className={`${sticky ? "sticky bottom-0 z-20 mt-auto" : "mt-0"} hidden bg-muted/20 pt-0 pb-2 backdrop-blur-sm md:block`}>
      <div
        className={`rounded-md border px-3 py-2 text-xs ${
          status === "error"
            ? "border-destructive/40 bg-destructive/5 text-destructive"
            : "border-border/80 bg-background text-muted-foreground"
        }`}
      >
        {text}
      </div>
    </div>
  )
}

