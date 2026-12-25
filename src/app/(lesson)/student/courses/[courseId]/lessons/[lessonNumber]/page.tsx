import { Suspense } from "react"
import { LessonReader } from "@/components/student/lesson-reader"
import { PageSkeleton } from "@/components/student/page-states"

export default async function LessonPage({ params }: { params: Promise<{ courseId: string; lessonNumber: string }> }) {
  const { courseId, lessonNumber } = await params
  return (
    <Suspense fallback={<PageSkeleton label="Loading the lesson" />}>
      <LessonReader courseId={courseId} lessonNumber={Number(lessonNumber)} />
    </Suspense>
  )
}
