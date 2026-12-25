"use client"

import type { ComponentType } from "react"
import type { LessonContext } from "@/lib/lesson-chat/lesson-context"
import { taskKind, type TaskKind } from "@/lib/student-work/response"
import type { ActivityProps } from "./activity-props"
import { Blanks, Match, Order } from "./arrange"
import { Chat } from "./chat"
import { Choice } from "./choice"
import { Drawing } from "./drawing"
import { Voice } from "./voice"
import { Code, Form, ShortAnswer, Writing } from "./written"

const ACTIVITIES: Record<TaskKind, ComponentType<ActivityProps & { getContext?: () => LessonContext | null }>> = {
  choice: Choice,
  "true-false": Choice,
  "short-answer": ShortAnswer,
  order: Order,
  match: Match,
  blanks: Blanks,
  form: Form,
  writing: Writing,
  code: Code,
  voice: Voice,
  whiteboard: Drawing,
  chat: Chat,
}

export function Activity(props: ActivityProps & { getContext?: () => LessonContext | null }) {
  const kind = taskKind(props.card)
  if (!kind) return null
  const Component = ACTIVITIES[kind]
  return <Component {...props} />
}

/** The teacher's question or instructions, whichever field the card keeps them in. */
export function taskPrompt(content: Record<string, unknown>): string {
  const text = content.prompt ?? content.instructions
  return typeof text === "string" ? text.trim() : ""
}
