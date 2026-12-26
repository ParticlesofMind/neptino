'use client'

import { createClient, getSupabaseClientConfigError } from '@/lib/supabase/client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useBotCheck } from '@/components/auth/bot-check'
import { AUTH_LINK, AuthShell } from '@/components/auth/auth-shell'
import { describeAuthError } from '@/lib/auth-errors'
import { AuthErrorBanner, AuthInput, AuthSubmitButton } from '@/components/ui/auth-primitives'
import { safeNextPath } from '@/lib/safe-next-path'
import { resolvePostAuthDestination } from '@/lib/institutions/client'

const EmailIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" strokeWidth="2"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
)

const LockIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" strokeWidth="2"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <circle cx="12" cy="16" r="1" fill="currentColor" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
)

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nextPath, setNextPath] = useState<string | null>(null)
  const router = useRouter()
  const botCheck = useBotCheck()
  const configError = getSupabaseClientConfigError()

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search).get('next')
      setNextPath(safeNextPath(next))
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()

    if (configError) {
      setError(configError)
      return
    }

    setLoading(true)
    setError(null)

    const supabase = createClient()

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: botCheck.captchaToken },
    })
    botCheck.reset()

    if (error) {
      setError(describeAuthError(error))
      setLoading(false)
      return
    }

    try {
      const destination = await resolvePostAuthDestination({
        supabase,
        userId: authData.user.id,
        nextPath,
      })
      router.push(destination)
    } catch (membershipError) {
      setError(membershipError instanceof Error ? membershipError.message : 'Unable to resolve your institution access.')
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Log in"
      footer={
        <>
          New to Neptino?{' '}
          <Link href={nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : "/signup"} className={AUTH_LINK}>Sign up</Link>
        </>
      }
    >
            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-4">
              {(error || configError) && <AuthErrorBanner message={error ?? configError!} />}

              <AuthInput
                type="email"
                icon={EmailIcon}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                required
                disabled={loading}
                autoComplete="email"
              />

              <AuthInput
                type="password"
                icon={LockIcon}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                required
                disabled={loading}
                autoComplete="current-password"
              />

              <div className="flex justify-center">
                <Link
                  href="/forgot-password"
                  className={AUTH_LINK}
                >
                  Forgot your password?
                </Link>
              </div>

              {botCheck.widget}

              <AuthSubmitButton loading={loading} loadingLabel="Logging in…" disabled={!botCheck.ready}>
                Log in
              </AuthSubmitButton>
            </form>

    </AuthShell>
  )
}
