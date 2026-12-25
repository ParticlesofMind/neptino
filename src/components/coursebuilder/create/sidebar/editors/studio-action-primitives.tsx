"use client"

import { useRef, useState, type ReactNode } from "react"

import { buttonVariants } from "@/components/ui/button"
import { CONTROL_CLASS, CONTROL_HEIGHT_CLASS } from "@/components/ui/control-styles"
import { cn } from "@/lib/utils"
import { MAKE_BLUE_ACTIVE, MAKE_BLUE_ACTIVE_SOFT, MAKE_BLUE_TEXT } from "../make-theme"
import { SectionLabel } from "./studio-input-primitives"

export interface SegmentOption<T extends string = string> {
  value: T
  label: string
  icon?: ReactNode
}

type SegmentVariant = "dark" | "blue" | "teal" | "amber" | "violet"

const SEGMENT_ACTIVE: Record<SegmentVariant, string> = {
  dark: MAKE_BLUE_ACTIVE_SOFT,
  blue: MAKE_BLUE_ACTIVE_SOFT,
  teal: MAKE_BLUE_ACTIVE_SOFT,
  amber: MAKE_BLUE_ACTIVE_SOFT,
  violet: MAKE_BLUE_ACTIVE_SOFT,
}

interface StudioSegmentProps<T extends string = string> {
  label?: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  variant?: SegmentVariant
  size?: "xs" | "sm" | "md"
}

export function StudioSegment<T extends string = string>({
  label,
  options,
  value,
  onChange,
  variant = "dark",
  size = "sm",
}: StudioSegmentProps<T>) {
  const pad = size === "xs" ? "px-2" : "px-3"
  const activeClass = SEGMENT_ACTIVE[variant]
  const useGrid = options.length >= 4

  return (
    <div className="space-y-1.5">
      {label && <SectionLabel>{label}</SectionLabel>}
      <div className={[
        "overflow-hidden rounded-lg border border-input bg-border",
        useGrid ? "grid grid-cols-2 gap-px p-px sm:grid-cols-3" : "flex",
      ].join(" ")}>
        {options.map((opt, i) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={[
                `flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 font-sans text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-11 ${pad}`,
                active ? activeClass : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                !useGrid && i > 0 ? "border-l border-input" : "",
              ].join(" ")}
            >
              {opt.icon}
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface StudioDropZoneProps {
  onDrop: (files: FileList) => void
  accept?: string
  label?: string
  hint?: string
  icon?: ReactNode
  dragging?: boolean
  compact?: boolean
}

export function StudioDropZone({ onDrop, accept, label, hint, icon, compact = false }: StudioDropZoneProps) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        onDrop(e.dataTransfer.files)
      }}
      onClick={() => inputRef.current?.click()}
      className={[
        "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed transition-all",
        compact ? "py-2.5" : "gap-2 py-5",
        dragging
          ? "border-primary bg-accent"
          : "border-neutral-200 bg-neutral-50 hover:border-neutral-300 hover:bg-white",
      ].join(" ")}
    >
      {icon && <span className={dragging ? MAKE_BLUE_TEXT : "text-neutral-300"}>{icon}</span>}
      {label && <p className="font-sans text-sm font-medium text-foreground">{label}</p>}
      {hint && <p className="font-sans text-[13px] text-muted-foreground">{hint}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) onDrop(e.target.files)
        }}
      />
    </div>
  )
}

interface StudioUrlInputProps {
  label?: string
  value: string
  placeholder?: string
  onValueChange?: (url: string) => void
  onCommit: (url: string) => void
  hint?: string
  icon?: ReactNode
  buttonLabel?: string
  commitOnChange?: boolean
}

export function StudioUrlInput({
  label,
  value,
  placeholder,
  onValueChange,
  onCommit,
  hint,
  icon,
  buttonLabel = "Load",
  commitOnChange = true,
}: StudioUrlInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center gap-1.5">
          {icon && <span className="flex items-center text-muted-foreground">{icon}</span>}
          <SectionLabel>{label}</SectionLabel>
        </div>
      )}
      <div className="flex items-stretch gap-2">
        <input
          ref={inputRef}
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            onValueChange?.(e.target.value)
            if (commitOnChange) onCommit(e.target.value)
          }}
          onBlur={(e) => onCommit(e.currentTarget.value)}
          onKeyDown={(e) => e.key === "Enter" && onCommit(e.currentTarget.value)}
          className={cn(CONTROL_CLASS, CONTROL_HEIGHT_CLASS, "min-w-0 flex-1 px-3")}
        />
        <button
          type="button"
          onClick={() => onCommit(inputRef.current?.value ?? value)}
          className={buttonVariants({ variant: "outline" })}
        >
          {buttonLabel}
        </button>
      </div>
      {hint && <p className="font-sans text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

interface PillOption<T extends string = string> {
  value: T
  label: string
}

interface StudioPillGroupProps<T extends string = string> {
  label?: string
  options: PillOption<T>[]
  value: T
  onChange: (value: T) => void
}

export function StudioPillGroup<T extends string = string>({
  label,
  options,
  value,
  onChange,
}: StudioPillGroupProps<T>) {
  return (
    <div className="space-y-1.5">
      {label && <SectionLabel>{label}</SectionLabel>}
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={[
                "min-h-9 cursor-pointer rounded-lg border px-3 font-sans text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:min-h-11",
                active ? MAKE_BLUE_ACTIVE : "border-border text-foreground hover:bg-muted",
              ].join(" ")}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface StudioIconButtonProps {
  onClick: () => void
  active?: boolean
  title: string
  children: ReactNode
  danger?: boolean
  small?: boolean
}

export function StudioIconButton({ onClick, active, title, children, danger, small }: StudioIconButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={[
        "flex items-center justify-center rounded-md transition-colors",
        small ? "h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11" : "h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11",
        active
          ? MAKE_BLUE_ACTIVE_SOFT
          : danger
            ? "text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            : "text-muted-foreground hover:bg-neutral-100 hover:text-neutral-700",
      ].join(" ")}
    >
      {children}
    </button>
  )
}

interface StudioActionButtonProps {
  onClick: () => void
  disabled?: boolean
  icon?: ReactNode
  label: string
  variant?: "ghost" | "outline" | "primary" | "danger"
  size?: "sm" | "md"
}

export function StudioActionButton({
  onClick,
  disabled,
  icon,
  label,
  variant = "outline",
  size = "sm",
}: StudioActionButtonProps) {
  const look = { ghost: "ghost", outline: "outline", primary: "primary", danger: "outline" } as const
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={buttonVariants({ variant: look[variant], size, className: variant === "danger" ? "text-destructive" : undefined })}
    >
      {icon}
      {label}
    </button>
  )
}
