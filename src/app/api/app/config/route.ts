import { NextResponse } from "next/server"
import { MINIMUM_AGE, TERMS_VERSION } from "@/lib/legal/config"
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env"

/** What the iPhone app needs before anyone signs in. All of it is already public in the site's own pages. */
export function GET() {
  return NextResponse.json({
    supabaseUrl: getSupabaseUrl(),
    supabaseKey: getSupabasePublishableKey(),
    /** The app then signs people in on the site's own page, which shows the check. */
    botCheck: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY),
    /** What someone agrees to, and how old they must be, when they sign up in the app itself. */
    termsVersion: TERMS_VERSION,
    minimumAge: MINIMUM_AGE,
  })
}
