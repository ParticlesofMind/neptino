"use client"

import { useState } from "react"
import { SetupColumn, SetupPanelLayout, SetupSection } from "@/components/coursebuilder"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input, Select } from "@/components/ui/input"
import { BUILT_IN_TEMPLATES, changeTemplate, customise, removeTemplate, TYPE_LABELS, assignEverywhere, usesTemplate, type CourseTemplate, type TemplatePlan } from "./course-templates"
import { BLOCK_FIELDS, type BlockId, type TemplateFieldValue } from "./template-fields"
import { BLOCK_LABELS, TemplateOutline } from "./template-outline"
import { TemplateParts } from "./template-parts"
import { useCourseTemplates } from "./use-course-templates"

const lessonCount = (count: number) => `${count} ${count === 1 ? "lesson" : "lessons"}`

export function TemplatesSection({ courseId }: { courseId: string | null }) {
  const { plan, change } = useCourseTemplates(courseId)
  const [openId, setOpenId] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ text: string; plan: TemplatePlan; openId: string } | null>(null)

  const all = [...BUILT_IN_TEMPLATES, ...(plan?.templates ?? [])]
  const open = all.find(({ id }) => id === (openId ?? plan?.activeId)) ?? all[0]

  function edit(next: CourseTemplate) {
    if (!plan) return
    setUndo(null)
    change(changeTemplate(plan, next))
  }
  function replace(next: TemplatePlan, id: string, text: string) {
    if (!plan) return
    setUndo({ text, plan, openId: open.id })
    change(next)
    setOpenId(id)
  }

  return (
    <SetupSection title="Templates" description="What is on each page of a lesson, and how its tasks are divided.">
      <SetupPanelLayout>
        <SetupColumn className="space-y-6">
          {plan && (
            <>
              <Field label="Template">
                <Select value={open.id} onChange={(event) => setOpenId(event.target.value)}>
                  {all.map(({ id, label, builtIn }) => <option key={id} value={id}>{builtIn ? label : `${label} (yours)`}</option>)}
                </Select>
              </Field>
              <Usage
                plan={plan}
                template={open}
                onUseEverywhere={() => replace(assignEverywhere(plan, open), open.id, `Every lesson now uses ${open.label}.`)}
              />
              {undo && (
                <div role="status" className="flex items-center justify-between gap-3 rounded-xl bg-surface py-2 pl-4 pr-2">
                  <p className="text-[15px]">{undo.text}</p>
                  <Button variant="outline" onClick={() => { change(undo.plan); setOpenId(undo.openId); setUndo(null) }}>Undo</Button>
                </div>
              )}
              {open.builtIn ? (
                <div className="space-y-3">
                  <p className="text-[15px] leading-relaxed text-muted-foreground">This is a standard template. To change it, make your own version. Lessons that use the standard one will use yours.</p>
                  <Button onClick={() => { const id = crypto.randomUUID(); replace(customise(plan, open, id), id, "Your own version is ready to change.") }}>Make my own version</Button>
                </div>
              ) : (
                <>
                  <TemplateForm key={open.id} template={open} onChange={edit} />
                  <Button
                    variant="outline"
                    onClick={() => { const next = removeTemplate(plan, open); replace(next, BUILT_IN_TEMPLATES.find(({ type }) => type === open.type)!.id, `${open.label} is removed.`) }}
                  >
                    Remove this template
                  </Button>
                </>
              )}
            </>
          )}
        </SetupColumn>
        <SetupColumn>{plan && <TemplateOutline template={open} />}</SetupColumn>
      </SetupPanelLayout>
    </SetupSection>
  )
}

function Usage({ plan, template, onUseEverywhere }: { plan: TemplatePlan; template: CourseTemplate; onUseEverywhere: () => void }) {
  const total = plan.lessons.length
  if (total === 0) return <p className="text-[15px] text-muted-foreground">Lessons you add will show up here.</p>
  const used = plan.lessons.filter((lesson) => usesTemplate(lesson, template)).length
  if (used === total) return <p className="text-[15px] text-muted-foreground">Every lesson uses this template.</p>
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-[15px] text-muted-foreground">{used === 0 ? "No lesson uses this template yet." : `Used by ${used} of ${lessonCount(total)}.`}</p>
      <Button variant="outline" onClick={onUseEverywhere}>Use for every lesson</Button>
    </div>
  )
}

function TemplateForm({ template, onChange }: { template: CourseTemplate; onChange: (template: CourseTemplate) => void }) {
  const state = template.fieldState ?? {}
  const setBlock = (block: BlockId, next: Record<string, TemplateFieldValue>) => onChange({ ...template, fieldState: { ...state, [block]: next } })

  return (
    <>
      <Field label="Name" hint={`Based on ${TYPE_LABELS[template.type].toLowerCase()}.`}>
        <Input value={template.label} onChange={(event) => onChange({ ...template, label: event.target.value })} />
      </Field>
      {template.blocks.map((block) => {
        if (block === "content" || block === "assignment") {
          return <TemplateParts key={block} block={block} label={block === "content" ? "Parts of each task" : "Parts of each assignment"} state={state[block] ?? {}} onChange={(next) => setBlock(block, next)} />
        }
        const optional = BLOCK_FIELDS[block].filter(({ required, forTypes }) => !required && forTypes.includes(template.type))
        if (optional.length === 0) return null
        return (
          <fieldset key={block}>
            <legend className="mb-1 text-sm font-medium">{BLOCK_LABELS[block]}</legend>
            <div className="grid grid-cols-2 gap-x-4">
              {optional.map(({ key, label }) => (
                <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
                  <input type="checkbox" checked={state[block]?.[key] === true} onChange={(event) => setBlock(block, { ...state[block], [key]: event.target.checked })} className="h-5 w-5 accent-primary" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
      <p className="text-[15px] leading-relaxed text-muted-foreground">If you take a part away, the cards in it are kept but hidden until you bring the part back.</p>
    </>
  )
}
