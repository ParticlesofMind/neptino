import { appCaller, refuse, reply } from "@/lib/app/server"
import { furtherReading, outlineCourse } from "@/lib/app/course-outline"
import { readStudentCourse } from "@/lib/student-work/course-data"

/** One course of the signed-in student, or of its teacher looking at it as a student. */
export async function GET(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const caller = await appCaller(request)
  if (caller instanceof Response) return caller
  const { courseId } = await params
  const { supabase, userId } = caller
  const [course, work, library] = await Promise.all([
    supabase.rpc("get_student_course", { p_course_id: courseId }),
    supabase.from("student_work").select("card_id, response, status, feedback, feedback_at").eq("course_id", courseId).eq("student_id", userId).order("id").limit(1000),
    // Further reading is a courtesy: without the library the course still loads.
    supabase.from("encyclopedia_items").select("id, title, knowledge_type, era_label, summary").limit(1000),
  ])
  if (course.error || work.error) return refuse("The course did not load.", 502)
  if (!course.data) return refuse("This course isn't open to you.", 404)
  const studentCourse = readStudentCourse(courseId, course.data)
  return reply({ ...outlineCourse(studentCourse, work.data), reading: furtherReading(studentCourse, library.data ?? []) })
}
