"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { decideEnrollments } from "@/lib/student-work/api"
import type { ClassStudent, ClassWork } from "./use-class-work"

const FAILED = "That didn't save. Check your connection and try again."

function Person({ student }: { student: ClassStudent }) {
  return (
    <span className="min-w-0 flex-1 basis-40">
      <span className="block text-base font-medium leading-snug [overflow-wrap:anywhere]">{student.name}</span>
      {student.email !== student.name && <span className="mt-0.5 block text-[15px] text-muted-foreground [overflow-wrap:anywhere]">{student.email}</span>}
    </span>
  )
}

/** Students waiting to get in, and those turned away, who can still be let in. */
export function JoinRequests({ courseId, classWork, onDecided }: { courseId: string; classWork: ClassWork; onDecided: () => Promise<unknown> }) {
  const { pending, declined } = classWork
  const decide = useMutation({
    mutationFn: ({ students, accept }: { students: ClassStudent[]; accept: boolean }) =>
      decideEnrollments(courseId, students.map(({ id }) => id), accept),
    // Wait for the new list, so nobody can be decided on twice.
    onSettled: onDecided,
  })
  if (pending.length === 0 && declined.length === 0) return null

  const button = (label: string, student: ClassStudent, accept: boolean) => (
    <Button variant={accept ? "primary" : "outline"} aria-label={`${label} ${student.name}`} disabled={decide.isPending} onClick={() => decide.mutate({ students: [student], accept })}>
      {label}
    </Button>
  )
  return (
    <section aria-label="Requests to join" className="space-y-3">
      {pending.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg">Waiting to join ({pending.length})</h3>
            {pending.length > 1 && <Button variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ students: pending, accept: true })}>Approve all</Button>}
          </div>
          <ul className="divide-y divide-border rounded-2xl border border-border">
            {pending.map((student) => (
              <li key={student.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Person student={student} />
                <span className="flex gap-2">{button("Decline", student, false)}{button("Approve", student, true)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {decide.isError && <p role="alert" className="text-[15px] text-destructive">{FAILED}</p>}
      {declined.length > 0 && (
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[15px] font-medium text-muted-foreground">Without access ({declined.length})</summary>
          <ul className="divide-y divide-border rounded-2xl border border-border">
            {declined.map((student) => (
              <li key={student.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Person student={student} />
                {button("Approve", student, true)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

export function RemoveStudent({ courseId, student, onRemoved }: { courseId: string; student: ClassStudent; onRemoved: () => void }) {
  const [asking, setAsking] = useState(false)
  const remove = useMutation({ mutationFn: () => decideEnrollments(courseId, [student.id], false), onSuccess: onRemoved })
  return (
    <div className="mt-8">
      <Button variant="outline" onClick={() => setAsking(true)}>Remove from course</Button>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title={`Remove ${student.name}?`}
        footer={(
          <>
            <Button variant="outline" onClick={() => setAsking(false)}>Keep</Button>
            <Button variant="destructive" loading={remove.isPending} onClick={() => remove.mutate()}>Remove</Button>
          </>
        )}
      >
        <p className="text-base leading-relaxed">They can no longer open this course, also not with the link. Their work is kept, and you can let them back in from Launch.</p>
        {remove.isError && <p role="alert" className="mt-3 text-[15px] text-destructive">{FAILED}</p>}
      </Dialog>
    </div>
  )
}
