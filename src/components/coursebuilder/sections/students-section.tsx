"use client"

import { useRef, useState } from "react"
import { Plus, Upload, X } from "lucide-react"
import { SetupSection, useCourseSetting } from "@/components/coursebuilder"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input, Select, Textarea } from "@/components/ui/input"
import {
  addToRoster,
  isRosterEmail,
  parseRosterTable,
  readRoster,
  withStudents,
  writeRoster,
  type RosterStudent,
} from "./roster-file"
import { SectionBody } from "./section-body"

const EMPTY = { first: "", last: "", email: "", learningStyle: "", learningDifferences: "", accommodations: "" }

function AddStudentDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (student: RosterStudent) => void }) {
  const [form, setForm] = useState(EMPTY)
  const [tried, setTried] = useState(false)
  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const emailError = isRosterEmail(form.email) ? null : "Enter an email address, such as jane@school.org."

  function add() {
    setTried(true)
    if (emailError) return
    onAdd({
      id: `S-${crypto.randomUUID().slice(0, 8)}`,
      first: form.first.trim(),
      last: form.last.trim(),
      email: form.email.trim(),
      learningStyle: form.learningStyle || undefined,
      learningDifferences: form.learningDifferences || undefined,
      accommodations: form.accommodations.trim() || undefined,
    })
  }

  return (
    <Dialog open onClose={onClose} title="Add a student" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={add}>Add student</Button></>}>
      <div className="space-y-5 py-1">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name"><Input value={form.first} onChange={set("first")} autoComplete="off" /></Field>
          <Field label="Last name"><Input value={form.last} onChange={set("last")} autoComplete="off" /></Field>
        </div>
        <Field label="Email" error={tried ? emailError : null}><Input type="email" value={form.email} onChange={set("email")} autoComplete="off" /></Field>
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[15px] font-medium text-primary">Learning needs</summary>
          <div className="space-y-5 pb-2 pt-2">
            <p className="text-[15px] leading-relaxed text-muted-foreground">Other teachers at your school can see this. It isn&apos;t sent to the AI.</p>
            <Field label="Learning differences" optional>
              <Select value={form.learningDifferences} onChange={set("learningDifferences")}>
                <option value="">Not provided</option>
                <option value="none">None</option>
                <option value="identified">Identified learning differences</option>
                <option value="accommodations">IEP/504 accommodations</option>
              </Select>
            </Field>
            <Field label="Prefers to learn by" optional>
              <Select value={form.learningStyle} onChange={set("learningStyle")}>
                <option value="">Not provided</option>
                <option value="visual">Seeing</option>
                <option value="auditory">Listening</option>
                <option value="reading_writing">Reading and writing</option>
                <option value="kinesthetic">Doing</option>
                <option value="mixed">A mix</option>
              </Select>
            </Field>
            <Field label="Accommodations and notes" optional hint="Such as extra time or less reading.">
              <Textarea value={form.accommodations} onChange={set("accommodations")} />
            </Field>
          </div>
        </details>
      </div>
    </Dialog>
  )
}

function ImportDialog({ onClose, onImport }: { onClose: () => void; onImport: (students: RosterStudent[]) => void }) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function read(content: string) {
    const parsed = parseRosterTable(content)
    if ("error" in parsed) setError(parsed.error)
    else onImport(parsed.students)
  }

  return (
    <Dialog open onClose={onClose} title="Import a list" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!text.trim()} onClick={() => read(text)}>Add these students</Button></>}>
      <div className="space-y-5 py-1">
        <Field label="Paste your list" error={error} hint="One student per line: first name, last name, email.">
          <Textarea rows={5} value={text} onChange={(event) => { setText(event.target.value); setError(null) }} placeholder={"Jane, Doe, jane@school.org\nJohn, Smith, john@school.org"} />
        </Field>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,text/csv,text/tab-separated-values"
          aria-label="Choose a file"
          className="sr-only"
          tabIndex={-1}
          data-testid="roster-file-input"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (file) void file.text().then(read)
          }}
        />
        <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload aria-hidden className="h-4 w-4" /> Choose a CSV file</Button>
      </div>
    </Dialog>
  )
}

export function StudentsSection({ courseId }: { courseId: string | null }) {
  const { value: roster, change } = useCourseSetting({ courseId, column: "students_overview", read: readRoster, write: writeRoster })
  const [dialog, setDialog] = useState<"add" | "import" | null>(null)
  const [removed, setRemoved] = useState<{ student: RosterStudent; index: number } | null>(null)
  const students = roster?.students ?? []

  function add(added: RosterStudent[], method: "manual" | "upload") {
    if (roster) change(withStudents({ ...roster, method }, addToRoster(students, added)))
    setRemoved(null)
    setDialog(null)
  }

  function remove(index: number) {
    if (!roster) return
    setRemoved({ student: students[index], index })
    change(withStudents(roster, students.filter((_, position) => position !== index)))
  }

  function undo() {
    if (roster && removed) change(withStudents(roster, students.toSpliced(removed.index, 0, removed.student)))
    setRemoved(null)
  }

  return (
    <SetupSection title="Students" description="Who you are planning for. They join the course with your link, under Launch.">
      <SectionBody loading={!roster}>
        {roster && (
          <Field label="Class size" hint="The AI plans group work around this number." className="max-w-40">
            <Input
              inputMode="numeric"
              value={roster.total || ""}
              onChange={(event) => change({ ...roster, total: Math.min(9999, Number(event.target.value.replace(/\D/g, ""))) })}
            />
          </Field>
        )}

        <div className="mb-3 mt-8 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg">Your list{students.length > 0 && ` (${students.length})`}</h3>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setDialog("import")}>Import</Button>
            <Button onClick={() => setDialog("add")}><Plus aria-hidden className="h-4 w-4" /> Add</Button>
          </div>
        </div>
        {students.length === 0 ? (
          <p className="text-base leading-relaxed text-muted-foreground">Optional. Keep names here while you plan. Nobody is invited or emailed.</p>
        ) : (
          <ul className="divide-y divide-border rounded-2xl border border-border">
            {students.map((student, index) => {
              const name = `${student.first} ${student.last}`.trim() || student.email
              return (
                <li key={`${student.id}-${index}`} className="flex items-center gap-3 py-2 pl-4 pr-2">
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block text-base font-medium leading-snug">{name}</span>
                    {student.email !== name && <span className="block text-[15px] text-muted-foreground">{student.email}</span>}
                  </span>
                  <Button variant="ghost" aria-label={`Remove ${name}`} onClick={() => remove(index)} className="w-10 px-0 pointer-coarse:w-11"><X aria-hidden className="h-4 w-4" /></Button>
                </li>
              )
            })}
          </ul>
        )}
        <div role="status" className="mt-2 min-h-11">
          {removed && (
            <p className="flex items-center gap-1 text-[15px] text-muted-foreground">
              Removed {removed.student.first || removed.student.email}.
              <Button variant="ghost" className="text-primary" onClick={undo}>Undo</Button>
            </p>
          )}
        </div>
      </SectionBody>
      {dialog === "add" && <AddStudentDialog onClose={() => setDialog(null)} onAdd={(student) => add([student], "manual")} />}
      {dialog === "import" && <ImportDialog onClose={() => setDialog(null)} onImport={(list) => add(list, "upload")} />}
    </SetupSection>
  )
}
