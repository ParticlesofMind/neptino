"use client"

import dynamic from "next/dynamic"
import { Field } from "@/components/ui/field"
import { Input, Select, Textarea } from "@/components/ui/input"
import { parseFields, readString } from "@/lib/student-work/card-content"
import { RichText } from "../rich-text"
import type { ActivityProps } from "./activity-props"

const WritingEditor = dynamic(() => import("./writing-editor"), { ssr: false, loading: () => <div className="h-72 rounded-[4px] border border-border" /> })
const CodeBox = dynamic(() => import("./code-box"), { ssr: false, loading: () => <div className="h-72 rounded-[4px] border border-border" /> })

const READ_CLASS = "min-h-12 max-w-[60ch] whitespace-pre-wrap border-l-2 border-foreground pl-4 leading-relaxed [overflow-wrap:anywhere]"
const WRITE_CLASS = "min-h-40 pages:min-h-28! rounded-[4px] border border-border px-4 py-3 font-serif text-[1em] leading-relaxed [field-sizing:content] hover:border-foreground focus:border-foreground"

export function ShortAnswer({ card, response, onChange, readOnly }: ActivityProps) {
  const sample = readString(card.content.sampleAnswer)
  if (readOnly) {
    return (
      <div className="space-y-3">
        <p className={READ_CLASS}>{response.text || "No answer"}</p>
        {sample && (
          <div className="mt-6 max-w-[60ch] border-t border-border pt-5">
            <p className="font-sans text-[0.72em] uppercase tracking-[0.08em] text-muted-foreground">One way to answer it</p>
            <p className="mt-1.5 leading-relaxed">{sample}</p>
          </div>
        )}
      </div>
    )
  }
  return (
    <Textarea aria-label="Your answer" value={response.text ?? ""} placeholder="Write your answer" className={WRITE_CLASS} onChange={(event) => onChange({ text: event.target.value })} />
  )
}

export function Form({ card, response, onChange, readOnly }: ActivityProps) {
  const update = (id: string, value: string) => onChange({ fields: { ...response.fields, [id]: value } })
  return (
    <div className="space-y-5">
      {parseFields(card.content.fields).map((field) => {
        const value = response.fields?.[field.id] ?? ""
        if (readOnly) {
          return (
            <div key={field.id}>
              <p className="mb-1 font-sans text-[0.72em] uppercase tracking-[0.08em] text-muted-foreground">{field.label}</p>
              <p className={READ_CLASS}>{value || "No answer"}</p>
            </div>
          )
        }
        return (
          <Field key={field.id} label={<span className="font-serif text-[1em] leading-snug">{field.label}</span>} optional={!field.required}>
            {field.type === "textarea" ? (
              <Textarea value={value} className={WRITE_CLASS} onChange={(event) => update(field.id, event.target.value)} />
            ) : field.type === "select" ? (
              <Select value={value} className="font-serif text-[1em]" onChange={(event) => update(field.id, event.target.value)}>
                <option value="">Choose one</option>
                {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
              </Select>
            ) : (
              <Input value={value} inputMode={field.type === "number" ? "decimal" : undefined} className="font-serif text-[1em]" onChange={(event) => update(field.id, event.target.value)} />
            )}
          </Field>
        )
      })}
    </div>
  )
}

export function Writing({ card, response, onChange, readOnly }: ActivityProps) {
  if (readOnly) {
    return <div className="border-l-2 border-foreground pl-4"><RichText html={response.html ?? ""} /></div>
  }
  return (
    <WritingEditor
      html={response.html ?? readString(card.content.document)}
      placeholder={readString(card.content.placeholder) || "Start writing"}
      onChange={(html) => onChange({ html })}
    />
  )
}

export function Code({ card, response, onChange, readOnly }: ActivityProps) {
  return (
    <CodeBox
      code={response.text ?? readString(card.content.code)}
      language={readString(card.content.language)}
      readOnly={readOnly}
      onChange={(text) => onChange({ text })}
    />
  )
}
