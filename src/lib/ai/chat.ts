import { sendOllamaChat } from "@/lib/ollama/chat"
import { askHostedAi, type AiMessage } from "./hosts"

const CHAT_MAX_TOKENS = 400
const CHAT_TIMEOUT_MS = 12_000

export const AI_UNAVAILABLE_ERROR = "The AI is not available right now."

/** Hosted models first, then a local Ollama. Null means nothing could answer. */
export async function sendAiChat(messages: AiMessage[], localModel?: string): Promise<string | null> {
  const hosted = await askHostedAi(messages, { maxTokens: CHAT_MAX_TOKENS, timeoutMs: CHAT_TIMEOUT_MS })
  if (hosted) return hosted

  const local = await sendOllamaChat(localModel, messages)
  if (local.ok && local.message.trim()) return local.message

  console.error("[ai] no AI available:", local.ok ? "Ollama returned an empty reply" : local.error)
  return null
}
