"use client"

import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input, Select } from "@/components/ui/input"
import {
  CUSTOM_PARTITION_PRESET_ID,
  TEMPLATE_PARTITION_PRESETS,
  createNextCustomPartition,
  createPartitionState,
  getPartitionPresetId,
  resolveTemplatePartitions,
  type TemplatePartition,
} from "@/lib/curriculum/template-partitions"
import type { TemplateFieldValue } from "./template-fields"

type BlockState = Record<string, TemplateFieldValue>

/** How each task is divided, such as question, explore and synthesize. */
export function TemplateParts({ block, label, state, onChange }: { block: string; label: string; state: BlockState; onChange: (state: BlockState) => void }) {
  const preset = getPartitionPresetId(state)
  const parts = resolveTemplatePartitions(state, block)
  const save = (id: string, next?: TemplatePartition[]) => onChange({ ...state, ...(createPartitionState(block, id, next) as BlockState) })
  const saveOwn = (next: TemplatePartition[]) => save(CUSTOM_PARTITION_PRESET_ID, next)

  return (
    <div className="space-y-3">
      <Field label={label} hint={TEMPLATE_PARTITION_PRESETS.find(({ id }) => id === preset)?.description}>
        <Select value={preset} onChange={(event) => save(event.target.value, parts)}>
          {TEMPLATE_PARTITION_PRESETS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          <option value={CUSTOM_PARTITION_PRESET_ID}>Your own parts</option>
        </Select>
      </Field>
      {preset === CUSTOM_PARTITION_PRESET_ID && (
        <div className="space-y-2">
          {parts.map((part, index) => (
            <div key={part.id} className="flex gap-2">
              <Input
                aria-label={`Part ${index + 1}`}
                defaultValue={part.label}
                onChange={(event) => saveOwn(parts.with(index, { ...part, label: event.target.value }))}
              />
              <Button variant="ghost" aria-label={`Remove ${part.label}`} disabled={parts.length === 1} onClick={() => saveOwn(parts.toSpliced(index, 1))}><Trash2 aria-hidden className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button variant="outline" onClick={() => saveOwn([...parts, createNextCustomPartition(parts)])}><Plus aria-hidden className="h-4 w-4" /> Part</Button>
        </div>
      )}
    </div>
  )
}
