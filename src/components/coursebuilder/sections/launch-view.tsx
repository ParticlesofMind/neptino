"use client"

import Link from "next/link"
import { useSyncExternalStore } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { AccessControl, useCourseAccess } from "./launch/access"
import { Invite } from "./launch/invite"
import { JoinRequests } from "./launch/join-requests"
import { StudentWork } from "./launch/student-work"
import { useClassWork } from "./launch/use-class-work"

const noSubscription = () => () => undefined

export function LaunchView({ courseId }: { courseId: string | null }) {
  const origin = useSyncExternalStore(noSubscription, () => window.location.origin, () => "")
  const courseAccess = useCourseAccess(courseId)
  const { access, approval } = courseAccess
  const classWork = useClassWork(courseId)

  if (!courseId) return <p className="p-6 text-base text-muted-foreground">Create the course first. Then you can open it to students here.</p>

  const count = classWork.data?.students.length ?? 0
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 in-app:max-sm:space-y-6 in-app:max-sm:py-3 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 in-app:hidden">
        <h2 className="text-2xl">Launch</h2>
        <Link href={`/student/courses/${courseId}`} className={buttonVariants({ variant: "outline" })}>See it as a student</Link>
      </div>
      <AccessControl {...courseAccess} />
      {classWork.data && <JoinRequests courseId={courseId} classWork={classWork.data} onDecided={() => classWork.refetch()} />}
      {access && <Invite link={`${origin}/join/${courseId}?source=launch`} canJoin={access === "open"} approval={approval} />}
      <section aria-labelledby="launch-students">
        <h3 id="launch-students" className="mb-3 text-lg">Students{count > 0 && ` (${count})`}</h3>
        {classWork.isPending && <div role="status" aria-label="Loading students" className="h-28 rounded-2xl bg-muted" />}
        {classWork.isError && !classWork.data && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-base">Your students didn&apos;t load.</p>
            <Button variant="outline" onClick={() => void classWork.refetch()}>Try again</Button>
          </div>
        )}
        {classWork.data && <StudentWork courseId={courseId} classWork={classWork.data} onSaved={() => void classWork.refetch()} />}
      </section>
    </div>
  )
}
