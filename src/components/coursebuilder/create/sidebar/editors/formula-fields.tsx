"use client"

import { useState } from "react"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { readNumber } from "@/lib/student-work/card-content"

export function NumberField({ label, value, onChange }: { label: string; value: unknown; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Field label={label}>
      <Input
        inputMode="decimal"
        value={draft ?? String(readNumber(value, 0))}
        onChange={(event) => {
          setDraft(event.target.value)
          const number = Number(event.target.value)
          if (event.target.value.trim() && Number.isFinite(number)) onChange(number)
        }}
        onBlur={() => setDraft(null)}
      />
    </Field>
  )
}

export function FormulaField({ label = "Formula", value, error, names, onChange }: { label?: string; value: string; error: string | null; names: string[]; onChange: (value: string) => void }) {
  return (
    <div>
      <Field label={label} error={value.trim() ? error : null}>
        <Input value={value} onChange={(event) => onChange(event.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} className="font-mono" />
      </Field>
      {names.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Add a name to the formula">
          {names.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onChange(`${value}${value && !value.endsWith(" ") ? " " : ""}${name}`)}
              className="min-h-8 cursor-pointer rounded-md bg-muted px-2.5 font-mono text-[13px] transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:min-h-11"
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
