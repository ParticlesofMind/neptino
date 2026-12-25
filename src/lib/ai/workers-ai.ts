/**
 * Open models that Cloudflare runs, reached through the Worker's `ai` binding, so
 * no key is needed. On the free plan they stop for the day when the allowance is
 * used up. Outside a Worker the binding is missing and there are no such hosts.
 */

import { getCloudflareContext } from "@opennextjs/cloudflare"

export interface WorkersAi {
  run: (model: string, input: Record<string, unknown>, options?: { signal?: AbortSignal }) => Promise<unknown>
}

/**
 * Tried in order. Cloudflare retires models, so one name is never enough. Each was
 * tested with students asking for the answer; try any new one that way first.
 */
const DEFAULT_MODELS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/qwen/qwen3.8-27b", "@cf/mistralai/mistral-small-3.1-24b-instruct"]

/** Turns off the slow, costly thinking step. Mistral has none and refuses the setting. */
export const thinkingOff = (model: string) =>
  model.includes("/mistral") ? {} : { chat_template_kwargs: { enable_thinking: false } }

export function getWorkersAi(): WorkersAi | null {
  try {
    return (getCloudflareContext().env as { AI?: WorkersAi }).AI ?? null
  } catch {
    return null
  }
}

export function workersAiModels(env: Record<string, string | undefined> = process.env): string[] {
  const chosen = (env.WORKERS_AI_MODELS ?? "").split(",").map((model) => model.trim()).filter(Boolean)
  return chosen.length > 0 ? chosen : DEFAULT_MODELS
}
