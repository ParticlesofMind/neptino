import { CourseOverview } from "@/components/student/course-overview"

export default async function StudentCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  return <CourseOverview courseId={courseId} />
}
