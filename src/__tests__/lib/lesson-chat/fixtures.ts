import type {
  CardId, CardType, CourseId, CourseSession, DroppedCard, DroppedCardId,
  ObjectiveId, SessionId, TaskId, TopicId,
} from "@/components/coursebuilder/create/types"

export function makeCard(id: string, cardType: CardType, content: Record<string, unknown>): DroppedCard {
  return {
    id: id as DroppedCardId,
    cardId: id as CardId,
    cardType,
    taskId: "task" as TaskId,
    areaKind: "practice",
    position: { x: 0, y: 0 },
    dimensions: { width: 100, height: 100 },
    content,
    order: 0,
  }
}

/** One topic and objective, with one task per entry in `tasks`. */
export function makeLesson(order: number, title: string, tasks: DroppedCard[][]): CourseSession {
  const sessionId = `session-${order}` as SessionId
  const topicId = `${sessionId}-t` as TopicId
  const objectiveId = `${topicId}-o` as ObjectiveId
  return {
    id: sessionId,
    courseId: "course" as CourseId,
    order,
    title,
    courseTitle: "Shakespeare in Love",
    moduleName: "Tragedies",
    canvases: [],
    fieldEnabled: { content: { _partitionPreset: "ipf" } },
    topics: [{
      id: topicId,
      sessionId,
      label: "Imagery",
      order: 0,
      objectives: [{
        id: objectiveId,
        topicId,
        label: "Analyse light imagery",
        order: 0,
        tasks: tasks.map((droppedCards, index) => ({
          id: `${objectiveId}-k${index}` as TaskId,
          objectiveId,
          label: `Annotate part ${index + 1}`,
          order: index,
          droppedCards,
        })),
      }],
    }],
  }
}
