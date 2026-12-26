import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { PublicShell } from "@/components/layout/public-shell"
import { createClient } from "@/lib/supabase/server"
import { DeleteAccount } from "./delete-account"
import { DownloadData } from "./download-data"

export const metadata: Metadata = { title: "Your account | Neptino" }

export default async function AccountPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.email) redirect("/login?next=/account")

  return (
    <PublicShell hideNavActions>
      <div className="mx-auto w-full max-w-2xl px-5 py-12">
        <Link href="/select-institution" className="in-app:hidden text-sm text-primary hover:underline">Back to Neptino</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground">Your account</h1>
        <p className="mt-2 break-words text-sm text-muted-foreground">Signed in as {user.email}</p>

        <section className="mt-10 border-t border-border pt-8">
          <h2 className="text-xl font-semibold text-foreground">Download your data</h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Get a file with your account details, memberships, the courses you joined, the work you did in them, and the courses you teach with their lessons. If you teach, it includes your student lists, so keep it safe.
          </p>
          <DownloadData />
        </section>

        <section className="mt-10 border-t border-border pt-8">
          <h2 className="text-xl font-semibold text-foreground">Delete your account</h2>
          <DeleteAccount email={user.email} hasPassword={user.identities?.some((identity) => identity.provider === "email") ?? true} />
        </section>
      </div>
    </PublicShell>
  )
}
