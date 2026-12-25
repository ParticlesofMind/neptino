'use client'
import { createClient, getSupabaseClientConfigError } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'

/** Shows only the icon on a phone, where it shares the top bar, unless `labelled`. */
export function SignOutButton({ labelled = false }: { labelled?: boolean }) {
  const router = useRouter()

  const handleSignOut = async () => {
    const configError = getSupabaseClientConfigError()
    if (configError) {
      console.error(configError)
      return
    }

    const supabase = createClient()
    await supabase.auth.signOut()
    document.cookie = "active_institution_id=; Max-Age=0; path=/; SameSite=Lax"
    router.refresh()
    router.push('/login')
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      aria-label="Sign out"
      className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:min-h-11"
    >
      <LogOut className="h-3.5 w-3.5" />
      <span className={labelled ? undefined : "hidden sm:inline"}>Sign out</span>
    </button>
  )
}
