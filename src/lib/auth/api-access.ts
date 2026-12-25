import { NextResponse } from "next/server"
import { requireAtlasRepositoryAccess } from "@/lib/atlas/server-access"
import { createClient } from "@/lib/supabase/server"

/**
 * Guards for API routes that spend AI credit. Each returns the response to send
 * when access is refused, or null when the caller may go ahead.
 */

export async function refuseUnlessSignedIn(): Promise<NextResponse | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user ? null : NextResponse.json({ error: "Please sign in first." }, { status: 401 })
}

export async function refuseUnlessTeacher(): Promise<NextResponse | null> {
  const access = await requireAtlasRepositoryAccess()
  return access.ok ? null : access.response
}
