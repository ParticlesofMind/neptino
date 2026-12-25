import type { LessonContext } from "./lesson-context"

const MAX_TITLES = 3

export type RestingReason = "unavailable" | "daily-limit"

const OPENINGS: Record<RestingReason, string> = {
  unavailable: "The chat is resting right now, but your lesson still works.",
  "daily-limit": "You and the chat have talked a lot today. It will be back tomorrow, and your lesson still works.",
}

/** What a student reads when the chat cannot answer: the lesson goes on without it. */
export function buildRestingNotice(context: LessonContext | null, reason: RestingReason): string {
  const readable = (context?.materials ?? []).filter((material) => material.title && !material.isStudentWork)
  const nearby = readable.filter((material) => material.inCurrentTask)
  const titles = (nearby.length > 0 ? nearby : readable).slice(0, MAX_TITLES).map((material) => `"${material.title}"`)

  return [
    OPENINGS[reason],
    titles.length > 0
      ? `Look again at ${titles.join(", ")} and write down what you think so far.`
      : "Go back to the lesson page and write down what you think so far.",
    "Your question is still in the box below.",
  ].join(" ")
}
