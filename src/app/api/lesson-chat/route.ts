import { NextResponse } from "next/server"
import { parseLessonChatRequest } from "@/lib/lesson-chat/request"
import { buildLessonChatSystemPrompt } from "@/lib/lesson-chat/system-prompt"
import { sendOllamaChat } from "@/lib/ollama/chat"

/**
 * POST /api/lesson-chat
 * Student-facing chat. The system prompt is always assembled here; the browser
 * can describe the lesson but cannot supply or replace the guidance rules.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  const { model, settings, context, messages } = parseLessonChatRequest(body)

  if (!messages.some((message) => message.role === "user")) {
    return NextResponse.json({ error: "At least one student message is required." }, { status: 400 })
  }

  const result = await sendOllamaChat(model, [
    { role: "system", content: buildLessonChatSystemPrompt(settings, context) },
    ...messages,
  ])

  return result.ok
    ? NextResponse.json({ message: result.message, model: result.model })
    : NextResponse.json({ error: result.error }, { status: result.status })
}
