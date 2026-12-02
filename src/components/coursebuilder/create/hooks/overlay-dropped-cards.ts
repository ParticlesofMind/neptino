import type { DroppedCard, Objective, Task, Topic } from "../types"

/**
 * Restore authored cards onto topics derived from curriculum_data.
 *
 * Saved lessons and the current curriculum often disagree: a topic was added,
 * removed, or reordered after the cards were stored. Positional [topic][objective][task]
 * overlay drops those cards. Match task ids first, then labels, then the old
 * index, and keep any still-unmatched cards on the first derived task.
 */

interface SavedTaskRef {
  task: Task
  path: string
  ti: number
  oi: number
  ki: number
}

function taskPath(topicLabel: string, objectiveLabel: string, taskLabel: string): string {
  return `${topicLabel}\u0000${objectiveLabel}\u0000${taskLabel}`
}

function collectSavedTasks(saved: Topic[]): SavedTaskRef[] {
  const refs: SavedTaskRef[] = []
  saved.forEach((topic, ti) => {
    topic.objectives.forEach((objective, oi) => {
      objective.tasks.forEach((task, ki) => {
        refs.push({
          task,
          path: taskPath(topic.label, objective.label, task.label),
          ti,
          oi,
          ki,
        })
      })
    })
  })
  return refs
}

function hasCards(ref: SavedTaskRef): boolean {
  return (ref.task.droppedCards?.length ?? 0) > 0
}

function withCards(task: Task, cards: DroppedCard[]): Task {
  return {
    ...task,
    droppedCards: cards.map((card) => ({
      ...card,
      taskId: task.id,
    })),
  }
}

export function overlayDroppedCards(derived: Topic[], saved: Topic[]): Topic[] {
  const refs = collectSavedTasks(saved)
  const used = new Set<SavedTaskRef>()
  const chosen = new Map<Task, SavedTaskRef>()

  const slots: Array<{ task: Task; topic: Topic; objective: Objective; ti: number; oi: number; ki: number }> = []
  derived.forEach((topic, ti) => {
    topic.objectives.forEach((objective, oi) => {
      objective.tasks.forEach((task, ki) => {
        slots.push({ task, topic, objective, ti, oi, ki })
      })
    })
  })

  for (const slot of slots) {
    const ref = refs.find((candidate) => (
      !used.has(candidate)
      && hasCards(candidate)
      && String(candidate.task.id) === String(slot.task.id)
    ))
    if (!ref) continue
    used.add(ref)
    chosen.set(slot.task, ref)
  }

  for (const slot of slots) {
    if (chosen.has(slot.task)) continue
    const path = taskPath(slot.topic.label, slot.objective.label, slot.task.label)
    const ref = refs.find((candidate) => !used.has(candidate) && hasCards(candidate) && candidate.path === path)
      ?? refs.find((candidate) => (
        !used.has(candidate)
        && hasCards(candidate)
        && candidate.ti === slot.ti
        && candidate.oi === slot.oi
        && candidate.ki === slot.ki
      ))
    if (!ref) continue
    used.add(ref)
    chosen.set(slot.task, ref)
  }

  const next = derived.map((topic) => ({
    ...topic,
    objectives: topic.objectives.map((objective) => ({
      ...objective,
      tasks: objective.tasks.map((task) => {
        const ref = chosen.get(task)
        if (!ref) return task
        return withCards(task, ref.task.droppedCards)
      }),
    })),
  }))

  const orphans = refs
    .filter((ref) => !used.has(ref) && hasCards(ref))
    .flatMap((ref) => ref.task.droppedCards)
  const hostTopic = next[0]
  const hostObjective = hostTopic?.objectives[0]
  const hostTask = hostObjective?.tasks[0]
  if (orphans.length === 0 || !hostTopic || !hostObjective || !hostTask) return next

  return [
    {
      ...hostTopic,
      objectives: [
        {
          ...hostObjective,
          tasks: [
            withCards(hostTask, [...hostTask.droppedCards, ...orphans]),
            ...hostObjective.tasks.slice(1),
          ],
        },
        ...hostTopic.objectives.slice(1),
      ],
    },
    ...next.slice(1),
  ]
}
