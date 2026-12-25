import Link from "next/link"
import { UserRound } from "lucide-react"

export function AccountLink() {
  return (
    <Link
      href="/account"
      aria-label="Your account"
      className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary pointer-coarse:min-h-11"
    >
      <UserRound className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Account</span>
    </Link>
  )
}
