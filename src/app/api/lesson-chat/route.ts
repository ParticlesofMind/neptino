import { NextResponse } from "next/server"
import { parseLessonChatRequest } from "@/lib/lesson-chat/request"
import { buildLessonChatSystemPrompt } from "@/lib/lesson-chat/system-prompt"
import { AI_UNAVAILABLE_ERROR, sendAiChat } from "@/lib/ai/chat"
import { refuseWhenOverDailyLimit } from "@/lib/ai/daily-limit"
import { refuseUnlessSignedIn } from "@/lib/auth/api-access"

/**
 * POST /api/lesson-chat
 * Student-facing chat. The system prompt is always assembled here; the browser
 * can describe the lesson but cannot supply or replace the guidance rules.
 */
export async function POST(request: Request) {
  const refusal = await refuseUnlessSignedIn()
  if (refusal) return refusal

  const body: unknown = await request.json().catch(() => null)
  const { model, settings, context, messages } = parseLessonChatRequest(body)

  if (!messages.some((message) => message.role === "user")) {
    return NextResponse.json({ error: "At least one student message is required." }, { status: 400 })
  }

  const overLimit = await refuseWhenOverDailyLimit("chat")
  if (overLimit) return overLimit

  const message = await sendAiChat([
    { role: "system", content: buildLessonChatSystemPrompt(settings, context) },
    ...messages,
  ], model)

  return message
    ? NextResponse.json({ message })
    : NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })
}
