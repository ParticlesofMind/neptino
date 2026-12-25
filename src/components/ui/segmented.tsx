"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"

/** One choice from a short list, always visible. Built on radios, so arrow keys and screen readers work. */
export function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string
  value: V | ""
  options: ReadonlyArray<{ value: V; label: string }>
  onChange: (value: V) => void
  className?: string
}) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex rounded-lg bg-muted p-0.5", className)}>
      {options.map((option) => (
        <label key={option.value} className="relative min-w-0 flex-1 cursor-pointer">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="peer absolute inset-0 cursor-pointer opacity-0"
          />
          <span className="flex h-9 items-center justify-center truncate rounded-md px-3 font-sans text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground peer-checked:bg-background peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-primary pointer-coarse:h-10">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  )
}
