"use client"

import { EditorSplitLayout } from "./editor-split-layout"
import { MAX_ROWS, parseDataset, readDataset, writeDataset } from "@/lib/student-work/dataset"
import { PasteOrFile } from "./paste-or-file"
import { StudentPreview } from "./student-preview"
import {
  StudioInput,
  StudioSection,
  StudioSelect,
  StudioTextarea,
} from "./studio-primitives"

interface DatasetEditorProps {
  content: Record<string, unknown>
  onChange: (key: string, value: unknown) => void
}

export function DatasetEditor({ content, onChange }: DatasetEditorProps) {
  const title = typeof content.title === "string" ? content.title : ""
  const source = typeof content.source === "string" ? content.source : ""
  const schemaVersion = typeof content.schemaVersion === "string" ? content.schemaVersion : "v1"
  const table = readDataset(content)
  const format = typeof content.format === "string" ? content.format : "csv"
  const refreshCadence = typeof content.refreshCadence === "string" ? content.refreshCadence : "manual"
  const description = typeof content.description === "string" ? content.description : ""

  return (
    <EditorSplitLayout
      sidebar={(
        <div className="flex h-full flex-col overflow-auto bg-white">
          <StudioSection className="pt-4" noBorder>
            <StudioInput
              label="Title"
              value={title}
              onChange={(e) => onChange("title", e.target.value)}
            />
            <StudioTextarea
              label="Description"
              value={description}
              rows={3}
              placeholder="What does this dataset contain?"
              onChange={(e) => onChange("description", e.target.value)}
            />
            <PasteOrFile
              label="Data"
              hint={`Paste cells from a spreadsheet. The first row names the columns. Up to ${MAX_ROWS} rows.`}
              accept=".csv,.tsv,.txt,.json,text/csv,application/json"
              status={table.rows.length > 0 ? `${table.rows.length} rows, ${table.fields.length} columns` : "No data yet"}
              problem="That could not be read as rows and columns."
              read={(text) => {
                const next = parseDataset(text)
                if (next) Object.entries(writeDataset(next)).forEach(([key, value]) => onChange(key, value))
                return next !== null
              }}
            />
            <StudioInput
              label="Source URL or table name"
              value={source}
              placeholder="https://... or database.table_name"
              onChange={(e) => onChange("source", e.target.value)}
            />

            <div className="grid grid-cols-2 gap-3">
              <StudioSelect
                label="Format"
                value={format}
                onChange={(e) => onChange("format", e.target.value)}
              >
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
                <option value="parquet">Parquet</option>
                <option value="sql">SQL table</option>
                <option value="api">API endpoint</option>
              </StudioSelect>
              <StudioInput
                label="Schema version"
                value={schemaVersion}
                placeholder="v1"
                onChange={(e) => onChange("schemaVersion", e.target.value)}
              />
            </div>

            <StudioSelect
              label="Refresh cadence"
              value={refreshCadence}
              onChange={(e) => onChange("refreshCadence", e.target.value)}
            >
              <option value="manual">Manual</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </StudioSelect>
          </StudioSection>
        </div>
      )}
      preview={<StudentPreview cardType="dataset" content={content} onTitleChange={(next) => onChange("title", next)} />}
    />
  )
}
