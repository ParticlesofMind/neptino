/**
 * Supabase settings. The publishable and secret keys replace the legacy anon and
 * service_role keys, which Supabase is retiring. The legacy names still work so an
 * existing setup keeps running until its variables are renamed.
 *
 * NEXT_PUBLIC_ variables must be written out in full: Next.js inlines them at build time.
 */
export function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || undefined
}

export function getSupabasePublishableKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || undefined
  )
}

/** Server only. Bypasses row level security. */
export function getSupabaseSecretKey(): string | undefined {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || undefined
}
