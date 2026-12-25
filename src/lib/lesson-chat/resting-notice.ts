import type { LessonContext } from "./lesson-context"

const MAX_TITLES = 3

/** What a student reads when no AI can answer: the lesson goes on without it. */
export function buildRestingNotice(context: LessonContext | null): string {
  const readable = (context?.materials ?? []).filter((material) => material.title && !material.isStudentWork)
  const nearby = readable.filter((material) => material.inCurrentTask)
  const titles = (nearby.length > 0 ? nearby : readable).slice(0, MAX_TITLES).map((material) => `"${material.title}"`)

  return [
    "The chat is resting right now, but your lesson still works.",
    titles.length > 0
      ? `Look again at ${titles.join(", ")} and write down what you think so far.`
      : "Go back to the lesson page and write down what you think so far.",
    "Your question is saved below, so you can send it again later.",
  ].join(" ")
}
