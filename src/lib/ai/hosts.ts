import { getWorkersAi, thinkingOff, workersAiModels, type WorkersAi } from "./workers-ai"

/**
 * Hosted AI models, tried in order.
 *
 * Any host with an OpenAI-compatible API works, so the model and the company
 * running it can be swapped through environment variables alone. The second host
 * should be a different company, so one outage or empty balance does not stop both.
 * The models Cloudflare runs beside the site come last and need no set-up.
 */

export interface AiHost {
  name: string
  baseUrl: string
  apiKey: string
  model: string
}

export interface AiMessage {
  role: string
  content: string
}

interface HostedChatOptions {
  maxTokens: number
  timeoutMs: number
  /** Turns down a reply that is no use, so the next model gets a try. */
  accept?: (reply: string) => boolean
}

function readHost(name: string, baseUrl?: string, apiKey?: string, model?: string): AiHost[] {
  return baseUrl && apiKey && model
    ? [{ name, baseUrl: baseUrl.replace(/\/$/, ""), apiKey, model }]
    : []
}

export function getAiHosts(env: Record<string, string | undefined> = process.env): AiHost[] {
  return [
    ...readHost("primary", env.AI_BASE_URL, env.AI_API_KEY, env.AI_MODEL),
    ...readHost("backup", env.AI_BACKUP_BASE_URL, env.AI_BACKUP_API_KEY, env.AI_BACKUP_MODEL),
    // Older variable names, still honoured.
    ...readHost(
      "openai",
      env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      env.OPENAI_API_KEY,
      env.OPENAI_MODEL || "gpt-4o-mini",
    ),
  ]
}

export const hasHostedAi = () => getAiHosts().length > 0 || getWorkersAi() !== null

interface ChatCompletion {
  choices?: Array<{ finish_reason?: string | null; message?: { content?: string | null } }>
  error?: { message?: string }
}

/** Only the reply. A model's own reasoning arrives in a separate field and is never shown. */
function readReply(data: ChatCompletion): string {
  if (data.error) throw new Error(data.error.message ?? "returned an error")
  const choice = data.choices?.[0]
  const content = choice?.message?.content?.trim()
  if (!content) throw new Error("returned an empty reply")
  if (choice?.finish_reason === "length") throw new Error("ran out of room before finishing")
  // Some models leak their internal markers instead of a reply.
  if (content.includes("<|")) throw new Error("returned a garbled reply")
  return content
}

async function askWorkersAi(ai: WorkersAi, model: string, messages: AiMessage[], options: HostedChatOptions) {
  const reply = await ai.run(model, {
    messages,
    temperature: 0.7,
    max_completion_tokens: options.maxTokens,
    ...thinkingOff(model),
  }, { signal: AbortSignal.timeout(options.timeoutMs) })
  return readReply(reply as ChatCompletion)
}

async function askHost(host: AiHost, messages: AiMessage[], options: HostedChatOptions): Promise<string> {
  const response = await fetch(`${host.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${host.apiKey}` },
    body: JSON.stringify({
      model: host.model,
      messages,
      temperature: 0.7,
      max_tokens: options.maxTokens,
      stream: false,
    }),
    signal: AbortSignal.timeout(options.timeoutMs),
  })
  if (!response.ok) throw new Error(`returned ${response.status}`)

  return readReply((await response.json()) as ChatCompletion)
}

/** The first good reply, or null when no host is configured or every host failed. */
export async function askHostedAi(messages: AiMessage[], options: HostedChatOptions): Promise<string | null> {
  const ai = getWorkersAi()
  const attempts = [
    ...getAiHosts().map((host) => ({ name: host.name, ask: () => askHost(host, messages, options) })),
    ...(ai ? workersAiModels().map((model) => ({ name: model, ask: () => askWorkersAi(ai, model, messages, options) })) : []),
  ]
  for (const { name, ask } of attempts) {
    try {
      const reply = await ask()
      if (options.accept && !options.accept(reply)) throw new Error("gave a reply that could not be used")
      return reply
    } catch (error) {
      console.error(`[ai] ${name} failed:`, error instanceof Error ? error.message : error)
    }
  }
  return null
}
