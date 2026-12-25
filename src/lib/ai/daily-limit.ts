import type { SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { AI_UNAVAILABLE_ERROR } from "./chat"

/** "chat" is students talking to the lesson; "authoring" is teachers making content. */
export type AiAllowance = "chat" | "authoring"

export const AI_DAILY_LIMIT_CODE = "AI_DAILY_LIMIT"

/**
 * Counts one AI request against today's limits, which live in the database.
 * Returns the response to send when the limit is reached, or null to go ahead.
 * If the count cannot be checked, the request is refused, so spending stays bounded.
 * The iPhone app has no cookies: for its calls, pass the client that carries its sign-in.
 */
export async function refuseWhenOverDailyLimit(kind: AiAllowance, caller?: SupabaseClient): Promise<NextResponse | null> {
  const supabase = caller ?? await createClient()
  const { data, error } = await supabase.rpc("consume_ai_allowance", { p_kind: kind })
  if (data === "ok") return null

  if (data === "person_limit") {
    return NextResponse.json(
      { error: "You have reached today's AI limit. It starts again tomorrow.", code: AI_DAILY_LIMIT_CODE },
      { status: 429 },
    )
  }

  console.error("[ai] request refused:", error?.message ?? data)
  return NextResponse.json({ error: AI_UNAVAILABLE_ERROR }, { status: 503 })
}
