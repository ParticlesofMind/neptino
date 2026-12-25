"use client"

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react"
import { Minus, Plus } from "lucide-react"
import { CONTROL_CLASS, CONTROL_HEIGHT_CLASS } from "@/components/ui/control-styles"
import { Input, Select, Textarea } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const LABEL_CLASS = "font-sans text-sm font-medium text-foreground"
const HINT_CLASS = "font-sans text-[13px] leading-snug text-muted-foreground"

export function StudioOptionsPanel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex h-full min-h-0 flex-col overflow-y-auto bg-background", className)}>{children}</div>
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className={LABEL_CLASS}>{children}</p>
}

interface StudioSectionProps {
  label?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  noBorder?: boolean
  priority?: "primary" | "normal" | "compact"
}

export function StudioSection({ label, description, action, children, className, noBorder, priority = "normal" }: StudioSectionProps) {
  return (
    <section className={cn("space-y-4 px-4", priority === "compact" ? "py-3" : "py-5", !noBorder && "border-b border-border", className)}>
      {(label || action) && (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {label && <h3 className="font-sans text-base font-semibold">{label}</h3>}
            {description && <p className={cn("mt-0.5", HINT_CLASS)}>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function StudioFieldGrid({ children, columns = 2, className }: { children: ReactNode; columns?: 2 | 3; className?: string }) {
  return <div className={cn("grid gap-3", columns === 3 ? "grid-cols-3" : "grid-cols-1 min-[400px]:grid-cols-2", className)}>{children}</div>
}

function LabelRow({ id, label, badge, icon, required }: { id: string; label?: string; badge?: string; icon?: ReactNode; required?: boolean }) {
  if (!label && !badge) return null
  return (
    <div className="flex items-center gap-1.5">
      {icon && <span className="flex items-center text-muted-foreground">{icon}</span>}
      {label && <label htmlFor={id} className={LABEL_CLASS}>{label}</label>}
      {badge && <span className={cn("font-sans text-[13px]", required ? "text-destructive" : "text-muted-foreground")}>{badge}</span>}
    </div>
  )
}

interface StudioInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  badge?: string
  badgeVariant?: "required" | "optional" | "info"
  icon?: ReactNode
}

export function StudioInput({ label, hint, badge, badgeVariant = "required", icon, id, ...props }: StudioInputProps) {
  const ownId = useId()
  const controlId = id ?? ownId
  return (
    <div className="space-y-1.5">
      <LabelRow id={controlId} label={label} badge={badge} icon={icon} required={badgeVariant === "required"} />
      <Input id={controlId} {...props} />
      {hint && <p className={HINT_CLASS}>{hint}</p>}
    </div>
  )
}

interface StudioTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
  icon?: ReactNode
  badge?: string
}

export function StudioTextarea({ label, hint, icon, badge, id, ...props }: StudioTextareaProps) {
  const ownId = useId()
  const controlId = id ?? ownId
  return (
    <div className="space-y-1.5">
      <LabelRow id={controlId} label={label} badge={badge} icon={icon} />
      <Textarea id={controlId} {...props} />
      {hint && <p className={HINT_CLASS}>{hint}</p>}
    </div>
  )
}

interface StudioSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  hint?: string
}

export function StudioSelect({ label, hint, id, children, ...props }: StudioSelectProps) {
  const ownId = useId()
  const controlId = id ?? ownId
  return (
    <div className="space-y-1.5">
      <LabelRow id={controlId} label={label} />
      <Select id={controlId} {...props}>{children}</Select>
      {hint && <p className={HINT_CLASS}>{hint}</p>}
    </div>
  )
}

interface StudioNumberInputProps {
  label?: string
  hint?: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
}

export function StudioNumberInput({ label, hint, value, onChange, min = 0, max = Infinity, step = 1, unit }: StudioNumberInputProps) {
  const id = useId()
  const nudge = (by: number) => onChange(Math.min(max, Math.max(min, Number((value + by).toFixed(10)))))
  const buttonClass = "flex w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary pointer-coarse:w-11"
  return (
    <div className="space-y-1.5">
      <LabelRow id={id} label={label} />
      <div className={cn(CONTROL_CLASS, CONTROL_HEIGHT_CLASS, "flex items-stretch overflow-hidden focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20")}>
        <button type="button" aria-label={`Less${label ? ` ${label}` : ""}`} onClick={() => nudge(-step)} className={buttonClass}><Minus aria-hidden className="h-4 w-4" /></button>
        <input
          id={id}
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
          className="min-w-0 flex-1 bg-transparent px-1 text-center tabular-nums outline-none [appearance:textfield]"
        />
        <button type="button" aria-label={`More${label ? ` ${label}` : ""}`} onClick={() => nudge(step)} className={buttonClass}><Plus aria-hidden className="h-4 w-4" /></button>
      </div>
      {(unit || hint) && <p className={HINT_CLASS}>{unit ?? hint}</p>}
    </div>
  )
}

interface StudioSliderProps {
  label?: string
  value: number
  min: number
  max: number
  step?: number
  format?: (v: number) => string
  onChange: (value: number) => void
}

export function StudioSlider({ label, value, min, max, step = 1, format, onChange }: StudioSliderProps) {
  const id = useId()
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <LabelRow id={id} label={label} />
        <output htmlFor={id} className="font-sans text-sm tabular-nums text-muted-foreground">{format ? format(value) : value}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-8 w-full cursor-pointer accent-primary pointer-coarse:h-11"
      />
    </div>
  )
}

interface StudioToggleProps {
  label: string
  description?: string
  checked: boolean
  onChange: (value: boolean) => void
}

export function StudioToggle({ label, description, checked, onChange }: StudioToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="min-w-0">
        <span className={cn("block", LABEL_CLASS)}>{label}</span>
        {description && <span className={cn("block", HINT_CLASS)}>{description}</span>}
      </span>
      <span aria-hidden className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", checked ? "bg-primary" : "bg-input")}>
        <span className={cn("absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform", checked && "translate-x-4")} />
      </span>
    </button>
  )
}
