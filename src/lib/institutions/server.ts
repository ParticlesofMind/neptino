import type { SupabaseClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import {
  getAreaRedirect,
  groupMembershipRows,
  resolveActiveInstitutionContext,
  type DashboardArea,
  type InstitutionContext,
  type LegacyUserRole,
  type MembershipRow,
} from "@/lib/institutions/core"

export async function loadServerMembershipContexts(
  supabase: SupabaseClient,
  userId: string,
): Promise<InstitutionContext[]> {
  const { data, error } = await supabase
    .from("institution_memberships")
    .select("institution_id, role, status, institutions(id, name, slug, institution_type)")
    .eq("user_id", userId)
    .eq("status", "active")

  if (error) {
    return []
  }

  return groupMembershipRows((data ?? []) as MembershipRow[])
}

export async function resolveServerInstitutionContext(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ current: InstitutionContext | null; all: InstitutionContext[] }> {
  const cookieStore = await cookies()
  const contexts = await loadServerMembershipContexts(supabase, userId)
  const current = resolveActiveInstitutionContext(contexts, cookieStore.get("active_institution_id")?.value ?? null)

  return { current, all: contexts }
}

/** Signed-in access to a dashboard area. Redirects anyone who should not be there. */
export async function requireDashboardArea(area: DashboardArea) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const institutionContext = await resolveServerInstitutionContext(supabase, user.id)
  let profileRole: LegacyUserRole | null = null
  if (!institutionContext.current) {
    const { data: profile } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle()
    profileRole = (profile?.role as LegacyUserRole | null) ?? null
  }

  const destination = getAreaRedirect({ area, ...institutionContext, profileRole })
  if (destination) redirect(destination)

  return { supabase, user, institutionContext }
}
