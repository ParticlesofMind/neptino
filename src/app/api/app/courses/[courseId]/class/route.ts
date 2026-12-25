import type { CourseEnrollmentRow, LessonRow } from "@/components/coursebuilder/course-queries"
import { CLASS_COURSE_COLUMNS, readClassWork } from "@/components/coursebuilder/sections/launch/class-work"
import { appCaller, refuse, reply } from "@/lib/app/server"
import { reviewClass } from "@/lib/app/class-review"
import type { WorkRow } from "@/lib/student-work/api"
import { canHandIn } from "@/lib/student-work/response"

/** The students of a course and what they handed in, for its teacher. */
export async function GET(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const caller = await appCaller(request)
  if (caller instanceof Response) return caller
  const { courseId } = await params
  const { supabase, userId } = caller
  const [course, lessons, enrollments, work] = await Promise.all([
    supabase.from("courses").select(CLASS_COURSE_COLUMNS).eq("id", courseId).eq("teacher_id", userId).maybeSingle(),
    supabase.from("lessons").select("lesson_number, title, payload").eq("course_id", courseId).order("lesson_number"),
    supabase.from("enrollments").select("id, student_id, enrolled_at, status, metadata").eq("course_id", courseId),
    // Newest first, so a very large class still shows what is waiting.
    supabase.rpc("list_class_work", { p_course_id: courseId }).order("updated_at", { ascending: false }).limit(1000),
  ])
  if (course.error || lessons.error || enrollments.error) return refuse("The class did not load.", 502)
  if (!course.data) return refuse("This course isn't yours.", 404)
  if (work.error) return refuse("The class did not load.", 502)
  const classWork = readClassWork(courseId, course.data, lessons.data as LessonRow[], enrollments.data as CourseEnrollmentRow[], work.data as WorkRow[])
  return reply(reviewClass(classWork, classWork.tasks.filter(({ card }) => canHandIn(card)).length))
}
