"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { buttonVariants } from "@/components/ui/button"
import { setActiveInstitution } from "@/lib/institutions/client"
import { createClient } from "@/lib/supabase/client"

export function AcceptInvite({
  token,
  role,
  institutionName,
  emailMatches,
  signedInEmail,
}: {
  token: string
  role: "teacher" | "admin"
  institutionName: string
  emailMatches: boolean
  signedInEmail: string
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!emailMatches) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg border border-border bg-muted/20 px-4 py-4 text-sm leading-relaxed text-foreground">
          You are signed in as {signedInEmail}. Sign out, then open this link again with the invited email address.
        </p>
        <SignOutButton />
      </div>
    )
  }

  async function accept() {
    setPending(true)
    setError(null)
    try {
      const { data, error: acceptError } = await createClient().rpc("accept_institution_invite", { p_token: token })
      if (acceptError) throw new Error(acceptError.message)
      await setActiveInstitution(data as string)
      router.push(role === "admin" ? "/admin" : "/teacher")
      router.refresh()
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : "Unable to accept this invitation.")
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => void accept()}
        disabled={pending}
        className={buttonVariants({ variant: "primary", size: "md", className: "w-full" })}
      >
        {pending ? "Joining…" : `Join ${institutionName}`}
      </button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
