"use client"

import { useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { currentUserId, listWork, loadStudentCourse, type StudentCourse, type WorkRow } from "@/lib/student-work/api"

const courseKey = (courseId: string) => ["student-course", courseId]
const workKey = (courseId: string) => ["student-work", courseId]

interface MyWork {
  studentId: string
  rows: WorkRow[]
}

/** The course and this student's work in it. `course` is null when they cannot open it. */
export function useStudentCourse(courseId: string) {
  const queryClient = useQueryClient()
  const course = useQuery<StudentCourse | null>({
    queryKey: courseKey(courseId),
    queryFn: () => loadStudentCourse(courseId),
    // Never show one course while another loads.
    placeholderData: undefined,
    // Without a connection the iPhone app answers from its saved copy, so ask anyway.
    networkMode: "offlineFirst",
  })
  const work = useQuery<MyWork>({
    queryKey: workKey(courseId),
    queryFn: async () => {
      const studentId = await currentUserId()
      return { studentId, rows: await listWork(courseId, studentId) }
    },
    placeholderData: undefined,
    networkMode: "offlineFirst",
    staleTime: 0,
    refetchOnWindowFocus: true,
  })

  const refresh = useMemo(() => () => {
    void queryClient.invalidateQueries({ queryKey: courseKey(courseId) })
    void queryClient.invalidateQueries({ queryKey: workKey(courseId) })
    void queryClient.invalidateQueries({ queryKey: ["student-courses"] })
  }, [courseId, queryClient])

  return {
    course: course.data,
    work: work.data,
    loading: course.isPending || work.isPending,
    failed: course.isError || work.isError,
    refresh,
  }
}
