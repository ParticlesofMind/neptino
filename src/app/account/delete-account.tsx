"use client"

import { useState, type FormEvent } from "react"
import { useBotCheck } from "@/components/auth/bot-check"
import { AuthInput } from "@/components/ui/auth-primitives"
import { Button } from "@/components/ui/button"
import { describeDeletion, type AccountDeletionPreview } from "@/lib/account/deletion"
import { removeRecordings } from "@/lib/student-work/api"
import { createClient } from "@/lib/supabase/client"

const LOG_IN_AGAIN = "To be sure it is you, log out, continue with Apple again, and come back here within ten minutes."
const FAILED = "Your account could not be deleted. Please try again."

/** Checked before any file is removed, a little stricter than the database's own ten minutes. */
async function loggedInJustNow(supabase: ReturnType<typeof createClient>) {
  const { data } = await supabase.auth.getClaims()
  const methods = Array.isArray(data?.claims.amr) ? data.claims.amr : []
  return methods.some((method) => typeof method === "object" && method.method === "oauth" && method.timestamp > Date.now() / 1000 - 540)
}

/** `hasPassword` is false for someone who only ever continued with Apple. */
export function DeleteAccount({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [preview, setPreview] = useState<AccountDeletionPreview | null>(null)
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const botCheck = useBotCheck()

  async function loadPreview() {
    const { data, error } = await createClient().rpc("preview_account_deletion")
    return error ? null : (data as AccountDeletionPreview | null)
  }

  async function start() {
    setLoading(true)
    setError(null)
    const next = await loadPreview()
    setLoading(false)
    if (next) setPreview(next)
    else setError("This could not be loaded. Please try again.")
  }

  async function confirm(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()

    const fail = (message: string) => {
      setError(message)
      setLoading(false)
    }

    // The database only deletes an account within ten minutes of a login.
    if (hasPassword) {
      const { error: passwordError } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken: botCheck.captchaToken },
      })
      botCheck.reset()
      if (passwordError) {
        return fail(passwordError.code === "invalid_credentials" ? "That password is not correct." : passwordError.message)
      }
    } else if (!(await loggedInJustNow(supabase))) {
      return fail(LOG_IN_AGAIN)
    }

    // Things may have changed since the summary was shown, so ask again if they have.
    const latest = await loadPreview()
    if (!latest) return fail(FAILED)
    if (describeDeletion(latest).join() !== describeDeletion(preview!).join() || latest.institutions.some((i) => i.action === "blocked")) {
      setPreview(latest)
      return fail("Something changed in the meantime. Please read the summary again.")
    }

    // Files first: once the account is gone, nobody is allowed to remove them.
    for (let i = 0; i < latest.files.length; i += 100) {
      const { error: fileError } = await supabase.storage.from("courses").remove(latest.files.slice(i, i + 100))
      if (fileError) return fail(FAILED)
    }
    try {
      await removeRecordings()
    } catch {
      return fail(FAILED)
    }

    const { error: deleteError } = await supabase.rpc("delete_my_account")
    if (deleteError) return fail(FAILED)

    await supabase.auth.signOut({ scope: "local" })
    document.cookie = "active_institution_id=; Max-Age=0; path=/; SameSite=Lax"
    window.location.assign("/account/deleted")
  }

  if (!preview) {
    return (
      <>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          You will see exactly what is deleted before you confirm.
        </p>
        <Button variant="outline" className="mt-4" onClick={start} disabled={loading}>
          {loading ? "Checking…" : "Delete my account"}
        </Button>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </>
    )
  }

  const blocked = preview.institutions.filter((i) => i.action === "blocked")
  if (blocked.length > 0) {
    return (
      <p role="alert" className="mt-2 leading-relaxed text-foreground">
        You are the only owner of {blocked.map((i) => i.name).join(", ")}, and other teachers work there. Invite someone as an admin first, or remove the other teachers. Both are on the institution’s Users page. After that you can delete your account.
      </p>
    )
  }

  return (
    <form onSubmit={confirm} className="mt-3 space-y-4">
      <ul className="list-disc space-y-2 pl-5 leading-relaxed text-foreground">
        {describeDeletion(preview).map((line) => <li key={line}>{line}</li>)}
      </ul>
      <p className="leading-relaxed text-muted-foreground">
        This cannot be undone. Student lists that a teacher typed in may still contain your name; ask the teacher to remove it.
      </p>
      {hasPassword && (
        <div className="max-w-sm">
          <label htmlFor="delete-password" className="mb-1.5 block text-sm font-medium text-foreground">Enter your password to confirm</label>
          <AuthInput
            id="delete-password"
            type="password"
            paddingLeft="pl-4"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            disabled={loading}
          />
        </div>
      )}
      {hasPassword && botCheck.widget}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="destructive" disabled={loading || (hasPassword && (!password || !botCheck.ready))}>
          {loading ? "Deleting…" : "Delete my account for good"}
        </Button>
        <Button type="button" variant="outline" disabled={loading} onClick={() => { setPreview(null); setPassword(""); setError(null) }}>
          Keep my account
        </Button>
      </div>
    </form>
  )
}
