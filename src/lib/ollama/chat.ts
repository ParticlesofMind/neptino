import { DEFAULT_MODEL, candidateBaseUrls, resolveOllamaModel } from "./models"

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434"

/** Generous, because a model on a laptop can take a while to load and answer. */
const OLLAMA_TIMEOUT_MS = 120_000

export interface OllamaChatMessage {
  role: string
  content: string
}

export type OllamaChatResult =
  | { ok: true; message: string; model: string }
  | { ok: false; error: string; status: 502 | 503 }

export async function sendOllamaChat(
  requestedModel: string | undefined,
  messages: OllamaChatMessage[],
): Promise<OllamaChatResult> {
  const model = await resolveOllamaModel(requestedModel?.trim() || DEFAULT_MODEL, {
    baseUrl: OLLAMA_BASE_URL,
    fallbackModel: DEFAULT_MODEL,
  })

  let lastConnectionError: unknown = null

  for (const baseUrl of candidateBaseUrls(OLLAMA_BASE_URL)) {
    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          keep_alive: "0s",
          options: {
            temperature: 0.7,
            num_predict: 400,
            num_ctx: 8192,
          },
          messages,
        }),
        signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
      })

      if (!response.ok) {
        return { ok: false, error: `Ollama returned ${response.status}: ${await response.text()}`, status: 502 }
      }

      const data = (await response.json()) as { message?: { content?: string }; error?: string }
      if (data.error) {
        return { ok: false, error: data.error, status: 502 }
      }

      return { ok: true, message: data.message?.content ?? "", model }
    } catch (error) {
      lastConnectionError = error
    }
  }

  const detail = lastConnectionError instanceof Error ? ` ${lastConnectionError.message}` : ""
  return { ok: false, error: `Cannot connect to Ollama at ${OLLAMA_BASE_URL}.${detail}`, status: 503 }
}
