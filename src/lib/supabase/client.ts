import { createBrowserClient } from '@supabase/ssr'
import { getSupabasePublishableKey, getSupabaseUrl } from './env'

const MISSING_ENV_ERROR_MESSAGE =
  'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your .env.local, then restart the Next.js dev server.'

export function getSupabaseClientConfigError(): string | null {
  const hasUrl = Boolean(getSupabaseUrl())
  const hasKey = Boolean(getSupabasePublishableKey())

  if (hasUrl && hasKey) {
    return null
  }

  return MISSING_ENV_ERROR_MESSAGE
}

export function createClient() {
  const configError = getSupabaseClientConfigError()

  if (configError) {
    throw new Error(configError)
  }

  return createBrowserClient(
    getSupabaseUrl()!,
    getSupabasePublishableKey()!
  )
}
