"use client"

import { useRef, useState } from "react"
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile"

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""

/**
 * Cloudflare Turnstile for the forms that call Supabase Auth.
 *
 * Off when no site key is set. Supabase checks the token, so protection starts
 * once Turnstile is also switched on in the Supabase dashboard. A token works
 * once: call `reset` after every attempt.
 */
export function useBotCheck() {
  const ref = useRef<TurnstileInstance>(null)
  const [token, setToken] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  function reset() {
    setToken(null)
    ref.current?.reset()
  }

  const widget = SITE_KEY ? (
    <div>
      <Turnstile
        ref={ref}
        siteKey={SITE_KEY}
        options={{ size: "flexible", theme: "light" }}
        onSuccess={(value) => {
          setFailed(false)
          setToken(value)
        }}
        onExpire={() => setToken(null)}
        onError={() => {
          setToken(null)
          setFailed(true)
        }}
      />
      {failed && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          The check that you are a person could not load. Turn off any content blocker for this page and reload it.
        </p>
      )}
    </div>
  ) : null

  return { widget, captchaToken: token ?? undefined, ready: !SITE_KEY || token !== null, reset }
}
