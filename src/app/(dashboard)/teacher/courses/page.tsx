import Link from "next/link"
import { BookOpen, Eye, PenTool, Pencil, Plus, Rocket, SlidersHorizontal } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { resolveServerInstitutionContext } from "@/lib/institutions/server"

interface Course {
  id: string
  course_name: string
  course_subtitle: string | null
  course_description: string | null
  course_type: string | null
  course_language: string | null
  course_image: string | null
  created_at: string
  institution_id: string | null
}

interface ProgramCourse {
  course_id: string
  sequence_index: number
  required: boolean
  courses: Pick<Course, "id" | "course_name" | "course_subtitle" | "course_image" | "course_type"> | Array<Pick<Course, "id" | "course_name" | "course_subtitle" | "course_image" | "course_type">> | null
}

interface Program {
  id: string
  name: string
  description: string | null
  duration_label: string | null
  created_at: string
  program_courses: ProgramCourse[] | null
}

function programCourse(course: ProgramCourse) {
  return Array.isArray(course.courses) ? course.courses[0] ?? null : course.courses
}

const STAGES = [
  { view: "setup", label: "Setup", icon: SlidersHorizontal },
  { view: "create", label: "Canvas", icon: PenTool },
  { view: "preview", label: "Preview", icon: Eye },
  { view: "launch", label: "Launch", icon: Rocket },
]

// Fixed locale and zone, so the date does not depend on the server.
const formatDate = (value: string) => new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" })

export default async function TeacherCoursesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let courses: Course[] = []
  let programs: Program[] = []
  let fetchError: string | null = null
  let currentInstitutionId: string | null = null

  if (user) {
    const institutionContext = await resolveServerInstitutionContext(supabase, user.id)
    currentInstitutionId = institutionContext.current?.institutionId ?? null

    let courseQuery = supabase
      .from("courses")
      .select("id, course_name, course_subtitle, course_description, course_type, course_language, course_image, created_at, institution_id")
      .eq("teacher_id", user.id)
      .order("created_at", { ascending: false })

    if (currentInstitutionId) {
      courseQuery = courseQuery.eq("institution_id", currentInstitutionId)
    }

    const { data: courseData, error: courseError } = await courseQuery
    if (courseError) fetchError = courseError.message
    else courses = courseData ?? []

    if (currentInstitutionId) {
      const { data: programData, error: programError } = await supabase
        .from("programs")
        .select("id, name, description, duration_label, created_at, program_courses(course_id, sequence_index, required, courses(id, course_name, course_subtitle, course_image, course_type))")
        .eq("institution_id", currentInstitutionId)
        .order("created_at", { ascending: false })

      if (programError) fetchError = fetchError ?? programError.message
      else programs = (programData as Program[] | null) ?? []
    }
  }

  const programNames = new Map<string, string[]>()
  for (const program of programs) {
    for (const { course_id } of program.program_courses ?? []) {
      programNames.set(course_id, [...(programNames.get(course_id) ?? []), program.name])
    }
  }

  return (
    <div className="space-y-10">
      {fetchError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Your courses could not be loaded: {fetchError}
        </p>
      )}

      <section aria-labelledby="courses-heading">
        <div className="flex items-center justify-between gap-3">
          <h1 id="courses-heading" className="text-2xl font-semibold">Courses</h1>
          {courses.length > 0 && (
            <Link href="/teacher/coursebuilder" className={buttonVariants({})}>
              <Plus size={18} aria-hidden />
              New course
            </Link>
          )}
        </div>

        {courses.length === 0 && !fetchError ? (
          <div className="mt-4 rounded-2xl bg-background px-6 py-12 text-center">
            <p className="text-lg font-semibold">Start your first course</p>
            <p className="mx-auto mt-1 max-w-[40ch] text-muted-foreground">Give it a name. Everything else can be added step by step.</p>
            <Link href="/teacher/coursebuilder" className={buttonVariants({ size: "lg", className: "mt-5" })}>
              <Plus size={18} aria-hidden />
              New course
            </Link>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:gap-4 xl:grid-cols-3">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} programs={programNames.get(course.id) ?? []} />
            ))}
          </ul>
        )}
      </section>

      {currentInstitutionId && (
        <section aria-labelledby="programs-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="programs-heading" className="text-xl font-semibold">Programs</h2>
            <Link href="/teacher/programs/new" className={buttonVariants({ variant: "outline" })}>
              <Plus size={18} aria-hidden />
              New program
            </Link>
          </div>
          {programs.length === 0 ? (
            <p className="mt-2 max-w-[60ch] text-muted-foreground">
              A program puts several courses in order, such as a school year or a certificate.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:gap-4">
              {programs.map((program) => <ProgramCard key={program.id} program={program} />)}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

function CourseCard({ course, programs }: { course: Course; programs: string[] }) {
  const details = [course.course_type, course.course_language, ...programs].filter(Boolean).join(", ")
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
      <Link
        href={`/teacher/coursebuilder?id=${course.id}`}
        className="flex flex-1 gap-4 p-4 transition-colors hover:bg-muted/40 active:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-primary">
          {course.course_image ? (
            // eslint-disable-next-line @next/next/no-img-element -- images live in the project's own storage, under any host
            <img src={course.course_image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <BookOpen size={26} aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[17px] font-semibold leading-snug">{course.course_name}</span>
          {course.course_subtitle && <span className="mt-0.5 line-clamp-1 text-[15px] text-muted-foreground">{course.course_subtitle}</span>}
          <span className="mt-1.5 block text-[13px] text-muted-foreground">
            {details && <span className="line-clamp-2">{details}</span>}
            <span className="block">Created {formatDate(course.created_at)}</span>
          </span>
        </span>
      </Link>
      <nav aria-label={`Open ${course.course_name}`} className="grid grid-cols-4 border-t border-border">
        {STAGES.map(({ view, label, icon: Icon }) => (
          <Link
            key={view}
            href={`/teacher/coursebuilder?id=${course.id}&view=${view}`}
            className="flex h-14 flex-col items-center justify-center gap-1 font-sans text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-primary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            <Icon size={18} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </li>
  )
}

function ProgramCard({ program }: { program: Program }) {
  const rows = (program.program_courses ?? []).slice().sort((a, b) => a.sequence_index - b.sequence_index)
  return (
    <li className="rounded-2xl border border-border bg-background p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold">{program.name}</h3>
          {program.description && <p className="mt-0.5 line-clamp-2 text-[15px] text-muted-foreground">{program.description}</p>}
        </div>
        <Link
          href={`/teacher/programs/new?id=${program.id}`}
          aria-label={`Edit ${program.name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Pencil size={18} aria-hidden />
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="mt-2 text-[15px] text-muted-foreground">No courses in it yet. Add them with the pencil.</p>
      ) : (
        <ol className="mt-2 divide-y divide-border">
          {rows.map((row) => {
            const course = programCourse(row)
            return (
              <li key={row.course_id}>
                <Link
                  href={`/teacher/coursebuilder?id=${row.course_id}`}
                  className="flex min-h-11 items-center justify-between gap-3 py-2 text-[15px] transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="min-w-0 truncate">{row.sequence_index}. {course?.course_name ?? "Untitled course"}</span>
                  {!row.required && <span className="shrink-0 text-[13px] text-muted-foreground">Optional</span>}
                </Link>
              </li>
            )
          })}
        </ol>
      )}
    </li>
  )
}
