import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { sendAiChat } from "@/lib/ai/chat"

const worker = vi.hoisted(() => ({ env: {} as Record<string, unknown> }))
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => worker }))

const messages = [{ role: "user", content: "Hi" }]
const reply = (content: string | null, extra = {}) => ({ choices: [{ message: { content, ...extra } }] })

describe("models run by Cloudflare", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    for (const name of ["AI_BASE_URL", "AI_BACKUP_BASE_URL", "OPENAI_API_KEY"]) vi.stubEnv(name, "")
    vi.stubEnv("WORKERS_AI_MODELS", "@cf/a, @cf/b")
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("ECONNREFUSED") }))
  })

  afterEach(() => {
    worker.env = {}
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("moves to the next model when one has been retired", async () => {
    const run = vi.fn(async (model: string) => {
      if (model === "@cf/a") throw new Error("5028: model deprecated")
      return reply("From b")
    })
    worker.env = { AI: { run } }
    expect(await sendAiChat(messages)).toBe("From b")
    expect(run.mock.calls.map(([model]) => model)).toEqual(["@cf/a", "@cf/b"])
  })

  it("never shows a model's reasoning in place of a reply", async () => {
    worker.env = { AI: { run: async () => reply(null, { reasoning_content: "The answer is 7" }) } }
    expect(await sendAiChat(messages)).toBeNull()
  })

  it.each([
    ["stops halfway", { choices: [{ finish_reason: "length", message: { content: "Look at the" } }] }],
    ["leaks its markers", reply("<|start|>")],
  ])("moves on when a model %s", async (_reason, broken) => {
    worker.env = { AI: { run: async (model: string) => (model === "@cf/a" ? broken : reply("From b")) } }
    expect(await sendAiChat(messages)).toBe("From b")
  })

  it("is skipped where the site does not run on Cloudflare", async () => {
    expect(await sendAiChat(messages)).toBeNull()
  })
})
