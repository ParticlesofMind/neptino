import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react"
import { Input, Select } from "@/components/ui/input"

/** Heading for a group of controls. For a single control use Field, which labels it properly. */
export function FieldLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <span className="font-sans text-sm font-medium text-foreground">{children}</span>
      {hint && <span className="ml-1.5 font-sans text-sm text-muted-foreground first-letter:uppercase">{hint}</span>}
    </div>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <Input {...props} />
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return <Select {...props} />
}

export function CharCount({ value, max }: { value: string; max: number }) {
  return (
    <p className="mt-1 text-right font-sans text-xs tabular-nums text-muted-foreground">
      {value.length}/{max}
    </p>
  )
}
