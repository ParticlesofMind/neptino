"use client"

import { createContext, useContext, useId, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type FieldContextValue = {
  controlId: string
  hintId: string
  errorId: string
  hasHint: boolean
  invalid: boolean
}

const FieldContext = createContext<FieldContextValue | null>(null)

/** Ids for the surrounding Field, or null when a control is used on its own. */
export function useField() {
  return useContext(FieldContext)
}

/** Props that tie a control to its label, hint and error message. */
export function useFieldControlProps(own: {
  id?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling"
}) {
  const field = useField()
  if (!field) return own
  const describedBy = [own["aria-describedby"], field.hasHint && field.hintId, field.invalid && field.errorId]
    .filter(Boolean)
    .join(" ")
  return {
    id: own.id ?? field.controlId,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": own["aria-invalid"] ?? (field.invalid || undefined),
  }
}

/** Label, control, hint and error as one unit. The first control inside is the one labelled. */
export function Field({
  label,
  optional = false,
  hint,
  error,
  count,
  children,
  className,
}: {
  label: ReactNode
  optional?: boolean
  hint?: ReactNode
  error?: string | null
  /** Shown at the end of the label row, such as "12/50". */
  count?: string
  children: ReactNode
  className?: string
}) {
  const id = useId()
  const value: FieldContextValue = {
    controlId: `${id}-control`,
    hintId: `${id}-hint`,
    errorId: `${id}-error`,
    hasHint: Boolean(hint),
    invalid: Boolean(error),
  }

  return (
    <FieldContext.Provider value={value}>
      <div className={cn("min-w-0", className)}>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <label htmlFor={value.controlId} className="font-sans text-sm font-medium text-foreground">
            {label}
            {optional && <span className="ml-1.5 font-normal text-muted-foreground">Optional</span>}
          </label>
          {count && <span className="font-sans text-xs tabular-nums text-muted-foreground">{count}</span>}
        </div>
        {children}
        {error ? (
          <p id={value.errorId} role="alert" className="mt-1.5 font-sans text-[13px] text-destructive">{error}</p>
        ) : hint ? (
          <p id={value.hintId} className="mt-1.5 font-sans text-[13px] text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </FieldContext.Provider>
  )
}
