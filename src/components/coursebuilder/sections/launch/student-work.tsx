"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react"
import { Activity, taskPrompt } from "@/components/student/activities"
import { materialTitle } from "@/components/student/material"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Textarea } from "@/components/ui/input"
import { reviewWork, type WorkRow } from "@/lib/student-work/api"
import { canHandIn, checkParts, checkResponse } from "@/lib/student-work/response"
import { RemoveStudent } from "./join-requests"
import { needsReview, type ClassStudent, type ClassTask, type ClassWork } from "./use-class-work"

const ROW = "flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left in-app:px-0 hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
const LIST = "divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background in-app:rounded-none in-app:border-x-0"
const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

function status({ card }: ClassTask, row: WorkRow | undefined): string {
  if (!row) return "Not started"
  if (!canHandIn(card)) {
    const asked = row.response.messages?.filter((turn) => turn.role === "user").length ?? 0
    return asked === 1 ? "1 question asked" : `${asked} questions asked`
  }
  if (row.status === "draft") return row.feedback ? "Given back to the student" : "Started, not handed in"
  const result = checkResponse(card, row.response)
  const when = row.handed_in_at ? `Handed in ${day.format(new Date(row.handed_in_at))}` : "Handed in"
  return result ? `${when}, ${result.correct} of ${result.total} correct` : when
}

function Review({ courseId, task, row, onSaved }: { courseId: string; task: ClassTask; row: WorkRow; onSaved: () => void }) {
  const [feedback, setFeedback] = useState(row.feedback ?? "")
  const review = useMutation({
    mutationFn: (reopen: boolean) => reviewWork(row.id, feedback, reopen),
    onSuccess: onSaved,
  })
  const prompt = taskPrompt(task.card.content)
  const handedIn = row.status === "handed_in"
  return (
    <div className="space-y-5 border-t border-border bg-surface p-4 in-app:bg-transparent in-app:px-0 sm:p-5">
      {prompt && <p className="whitespace-pre-wrap text-base leading-relaxed">{prompt}</p>}
      <div className="@container"><Activity courseId={courseId} card={task.card} response={row.response} readOnly marks={checkParts(task.card, row.response)} onChange={() => undefined} /></div>
      {handedIn && (
        <div className="space-y-3">
          <Field label="Your comment" hint="The student sees this next to their answer.">
            <Textarea value={feedback} maxLength={5000} rows={3} onChange={(event) => { setFeedback(event.target.value); review.reset() }} />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button loading={review.isPending} disabled={feedback.trim() === (row.feedback ?? "")} onClick={() => review.mutate(false)}>Save comment</Button>
            <Button variant="outline" loading={review.isPending} onClick={() => review.mutate(true)}>Give back to change</Button>
            <p role="status" className={`text-[15px] ${review.isError ? "text-destructive" : "text-muted-foreground"}`}>
              {review.isSuccess && "Saved"}
              {review.isError && "Not saved. Check your connection and try again."}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

function StudentDetail({ courseId, student, tasks, onBack, onSaved }: {
  courseId: string
  student: ClassStudent
  tasks: ClassTask[]
  onBack: () => void
  onSaved: () => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const rows = new Map(student.work.map((row) => [row.card_id, row]))
  const known = new Set<string>(tasks.map(({ card }) => card.id))
  const lessons = [...new Set(tasks.map((task) => task.lesson))]
    .map((lesson) => ({ lesson, lessonTasks: tasks.filter((task) => task.lesson === lesson) }))
  const orphaned = student.work.filter((row) => !known.has(row.card_id)).length

  return (
    <div>
      <button type="button" onClick={onBack} className="-ml-2 flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-sans text-[15px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        <ArrowLeft aria-hidden className="h-4 w-4" /> All students
      </button>
      <h3 className="mt-1 text-xl [overflow-wrap:anywhere]">{student.name}</h3>
      {student.email && student.email !== student.name && <p className="text-[15px] text-muted-foreground [overflow-wrap:anywhere]">{student.email}</p>}
      {tasks.length === 0 && <p className="mt-4 text-base text-muted-foreground">This course has no tasks yet. Add some in Create.</p>}
      <div className="mt-4 space-y-6">
        {lessons.map(({ lesson, lessonTasks }) => (
          <section key={lesson} aria-label={lesson}>
            <h4 className="mb-2 text-base font-semibold">{lesson}</h4>
            <ul className={LIST}>
              {lessonTasks.map((task) => {
                const row = rows.get(task.card.id)
                // A draft is the student's own until they hand it in. Chats are open, and say so.
                const readable = row && (row.status === "handed_in" || !canHandIn(task.card))
                const open = openId === task.card.id
                const body = (
                  <span className="min-w-0 flex-1">
                    <span className="block text-base leading-snug [overflow-wrap:anywhere]">{materialTitle(task.card)}</span>
                    <span className="mt-0.5 block text-[15px] text-muted-foreground">{status(task, row)}</span>
                  </span>
                )
                if (!readable) return <li key={task.card.id} className="flex min-h-14 items-center px-4 py-3 in-app:px-0">{body}</li>
                return (
                  <li key={task.card.id}>
                    <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : task.card.id)} className={ROW}>
                      {body}
                      {needsReview(row) && <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 font-sans text-sm font-medium text-accent-foreground">New</span>}
                      <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open && <Review key={row.revision} courseId={courseId} task={task} row={row} onSaved={onSaved} />}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      <RemoveStudent courseId={courseId} student={student} onRemoved={onSaved} />
      {orphaned > 0 && <p className="mt-4 text-[15px] text-muted-foreground">{orphaned === 1 ? "1 answer belongs" : `${orphaned} answers belong`} to tasks you have since removed.</p>}
    </div>
  )
}

/** Who has joined, and one student's work at a time. */
export function StudentWork({ courseId, classWork, onSaved }: { courseId: string; classWork: ClassWork; onSaved: () => void }) {
  const [studentId, setStudentId] = useState<string | null>(null)
  const { students, tasks } = classWork
  const selected = students.find((student) => student.id === studentId)
  if (selected) return <StudentDetail key={selected.id} courseId={courseId} student={selected} tasks={tasks} onBack={() => setStudentId(null)} onSaved={onSaved} />
  if (students.length === 0) return <p className="text-base leading-relaxed text-muted-foreground">Nobody has joined yet. Students appear here as soon as they open your link.</p>

  const total = tasks.filter(({ card }) => canHandIn(card)).length
  return (
    <ul className={LIST}>
      {students.map((student) => {
        const waiting = student.work.filter(needsReview).length
        const handedIn = student.work.filter((row) => row.status === "handed_in").length
        return (
          <li key={student.id}>
            <button type="button" onClick={() => setStudentId(student.id)} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium leading-snug [overflow-wrap:anywhere]">{student.name}</span>
                <span className="mt-0.5 block text-[15px] text-muted-foreground">{total === 0 ? "Joined" : `${handedIn} of ${total} tasks handed in`}</span>
              </span>
              {waiting > 0 && <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 font-sans text-sm font-medium text-accent-foreground">{waiting} new</span>}
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
