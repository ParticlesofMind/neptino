import { createClient } from "@supabase/supabase-js"
import { getSupabaseSecretKey, getSupabaseUrl } from "./env"

const MISSING_ADMIN_ENV_ERROR =
  "Supabase admin access is not configured. Set SUPABASE_SECRET_KEY on the server."

export function createAdminClient() {
  const supabaseUrl = process.env.SUPABASE_URL ?? getSupabaseUrl()
  const secretKey = getSupabaseSecretKey()

  if (!supabaseUrl || !secretKey) {
    throw new Error(MISSING_ADMIN_ENV_ERROR)
  }

  return createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
