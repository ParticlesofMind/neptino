import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { POST } from "@/app/api/draft-card/route"

const world = vi.hoisted(() => ({ role: "teacher", run: null as unknown }))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u" } } }) },
    rpc: async () => ({ data: "ok", error: null }),
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { role: world.role }, error: null }) }) }) }),
  }),
}))
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: { AI: { run: world.run } } }) }))

const passage = "The dams powered homes for decades. But the dams had no way through for fish, and the salmon almost disappeared."
const positions = [
  { label: "Keep them", quote: "the salmon almost disappeared", challenge: "Can you accept that?" },
  { label: "Remove them", quote: "powered homes for decades", challenge: "What replaces the power?" },
]
const answer = (content: string) => ({ choices: [{ message: { content } }] })
const post = (body: object) => POST(new Request("http://localhost/api/draft-card", { method: "POST", body: JSON.stringify(body) }))

describe("POST /api/draft-card", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    for (const name of ["AI_BASE_URL", "AI_BACKUP_BASE_URL", "OPENAI_API_KEY"]) vi.stubEnv(name, "")
    vi.stubEnv("WORKERS_AI_MODELS", "@cf/a,@cf/b")
    world.role = "teacher"
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("asks the next model when the first one invents its quotations", async () => {
    world.run = async (model: string) => answer(JSON.stringify({
      positions: model === "@cf/a" ? positions.map((entry) => ({ ...entry, quote: "never in the text" })) : positions,
    }))
    const reply = await post({ kind: "debate", passage })
    expect(reply.status).toBe(200)
    expect((await reply.json()).content.positions).toHaveLength(2)
  })

  it("is for teachers only", async () => {
    world.role = "student"
    expect((await post({ kind: "debate", passage })).status).toBe(403)
  })

  it("says what is wrong with a passage without asking the AI", async () => {
    const run = vi.fn()
    world.run = run
    const reply = await post({ kind: "scene", passage })
    expect(reply.status).toBe(400)
    expect((await reply.json()).error).toContain("two people")
    expect(run).not.toHaveBeenCalled()
  })
})
