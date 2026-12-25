import Link from "next/link"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { buttonVariants } from "@/components/ui/button"
import { formatInstitutionRoles } from "@/lib/institutions/core"
import { requireDashboardArea } from "@/lib/institutions/server"
import { ProfileForm } from "./profile-form"

export default async function TeacherSettingsPage() {
  const { supabase, user, institutionContext } = await requireDashboardArea("teacher")
  const { data: profile, error } = await supabase.from("users").select("first_name, last_name").eq("id", user.id).maybeSingle()

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <section aria-labelledby="profile-heading" className="rounded-2xl bg-background p-5">
        <h2 id="profile-heading" className="text-lg font-semibold">Your name</h2>
        {error || !profile ? (
          <p role="alert" className="mt-2 text-destructive">Your profile could not be loaded. Reload the page to try again.</p>
        ) : (
          <ProfileForm userId={user.id} firstName={profile.first_name ?? ""} lastName={profile.last_name ?? ""} />
        )}
      </section>

      {institutionContext.all.length > 0 && (
        <section aria-labelledby="workspaces-heading" className="rounded-2xl bg-background p-5">
          <h2 id="workspaces-heading" className="text-lg font-semibold">Where you teach</h2>
          <ul className="mt-2 divide-y divide-border">
            {institutionContext.all.map((entry) => (
              <li key={entry.institutionId} className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0">{entry.institutionName}</span>
                <span className="shrink-0 text-[15px] text-muted-foreground">{formatInstitutionRoles(entry.roles)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="account-heading" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-background p-5">
        <div className="min-w-0">
          <h2 id="account-heading" className="text-lg font-semibold">Account</h2>
          <p className="mt-0.5 break-words text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/account" className={buttonVariants({ variant: "outline" })}>Your data and account</Link>
          <SignOutButton labelled />
        </div>
      </section>
    </div>
  )
}
