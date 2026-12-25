"use client"

import { useCallback, useSyncExternalStore } from "react"
import { useCourseStore } from "@/components/coursebuilder/create/store/courseStore"
import { Atlas, useAtlasConnected, type AtlasSight } from "@/components/student/atlas"
import { inApp } from "@/lib/app/host"
import { buildLessonContext, flattenCard } from "@/lib/lesson-chat/lesson-context"

const never = () => () => undefined

/** Atlas while a course is being made. The app has a button that summons it; it sees the open lesson. */
export function MakerAtlas({ courseId }: { courseId: string }) {
  const isInApp = useSyncExternalStore(never, inApp, () => false)
  const isConnected = useAtlasConnected()
  const look = useCallback((): AtlasSight => {
    const { sessions, activeSessionId } = useCourseStore.getState()
    const session = sessions.find(({ id }) => id === activeSessionId) ?? sessions[0]
    const card = session?.topics.flatMap(({ objectives }) => objectives).flatMap(({ tasks }) => tasks).flatMap(({ droppedCards }) => droppedCards).flatMap(flattenCard)[0]
    // The store keeps the last course that was open.
    const isThisCourse = session?.courseId === courseId
    return { courseId, card: null, lesson: card && isThisCourse ? buildLessonContext(sessions, card.id) : null }
  }, [courseId])
  return isInApp && isConnected ? <Atlas look={look} isMaking /> : null
}
