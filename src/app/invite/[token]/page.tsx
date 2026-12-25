import Link from "next/link"
import { LogIn, UserPlus } from "lucide-react"
import { PublicShell } from "@/components/layout/public-shell"
import { buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { AcceptInvite } from "./accept-invite"

type InvitePreview = { institution_name: string; email: string; role: "teacher" | "admin" }

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()
  const [{ data }, { data: auth }] = await Promise.all([
    supabase.rpc("preview_institution_invite", { p_token: token }).maybeSingle(),
    supabase.auth.getUser(),
  ])
  const invite = data as InvitePreview | null
  const signedInEmail = auth.user?.email ?? null
  const invitePath = `/invite/${encodeURIComponent(token)}`

  return (
    <PublicShell hideNavActions>
      <div className="flex min-h-[calc(100vh-3.75rem-56px)] items-center justify-center bg-muted/30 px-4 py-14">
        <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-sm md:p-8">
          {!invite ? (
            <>
              <h1 className="text-2xl font-semibold text-foreground">This invitation is no longer valid</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                It may have expired, been cancelled or already been used. Ask the person who invited you for a new link.
              </p>
              <Link href="/login" className={buttonVariants({ variant: "outline", size: "md", className: "mt-6 w-full" })}>
                Go to sign in
              </Link>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold text-foreground">Join {invite.institution_name}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                You are invited as {invite.role === "admin" ? "an admin" : "a teacher"}, using{" "}
                <span className="font-medium text-foreground">{invite.email}</span>. Courses you create for{" "}
                {invite.institution_name} can be seen by its teachers and managed by its admins.
              </p>

              <div className="mt-6">
                {!signedInEmail ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Link
                      href={`/signup?invite_token=${encodeURIComponent(token)}&email=${encodeURIComponent(invite.email)}`}
                      className={buttonVariants({ variant: "primary", size: "md" })}
                    >
                      <UserPlus className="h-4 w-4" />
                      Create account
                    </Link>
                    <Link
                      href={`/login?next=${encodeURIComponent(invitePath)}`}
                      className={buttonVariants({ variant: "outline", size: "md" })}
                    >
                      <LogIn className="h-4 w-4" />
                      Sign in
                    </Link>
                  </div>
                ) : (
                  <AcceptInvite
                    token={token}
                    role={invite.role}
                    institutionName={invite.institution_name}
                    emailMatches={signedInEmail.toLowerCase() === invite.email.toLowerCase()}
                    signedInEmail={signedInEmail}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </PublicShell>
  )
}
