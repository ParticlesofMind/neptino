import { NextResponse } from "next/server"
import { AI_UNAVAILABLE_ERROR } from "@/lib/ai/chat"
import { refuseWhenOverDailyLimit } from "@/lib/ai/daily-limit"
import { askHostedAi, hasHostedAi } from "@/lib/ai/hosts"
import { refuseUnlessTeacher } from "@/lib/auth/api-access"
import { buildDraftMessages, draftProblem, PASSAGE_LIMIT, readDraft, WISH_LIMIT, type DraftKind } from "@/lib/card-draft/draft"

const DRAFT_MAX_TOKENS = 3_500
const DRAFT_TIMEOUT_MS = 60_000

/**
 * POST /api/draft-card
 * A teacher's passage and wish become the content of a scene or debate card.
 */
export async function POST(request: Request) {
  const refusal = await refuseUnlessTeacher()
  if (refusal) return refusal

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const kind: DraftKind | null = body?.kind === "scene" || body?.kind === "debate" ? body.kind : null
  const passage = typeof body?.passage === "string" ? body.passage : ""
  const wish = typeof body?.wish === "string" ? body.wish.slice(0, WISH_LIMIT) : ""
  if (!kind) return NextResponse.json({ error: "Choose a scene or a debate." }, { status: 400 })

  const problem = passage.length > PASSAGE_LIMIT
    ? `This passage is too long. Use up to ${PASSAGE_LIMIT.toLocaleString("en")} characters.`
    : draftProblem(kind, passage)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  if (!hasHostedAi()) return NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })

  const overLimit = await refuseWhenOverDailyLimit("authoring")
  if (overLimit) return overLimit

  const reply = await askHostedAi(buildDraftMessages(kind, passage, wish), {
    maxTokens: DRAFT_MAX_TOKENS,
    timeoutMs: DRAFT_TIMEOUT_MS,
    accept: (text) => readDraft(kind, passage, text) !== null,
  })
  const draft = reply && readDraft(kind, passage, reply)
  return draft
    ? NextResponse.json(draft)
    : NextResponse.json({ error: "No usable draft came back this time. Try again, or try a different passage." }, { status: 503 })
}
