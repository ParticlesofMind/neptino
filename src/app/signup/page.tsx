'use client'

import { createClient, getSupabaseClientConfigError } from '@/lib/supabase/client'
import Link from 'next/link'
import { BookOpen, Building2, GraduationCap, type LucideIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useBotCheck } from '@/components/auth/bot-check'
import { AUTH_LINK, AuthShell } from '@/components/auth/auth-shell'
import { describeAuthError } from '@/lib/auth-errors'
import { AuthErrorBanner, AuthInput, AuthSelect, AuthSubmitButton } from '@/components/ui/auth-primitives'
import { buttonVariants } from '@/components/ui/button'
import {
  getSignupProvisioning,
  INSTITUTION_TYPE_OPTIONS,
  isSignupIntent,
  type SignupIntent,
} from '@/lib/institutions/core'
import { safeNextPath } from '@/lib/safe-next-path'
import { resolvePostAuthDestination } from '@/lib/institutions/client'
import { meetsMinimumAge, MINIMUM_AGE, TERMS_VERSION } from '@/lib/legal/config'

type PublicSignupIntent = Exclude<SignupIntent, 'join_course'>

const SIGNUP_INTENTS: {
  value: PublicSignupIntent
  label: string
  description: string
  icon: LucideIcon
}[] = [
  {
    value: 'learn_independently',
    label: 'Student',
    description: 'Learn independently, then join teacher-led courses with a link, code, or invite.',
    icon: GraduationCap,
  },
  {
    value: 'create_courses',
    label: 'Teacher',
    description: 'Build courses now. Your workspace can be named or changed later.',
    icon: BookOpen,
  },
  {
    value: 'setup_institution',
    label: 'Admin',
    description: 'Set up a school or organization, then manage courses, access, and teams.',
    icon: Building2,
  },
]

const JOIN_INTENT_COPY = {
  label: 'Continue with an invitation',
  description: 'Use the email address your school, teacher, or organization provided for this access.',
}

const PersonIcon = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
)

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

const BuildingIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" strokeWidth="2"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <path d="M9 22v-4h6v4" />
    <path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01" />
  </svg>
)

const EyeIcon = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const EyeOffIcon = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
)

export default function SignupPage() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [intent, setIntent] = useState<SignupIntent | null>(null)
  const [institutionName, setInstitutionName] = useState('')
  const [institutionType, setInstitutionType] = useState('private_school')
  const [inviteToken, setInviteToken] = useState<string | null>(null)
  const [hasJoinContext, setHasJoinContext] = useState(false)
  const [password, setPassword] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const botCheck = useBotCheck()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [nextPath, setNextPath] = useState<string | null>(null)
  const configError = getSupabaseClientConfigError()
  const router = useRouter()
  const inviteHref = inviteToken ? `/invite/${encodeURIComponent(inviteToken)}` : null
  const loginHref = inviteHref ? `/login?next=${encodeURIComponent(inviteHref)}` : nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search)
      const next = params.get('next')
      const requestedIntent = params.get('intent')
      const token = params.get('invite_token') ?? params.get('token')
      const safeNext = safeNextPath(next)
      const joinContext = requestedIntent === 'join_course' || safeNext?.startsWith('/join/') === true || Boolean(token?.trim())

      setNextPath(safeNext)
      setHasJoinContext(joinContext)
      if (joinContext) {
        setIntent('join_course')
      } else if (isSignupIntent(requestedIntent) && requestedIntent !== 'join_course') {
        setIntent(requestedIntent)
      }
      if (token?.trim()) setInviteToken(token.trim())
      const invitedEmail = params.get('email')
      if (token?.trim() && invitedEmail) setEmail(invitedEmail)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (configError) {
      setError(configError)
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    const oldEnough = meetsMinimumAge(birthDate)
    if (oldEnough === null) {
      setError('Enter your date of birth.')
      return
    }
    if (!oldEnough) {
      setError(`You need to be at least ${MINIMUM_AGE} to create an account. Ask your teacher how you can take part.`)
      return
    }

    if (!intent) {
      setError('Choose Student, Teacher, or Admin to continue.')
      return
    }

    const provisioning = getSignupProvisioning({
      intent,
      firstName,
      lastName,
      institutionName,
      institutionType,
    })

    if (intent === 'setup_institution' && !provisioning.institutionName) {
      setError('Enter a school or organization name.')
      return
    }

    setLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          captchaToken: botCheck.captchaToken,
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath ?? '/')}`,
          data: {
            first_name: firstName,
            last_name: lastName,
            signup_intent: intent,
            user_role: provisioning.legacyRole,
            institution_name: provisioning.institutionName,
            institution_type: provisioning.institutionType,
            invite_token: inviteToken,
            terms_version: TERMS_VERSION,
          },
        },
      })

      botCheck.reset()
      if (error) {
        setError(describeAuthError(error))
        setLoading(false)
      } else if (data.session) {
        const destination = await resolvePostAuthDestination({
          supabase,
          userId: data.session.user.id,
          nextPath,
        })
        router.push(!nextPath && intent === 'create_courses' ? '/teacher' : destination)
      } else {
        setSuccess(true)
        setLoading(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setLoading(false)
    }
  }

  if (success) {
    return (
      <AuthShell
        title="Check your email"
        lead={<>We sent a link to <span className="text-foreground">{email}</span>. Open it to finish setting up your account.</>}
      >
        <Link href={loginHref} className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}>Go to log in</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={hasJoinContext ? 'Join on Neptino' : 'Sign up'}
      wide
      footer={<>Already have an account? <Link href={loginHref} className={AUTH_LINK}>Log in</Link></>}
    >
            <form onSubmit={handleSignup} className="space-y-4">
              {(error || configError) && <AuthErrorBanner message={error ?? configError!} />}

              {hasJoinContext ? (
                <div className="text-center">
                  <p className="text-base font-semibold text-foreground">{JOIN_INTENT_COPY.label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{JOIN_INTENT_COPY.description}</p>
                </div>
              ) : (
                <div>
                  <p className="mb-3 text-base text-foreground">I am a</p>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Profile type">
                    {SIGNUP_INTENTS.map(({ value, label, icon: Icon }) => {
                      const selected = intent === value

                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setIntent(value)}
                          disabled={loading}
                          className={`flex h-[4.25rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 text-center text-xs font-semibold transition-all duration-150 disabled:opacity-50 sm:text-sm ${
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-input text-foreground hover:border-foreground'
                          }`}
                        >
                          <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={2.1} />
                          <span>{label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-3 min-h-11">
                    <p className="text-sm text-muted-foreground">
                      {SIGNUP_INTENTS.find((option) => option.value === intent)?.description
                        ?? 'Select a profile to see how Neptino will set up your account.'}
                    </p>
                  </div>
                </div>
              )}

              {intent === 'create_courses' && (
                <AuthInput
                  type="text"
                  icon={BuildingIcon}
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="Workspace name (optional)"
                  disabled={loading}
                  autoComplete="organization"
                />
              )}

              {intent === 'setup_institution' && (
                <div className="grid gap-3.5">
                  <AuthInput
                    type="text"
                    icon={BuildingIcon}
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    placeholder="School or organization name"
                    required
                    disabled={loading}
                    autoComplete="organization"
                  />
                  <AuthSelect
                    icon={BuildingIcon}
                    value={institutionType}
                    onChange={(e) => setInstitutionType(e.target.value)}
                    disabled={loading}
                    required
                  >
                    {INSTITUTION_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </AuthSelect>
                </div>
              )}

              <AuthInput
                type="text"
                icon={PersonIcon}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
                required
                disabled={loading}
                autoComplete="given-name"
              />
              <AuthInput
                type="text"
                icon={PersonIcon}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name (optional)"
                disabled={loading}
                autoComplete="family-name"
              />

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

              {/* Password with show/hide and generator */}
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {LockIcon}
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password"
                  required
                  disabled={loading}
                  autoComplete="new-password"
                  className="min-h-12 w-full rounded-full border border-input bg-transparent py-2.5 pl-11 pr-14 text-base text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-1 focus:ring-foreground disabled:opacity-50"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    disabled={loading}
                    className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? EyeOffIcon : EyeIcon}
                  </button>

                </div>
              </div>

              <div>
                <label htmlFor="birth-date" className="mb-2 block text-base text-foreground">Date of birth</label>
                <AuthInput
                  id="birth-date"
                  type="date"
                  paddingLeft="pl-4"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                  disabled={loading}
                  autoComplete="bday"
                  aria-describedby="birth-date-note"
                />
                <p id="birth-date-note" className="mt-2 text-sm text-muted-foreground">Used once to check your age. It is not stored.</p>
              </div>

              {botCheck.widget}

              <AuthSubmitButton loading={loading} loadingLabel="Creating account…" disabled={!intent || !botCheck.ready}>
                Sign up
              </AuthSubmitButton>

              <p className="text-sm text-muted-foreground text-center">
                By creating an account, you agree to Neptino&apos;s{' '}
                <a href="/terms" className={AUTH_LINK}>Terms of Use</a>
                {' '}and{' '}
                <a href="/privacy" className={AUTH_LINK}>Privacy Policy</a>.
              </p>
            </form>
    </AuthShell>
  )
}
