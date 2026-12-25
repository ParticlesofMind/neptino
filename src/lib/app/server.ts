/** What the iPhone app's endpoints share. The app signs in by itself and sends its access token. */

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env"

export interface AppCaller {
  supabase: SupabaseClient
  userId: string
}

/** The signed-in person, or the response that refuses the call. Row level security applies as on the site. */
export async function appCaller(request: Request): Promise<AppCaller | NextResponse> {
  const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1]
  if (!token) return refuse("Please sign in first.", 401)
  const supabase = createClient(getSupabaseUrl()!, getSupabasePublishableKey()!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data, error } = await supabase.auth.getUser(token)
  if (data.user) return { supabase, userId: data.user.id }
  return error?.status && error.status < 500 ? refuse("Please sign in again.", 401) : refuse("Neptino could not check your account.", 503)
}

export const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Everything here belongs to one person, so nothing between them and Neptino may keep a copy. */
export const reply = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } })
