import { NextResponse } from "next/server"
import { AI_UNAVAILABLE_ERROR, sendAiChat } from "@/lib/ai/chat"
import { refuseUnlessTeacher } from "@/lib/auth/api-access"

interface ChatRequestBody {
  model?: string
  systemPrompt?: string
  messages?: Array<{ role?: string; content?: string }>
}

/** Writes text for teachers. Students must not reach it: it has no guidance rules. */
export async function POST(request: Request) {
  const refusal = await refuseUnlessTeacher()
  if (refusal) return refusal

  const body = (await request.json()) as ChatRequestBody
  const systemPrompt = typeof body.systemPrompt === "string" ? body.systemPrompt.trim() : ""
  const messages = Array.isArray(body.messages)
    ? body.messages
        .map((message) => ({
          role: typeof message.role === "string" ? message.role : "user",
          content: typeof message.content === "string" ? message.content : "",
        }))
        .filter((message) => message.content.trim().length > 0)
    : []

  if (messages.length === 0) {
    return NextResponse.json({ error: "At least one chat message is required." }, { status: 400 })
  }

  const message = await sendAiChat([
    ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
    ...messages,
  ], typeof body.model === "string" ? body.model : undefined)

  return message
    ? NextResponse.json({ message })
    : NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })
}
