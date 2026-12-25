import { NextResponse } from "next/server"
import { sendOllamaChat } from "@/lib/ollama/chat"

interface ChatRequestBody {
  model?: string
  systemPrompt?: string
  messages?: Array<{ role?: string; content?: string }>
}

export async function POST(request: Request) {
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

  const result = await sendOllamaChat(typeof body.model === "string" ? body.model : undefined, [
    ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
    ...messages,
  ])

  return result.ok
    ? NextResponse.json({ message: result.message, model: result.model })
    : NextResponse.json({ error: result.error }, { status: result.status })
}
