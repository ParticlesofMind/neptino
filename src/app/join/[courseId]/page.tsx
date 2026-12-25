"use client"

import Link from "next/link"
import { use, useEffect, useMemo, useState } from "react"
import { CheckCircle2, Loader2, LogIn, UserPlus } from "lucide-react"
import { PublicShell } from "@/components/layout/public-shell"
import { buttonVariants } from "@/components/ui/button"
import { createClient, getSupabaseClientConfigError } from "@/lib/supabase/client"

type JoinStatus = "checking" | "joining" | "joined" | "pending" | "declined" | "teacher" | "unavailable" | "signed-out" | "error"

type CourseJoinRow = {
  id: string
  course_name: string
  course_description: string | null
  is_teacher: boolean
}

function safeNextPath(courseId: string) {
  return `/join/${encodeURIComponent(courseId)}?source=launch`
}

export default function JoinCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = use(params)
  const [course, setCourse] = useState<CourseJoinRow | null>(null)
  const [status, setStatus] = useState<JoinStatus>("checking")
  const [message, setMessage] = useState<string | null>(null)
  const configError = getSupabaseClientConfigError()

  const loginHref = useMemo(() => {
    if (!courseId) return "/login"
    return `/login?next=${encodeURIComponent(safeNextPath(courseId))}`
  }, [courseId])

  const signupHref = useMemo(() => {
    if (!courseId) return "/signup"
    return `/signup?intent=join_course&next=${encodeURIComponent(safeNextPath(courseId))}`
  }, [courseId])

  useEffect(() => {
    if (!courseId) return

    let cancelled = false

    async function loadAndJoin() {
      if (configError) {
        setStatus("error")
        setMessage(configError)
        return
      }

      setStatus("checking")
      setMessage(null)

      const supabase = createClient()
      const { data: courseRow, error: courseError } = await supabase
        .rpc("get_join_course", { p_course_id: courseId })
        .maybeSingle()

      if (cancelled) return

      if (courseError) {
        setStatus("error")
        setMessage(courseError.message)
        return
      }

      const loadedCourse = (courseRow as CourseJoinRow | null) ?? null
      setCourse(loadedCourse)

      if (!loadedCourse) {
        setStatus("unavailable")
        return
      }

      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (cancelled) return

      if (authError || !authData.user) {
        setStatus("signed-out")
        return
      }

      if (loadedCourse.is_teacher) {
        setStatus("teacher")
        return
      }

      setStatus("joining")

      const { data: outcome, error: enrollmentError } = await supabase.rpc("join_course", {
        p_course_id: loadedCourse.id,
        p_source: new URLSearchParams(window.location.search).get("source") || "link",
      })

      if (cancelled) return

      if (enrollmentError) {
        setStatus("error")
        setMessage(enrollmentError.message)
        return
      }

      setStatus(outcome === "pending" || outcome === "declined" ? outcome : "joined")
    }

    void loadAndJoin()

    return () => {
      cancelled = true
    }
  }, [configError, courseId])

  const title = course?.course_name ?? "Course launch"
  const description = course?.course_description ?? "Open the course invitation to join this session."

  return (
    <PublicShell hideNavActions>
      <div className="flex min-h-[calc(100vh-3.75rem-56px)] items-center justify-center bg-muted/30 px-4 py-14">
        <div className="w-full max-w-xl rounded-xl border border-border bg-background p-6 shadow-sm md:p-8">
          <div className="mb-6">
            <p className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Join course</p>
            <h1 className="mt-2 text-2xl font-semibold text-foreground">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          </div>

          {status === "checking" || status === "joining" ? (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/20 px-4 py-4">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <p className="text-sm text-foreground">{status === "joining" ? "Adding you to the course..." : "Checking course access..."}</p>
            </div>
          ) : status === "joined" ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-lg border border-[#5c9970]/30 bg-[#5c9970]/10 px-4 py-4">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5c9970]" />
                <div>
                  <p className="text-sm font-semibold text-[#447856]">You are in.</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#447856]/80">
                    Your teacher can see that you joined.
                  </p>
                </div>
              </div>
              <Link href={`/student/courses/${courseId}`} className={buttonVariants({ variant: "primary", size: "md", className: "w-full" })}>
                Open the course
              </Link>
            </div>
          ) : status === "pending" ? (
            <div className="space-y-5">
              <div className="rounded-lg border border-border bg-muted/20 px-4 py-4">
                <p className="text-base font-semibold text-foreground">Your teacher has your request.</p>
                <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">You can open the course as soon as they let you in. It will be in your courses.</p>
              </div>
              <Link href="/student" className={buttonVariants({ variant: "primary", size: "md", className: "w-full" })}>
                Go to my courses
              </Link>
            </div>
          ) : status === "declined" ? (
            <p className="rounded-lg border border-border bg-muted/20 px-4 py-4 text-base leading-relaxed text-foreground">
              Your teacher hasn&apos;t given you access to this course. Talk to them if you think that is a mistake.
            </p>
          ) : status === "teacher" ? (
            <div className="space-y-5">
              <p className="rounded-lg border border-border bg-muted/20 px-4 py-4 text-sm text-foreground">
                You are signed in as this course teacher.
              </p>
              <Link href={`/teacher/coursebuilder?id=${courseId}&view=launch`} className={buttonVariants({ variant: "primary", size: "md", className: "w-full" })}>
                Return to launch
              </Link>
            </div>
          ) : status === "signed-out" ? (
            <div className="space-y-4">
              <p className="rounded-lg border border-border bg-muted/20 px-4 py-4 text-sm leading-relaxed text-foreground">
                Sign in or create an account to join this course.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Link href={loginHref} className={buttonVariants({ variant: "primary", size: "md" })}>
                  <LogIn className="h-4 w-4" />
                  Sign in
                </Link>
                <Link href={signupHref} className={buttonVariants({ variant: "outline", size: "md" })}>
                  <UserPlus className="h-4 w-4" />
                  Sign up
                </Link>
              </div>
            </div>
          ) : status === "unavailable" ? (
            <p className="rounded-lg border border-border bg-muted/20 px-4 py-4 text-sm leading-relaxed text-foreground">
              This course is not taking new students right now. Ask your teacher to open it in Launch.
            </p>
          ) : (
            <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-4 text-sm text-destructive">
              {message ?? "Unable to join this course."}
            </p>
          )}
        </div>
      </div>
    </PublicShell>
  )
}
