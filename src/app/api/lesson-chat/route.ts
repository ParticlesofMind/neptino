import { NextResponse } from "next/server"
import { parseLessonChatRequest } from "@/lib/lesson-chat/request"
import { describeWork } from "@/lib/lesson-chat/card-focus"
import { buildCardGuideSystemPrompt, buildLessonChatSystemPrompt } from "@/lib/lesson-chat/system-prompt"
import { AI_UNAVAILABLE_ERROR, sendAiChat } from "@/lib/ai/chat"
import { hasHostedAi } from "@/lib/ai/hosts"
import { refuseWhenOverDailyLimit } from "@/lib/ai/daily-limit"
import { refuseUnlessSignedIn } from "@/lib/auth/api-access"

/** GET /api/lesson-chat: whether an AI is connected, so cards only offer a guide that can answer. */
export function GET() {
  return NextResponse.json({ connected: hasHostedAi() })
}

/**
 * POST /api/lesson-chat
 * Student-facing chat, and the guide inside task cards. The system prompt is always assembled here; the browser
 * can describe the lesson but cannot supply or replace the guidance rules.
 */
export async function POST(request: Request) {
  const refusal = await refuseUnlessSignedIn()
  if (refusal) return refusal

  const body: unknown = await request.json().catch(() => null)
  const { model, settings, context, focus, messages } = parseLessonChatRequest(body)

  if (!focus && !messages.some((message) => message.role === "user")) {
    return NextResponse.json({ error: "At least one student message is required." }, { status: 400 })
  }

  const overLimit = await refuseWhenOverDailyLimit("chat")
  if (overLimit) return overLimit

  const message = await sendAiChat(focus
    ? [
        { role: "system", content: buildCardGuideSystemPrompt(focus, context) },
        // The work comes first, so a card can speak before the student has asked anything.
        { role: "user", content: describeWork(focus) },
        ...messages,
      ]
    : [{ role: "system", content: buildLessonChatSystemPrompt(settings, context) }, ...messages], model)

  return message
    ? NextResponse.json({ message })
    : NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })
}
