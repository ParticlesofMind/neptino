"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { listStudentCourses, type StudentCourseSummary } from "@/lib/student-work/api"
import { LoadFailed, PageSkeleton } from "./page-states"

const COURSE_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

function CourseRow({ course }: { course: StudentCourseSummary }) {
  const facts = [
    count(course.lesson_count, "lesson", "lessons"),
    course.handed_in_count > 0 && `${count(course.handed_in_count, "task", "tasks")} handed in`,
    course.feedback_count > 0 && `${count(course.feedback_count, "comment", "comments")} from your teacher`,
  ].filter(Boolean).join(", ")
  const body = (
    <>
      {course.course_image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={course.course_image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-28" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{course.course_name}</span>
        {course.teacher_name && <span className="mt-0.5 block text-[15px] text-muted-foreground">{course.teacher_name}</span>}
        <span className="mt-1 block text-[15px] text-muted-foreground">{course.is_pending ? "Waiting for your teacher to let you in" : course.is_open ? facts : "Closed by your teacher for now"}</span>
      </span>
      {course.is_open && <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />}
    </>
  )
  const className = "flex items-center gap-4 rounded-2xl border border-border bg-background p-4"
  return course.is_open ? (
    <Link href={`/student/courses/${course.id}`} className={`${className} transition-colors hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}>{body}</Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

function JoinForm() {
  const router = useRouter()
  const [link, setLink] = useState("")
  const [error, setError] = useState<string | null>(null)

  function join(event: FormEvent) {
    event.preventDefault()
    const courseId = link.match(COURSE_ID)?.[0]
    if (!courseId) {
      setError("That doesn't look like a course link. Copy the whole link your teacher sent.")
      return
    }
    router.push(`/join/${courseId}?source=link`)
  }

  return (
    <form onSubmit={join} noValidate className="rounded-2xl border border-border bg-background p-4 sm:p-5">
      <Field label="Join a course" hint="Paste the link from your teacher, or scan their QR code with your camera." error={error}>
        <div className="flex gap-2">
          <Input value={link} onChange={(event) => { setLink(event.target.value); setError(null) }} placeholder="Course link" autoComplete="off" autoCapitalize="off" className="min-w-0 flex-1" />
          <Button type="submit" disabled={!link.trim()}>Join</Button>
        </div>
      </Field>
    </form>
  )
}

export function MyCourses() {
  const courses = useQuery({ queryKey: ["student-courses"], queryFn: listStudentCourses, staleTime: 0, refetchOnWindowFocus: true })
  if (courses.isPending) return <PageSkeleton label="Loading your courses" />
  if (courses.isError) return <LoadFailed onRetry={() => void courses.refetch()} />

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <h1 className="text-2xl">My courses</h1>
      {courses.data.length === 0
        ? <p className="text-base leading-relaxed text-muted-foreground">You haven&apos;t joined a course yet. Your teacher can give you a link or a QR code.</p>
        : <ul className="space-y-3">{courses.data.map((course) => <li key={course.id}><CourseRow course={course} /></li>)}</ul>}
      <JoinForm />
    </div>
  )
}
