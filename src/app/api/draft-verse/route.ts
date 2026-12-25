import { NextResponse } from "next/server"
import { AI_UNAVAILABLE_ERROR } from "@/lib/ai/chat"
import { refuseWhenOverDailyLimit } from "@/lib/ai/daily-limit"
import { askHostedAi, hasHostedAi } from "@/lib/ai/hosts"
import { refuseUnlessTeacher } from "@/lib/auth/api-access"
import { WISH_LIMIT } from "@/lib/card-draft/draft"
import { buildVerseMessages, poemProblem, readPoemRequest, readVerseDraft } from "@/lib/card-draft/verse-draft"

const MAX_TOKENS = 2_000
const TIMEOUT_MS = 45_000

/**
 * POST /api/draft-verse
 * A poem with its rhymes marked gets its parts, what students find out, and a line to change.
 */
export async function POST(request: Request) {
  const refusal = await refuseUnlessTeacher()
  if (refusal) return refusal

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const poem = readPoemRequest(body)
  const problem = poem ? poemProblem(poem) : "Paste a poem first."
  if (!poem || problem) return NextResponse.json({ error: problem }, { status: 400 })
  if (!hasHostedAi()) return NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })

  const overLimit = await refuseWhenOverDailyLimit("authoring")
  if (overLimit) return overLimit

  const wish = typeof body?.wish === "string" ? body.wish.slice(0, WISH_LIMIT) : ""
  const reply = await askHostedAi(buildVerseMessages(poem, wish), {
    maxTokens: MAX_TOKENS,
    timeoutMs: TIMEOUT_MS,
    accept: (text) => readVerseDraft(poem, text) !== null,
  })
  const draft = reply && readVerseDraft(poem, reply)
  return draft
    ? NextResponse.json(draft)
    : NextResponse.json({ error: "No usable draft came back this time. Try again in a moment." }, { status: 503 })
}
