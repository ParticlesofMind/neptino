import type { CourseSession } from "@/components/coursebuilder/create/types"
import type { LessonContext } from "@/lib/lesson-chat/lesson-context"
import { describeForAi, isClosedToAtlas } from "@/lib/lesson-chat/card-focus"
import { hasKey } from "@/lib/student-work/response"
import type { CardWork } from "@/lib/student-work/work-store"
import { lessonSteps, stepCards } from "./lesson-steps"

const ANSWER_LIMIT = 1_500

/** Lets the chat see what the student has written so far, so it can guide them from there. */
export function withStudentAnswers(
  context: LessonContext | null,
  sessions: CourseSession[],
  chatCardId: string,
  work: Record<string, CardWork>,
): LessonContext | null {
  if (!context) return null
  const step = sessions.flatMap(lessonSteps).find((entry) => stepCards(entry).some((card) => card.id === chatCardId))
  const answers = (step ? stepCards(step) : []).flatMap((card) => {
    const held = work[card.id]
    const answer = held ? describeForAi(card, held.response).slice(0, ANSWER_LIMIT) : ""
    // An AI that knows an unfinished quiz answer hints whether it is right.
    const text = answer && (hasKey(card) || isClosedToAtlas(card)) && held.status !== "handed_in" ? "Answered, not handed in. You can't see the answer." : answer
    const title = typeof card.content.title === "string" ? card.content.title : ""
    return text ? [{ type: "student-answer", title: `What the student has so far for "${title || card.cardType}"`, text, isStudentWork: true, inCurrentTask: true }] : []
  })
  return { ...context, materials: [...answers, ...context.materials] }
}
