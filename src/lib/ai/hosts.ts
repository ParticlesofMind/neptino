/**
 * Hosted AI models, tried in order.
 *
 * Any host with an OpenAI-compatible API works, so the model and the company
 * running it can be swapped through environment variables alone. The second host
 * should be a different company, so one outage or empty balance does not stop both.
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

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>
    error?: { message?: string }
  }
  if (data.error) throw new Error(data.error.message ?? "returned an error")

  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error("returned an empty reply")
  return content
}

/** The first good reply, or null when no host is configured or every host failed. */
export async function askHostedAi(messages: AiMessage[], options: HostedChatOptions): Promise<string | null> {
  for (const host of getAiHosts()) {
    try {
      return await askHost(host, messages, options)
    } catch (error) {
      console.error(`[ai] ${host.name} host failed:`, error instanceof Error ? error.message : error)
    }
  }
  return null
}
