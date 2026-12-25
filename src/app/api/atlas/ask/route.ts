import { NextResponse } from "next/server"
import { AI_UNAVAILABLE_ERROR, sendAiChat } from "@/lib/ai/chat"
import { refuseWhenOverDailyLimit } from "@/lib/ai/daily-limit"
import { hasHostedAi } from "@/lib/ai/hosts"
import { appCaller, refuse, type AppCaller } from "@/lib/app/server"
import { buildAtlasMessages, plainReply, type AtlasListener, type AtlasRequest } from "@/lib/lesson-chat/atlas"
import { findInLibrary } from "@/lib/lesson-chat/library"
import { parseAtlasRequest } from "@/lib/lesson-chat/request"
import { createClient } from "@/lib/supabase/server"

const STAFF = new Set(["teacher", "admin", "owner"])

/** GET /api/atlas/ask: whether an AI is connected, so Atlas is only offered when it can answer. */
export function GET() {
  return NextResponse.json({ connected: hasHostedAi() })
}

/** The person asking: a lesson page signs in with its cookies, the iPhone app with its token. */
async function whoAsks(request: Request): Promise<AppCaller | NextResponse> {
  if (request.headers.has("authorization")) return appCaller(request)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user ? { supabase, userId: user.id } : refuse("Please sign in first.", 401)
}

/**
 * Whom Atlas speaks to. A teacher may be given answers, so what the browser says is never enough:
 * the course has to be theirs, or, where no lesson is open, their account has to be a teacher's.
 */
async function whoListens({ supabase, userId }: AppCaller, { courseId, lesson, card, isReview }: AtlasRequest): Promise<AtlasListener> {
  if (!courseId && (lesson || card)) return "student"
  if (courseId) {
    const { data } = await supabase.from("courses").select("id").eq("id", courseId).eq("teacher_id", userId).limit(1)
    if (!data?.length) return "student"
    return isReview && card ? "reviewer" : "maker"
  }
  const [person, schools] = await Promise.all([
    supabase.from("users").select("role").eq("id", userId).limit(1),
    supabase.from("institution_memberships").select("role").eq("user_id", userId).eq("status", "active").limit(50),
  ])
  const roles = [...(person.data ?? []), ...(schools.data ?? [])].map(({ role }) => String(role))
  return roles.some((role) => STAFF.has(role)) ? "teacher" : "student"
}

/**
 * POST /api/atlas/ask
 * Atlas for the lesson pages and the iPhone app. Send what the student points at, the card, the
 * lesson, and the talk so far. Each of them may be missing, but not all. Someone making a course also
 * sends its `courseId`, and with `isReview` the card is a student's work that they are reading. The answer comes with the library entries it could draw on.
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

  const [library, listener] = await Promise.all([findInLibrary(caller.supabase, asked), whoListens(caller, asked)])
  const message = await sendAiChat(buildAtlasMessages(asked, library, listener))
  return message
    ? NextResponse.json({ message: plainReply(message), entries: library.map(({ id, title }) => ({ id, title })) })
    : NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })
}
