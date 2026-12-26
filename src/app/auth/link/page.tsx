"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { AuthShell } from "@/components/auth/auth-shell"
import { resolvePostAuthDestination } from "@/lib/institutions/client"
import { safeNextPath } from "@/lib/safe-next-path"
import { createClient } from "@/lib/supabase/client"

const FAILED = "/auth/auth-code-error"

/**
 * Finishes a link from an email that the iPhone app asked for. The app has no browser to keep a code
 * verifier in, so Supabase puts the session after the #, which only the browser can read.
 */
export default function AuthLinkPage() {
  const router = useRouter()
  const hasStarted = useRef(false)

  useEffect(() => {
    if (hasStarted.current) return
    hasStarted.current = true

    const fragment = new URLSearchParams(window.location.hash.slice(1))
    const next = safeNextPath(new URLSearchParams(window.location.search).get("next"))
    // The tokens must not stay in the address bar or the history.
    window.history.replaceState(null, "", window.location.pathname)

    async function finish() {
      const access_token = fragment.get("access_token")
      const refresh_token = fragment.get("refresh_token")
      if (!access_token || !refresh_token) return FAILED
      const supabase = createClient()
      const { data, error } = await supabase.auth.setSession({ access_token, refresh_token })
      if (error || !data.user) return FAILED
      if (next && next !== "/") return next
      return resolvePostAuthDestination({ supabase, userId: data.user.id, nextPath: null })
    }
    finish().catch(() => FAILED).then((path) => router.replace(path))
  }, [router])

  return <AuthShell title="One moment" lead="Opening your account."><span /></AuthShell>
}
