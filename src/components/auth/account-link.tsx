import Link from "next/link"
import { UserRound } from "lucide-react"

export function AccountLink() {
  return (
    <Link
      href="/account"
      aria-label="Your account"
      className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:border-primary/30 hover:bg-muted/50 hover:text-foreground"
    >
      <UserRound className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Account</span>
    </Link>
  )
}
