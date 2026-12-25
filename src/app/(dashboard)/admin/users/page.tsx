import { requireDashboardArea } from "@/lib/institutions/server"
import { MembersClient, type InviteRow, type MemberRow } from "./members-client"

export default async function AdminUsersPage() {
  const { supabase, user, institutionContext } = await requireDashboardArea("admin")
  const institution = institutionContext.current

  if (!institution) {
    return (
      <p className="rounded-lg border border-border bg-background px-5 py-8 text-sm text-muted-foreground">
        Your account is not linked to a school or organization yet, so there are no members to show.
      </p>
    )
  }

  const args = { p_institution_id: institution.institutionId }
  const [members, invites] = await Promise.all([
    supabase.rpc("list_institution_members", args),
    supabase.rpc("list_institution_invites", args),
  ])

  return (
    <MembersClient
      key={institution.institutionId}
      institutionId={institution.institutionId}
      institutionName={institution.institutionName}
      isOwner={institution.roles.includes("owner")}
      currentUserId={user.id}
      members={(members.data as MemberRow[] | null) ?? []}
      invites={(invites.data as InviteRow[] | null) ?? []}
      loadError={members.error?.message ?? invites.error?.message ?? null}
    />
  )
}
