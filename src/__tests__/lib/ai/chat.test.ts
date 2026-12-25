import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { sendAiChat } from "@/lib/ai/chat"

const messages = [{ role: "user", content: "Hi" }]
const reply = (content: string) => Response.json({ choices: [{ message: { content } }] })

function stubHosts(handlers: Record<string, () => Response | Promise<Response>>) {
  const called: string[] = []
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const { hostname } = new URL(String(input))
    called.push(hostname)
    const handler = handlers[hostname]
    if (!handler) throw new Error("ECONNREFUSED")
    return handler()
  }))
  return called
}

describe("sendAiChat", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.stubEnv("OPENAI_API_KEY", "")
    for (const [prefix, host] of [["AI", "one.test"], ["AI_BACKUP", "two.test"]]) {
      vi.stubEnv(`${prefix}_BASE_URL`, `https://${host}/v1/`)
      vi.stubEnv(`${prefix}_API_KEY`, "key")
      vi.stubEnv(`${prefix}_MODEL`, "open-model")
    }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("stays with the first host while it works", async () => {
    const called = stubHosts({ "one.test": () => reply("From one"), "two.test": () => reply("From two") })
    expect(await sendAiChat(messages)).toBe("From one")
    expect(called).toEqual(["one.test"])
  })

  it.each([
    ["is out of credit", () => new Response("", { status: 402 })],
    ["cannot be reached", () => Promise.reject(new Error("down"))],
    ["replies with nothing", () => reply("")],
    ["reports an error in the body", () => Response.json({ error: { message: "overloaded" } })],
  ])("moves to the backup when the first host %s", async (_reason, failure) => {
    stubHosts({ "one.test": failure, "two.test": () => reply("From two") })
    expect(await sendAiChat(messages)).toBe("From two")
  })

  it("uses a local Ollama when no host answers", async () => {
    stubHosts({ "127.0.0.1": () => Response.json({ models: [], message: { content: "From Ollama" } }) })
    expect(await sendAiChat(messages)).toBe("From Ollama")
  })

  it("returns null instead of throwing when nothing can answer", async () => {
    stubHosts({})
    expect(await sendAiChat(messages)).toBeNull()
  })
})
