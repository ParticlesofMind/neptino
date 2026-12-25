import { afterEach, describe, expect, it, vi } from "vitest"
import { GET } from "@/app/api/ollama-health/route"
import { hasHostedAi } from "@/lib/ai/hosts"

vi.mock("@/lib/ai/hosts", () => ({ hasHostedAi: vi.fn() }))

describe("GET /api/ollama-health", () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it("is healthy with any hosted AI, without looking for Ollama", async () => {
    vi.mocked(hasHostedAi).mockReturnValue(true)
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)
    expect(await (await GET()).json()).toMatchObject({ healthy: true, hosted: true })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("says so when no AI can answer", async () => {
    vi.mocked(hasHostedAi).mockReturnValue(false)
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("refused")))
    const response = await GET()
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ healthy: false, hosted: false })
  })
})
