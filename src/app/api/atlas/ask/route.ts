import { NextResponse } from "next/server"
import { AI_UNAVAILABLE_ERROR, sendAiChat } from "@/lib/ai/chat"
import { refuseWhenOverDailyLimit } from "@/lib/ai/daily-limit"
import { hasHostedAi } from "@/lib/ai/hosts"
import { appCaller, refuse, type AppCaller } from "@/lib/app/server"
import { buildAtlasMessages, plainReply, type AtlasSelection, type LibraryEntry } from "@/lib/lesson-chat/atlas"
import { parseAtlasRequest } from "@/lib/lesson-chat/request"
import { createClient } from "@/lib/supabase/server"

/** GET /api/atlas/ask: whether an AI is connected, so Atlas is only offered when it can answer. */
export function GET() {
  return NextResponse.json({ connected: hasHostedAi() })
}

const NAME_WORDS = 5

/** The person asking: a lesson page signs in with its cookies, the iPhone app with its token. */
async function whoAsks(request: Request): Promise<AppCaller | NextResponse> {
  if (request.headers.has("authorization")) return appCaller(request)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user ? { supabase, userId: user.id } : refuse("Please sign in first.", 401)
}

/** Entries of the library named by the selection. A lookup that fails costs Atlas a source, not its answer. */
async function lookUp({ supabase }: AppCaller, selection: AtlasSelection | null): Promise<LibraryEntry[]> {
  const name = selection?.text.replace(/[^\p{L}\p{N}\s'’-]/gu, " ").trim() ?? ""
  if (name.length < 4 || name.split(/\s+/).length > NAME_WORDS) return []
  const { data } = await supabase.from("encyclopedia_items").select("title,era_label,summary").ilike("title", `%${name}%`).limit(2)
  return (data ?? []).filter(({ summary }) => summary).map(({ title, era_label, summary }) => ({ title, era: era_label ?? "", summary }))
}

/** Whether this person made the course. Only then does Atlas speak as to a teacher, and may give answers. */
async function isMaker({ supabase, userId }: AppCaller, courseId?: string): Promise<boolean> {
  if (!courseId) return false
  const { data } = await supabase.from("courses").select("id").eq("id", courseId).eq("teacher_id", userId).maybeSingle()
  return data !== null
}

/**
 * POST /api/atlas/ask
 * Atlas for the lesson pages and the iPhone app. Send what the student points at, the card, the
 * lesson, and the talk so far. Each of them may be missing, but not all. Someone making a course also
 * sends its `courseId`.
 */
export async function POST(request: Request) {
  const caller = await whoAsks(request)
  if (caller instanceof Response) return caller

  const asked = parseAtlasRequest(await request.json().catch(() => null))
  const last = asked.messages.at(-1)
  if (last?.role === "assistant" || (!last && !asked.card && !asked.selection)) {
    return NextResponse.json({ error: "Point at something or ask a question." }, { status: 400 })
  }

  const overLimit = await refuseWhenOverDailyLimit("chat", caller.supabase)
  if (overLimit) return overLimit

  const [library, isMaking] = await Promise.all([lookUp(caller, asked.selection), isMaker(caller, asked.courseId)])
  const message = await sendAiChat(buildAtlasMessages(asked, library, isMaking))
  return message
    ? NextResponse.json({ message: plainReply(message) })
    : NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })
}
