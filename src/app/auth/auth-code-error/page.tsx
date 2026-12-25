import Link from "next/link"
import { PublicShell } from "@/components/layout/public-shell"
import { buttonVariants } from "@/components/ui/button"

export default function AuthCodeErrorPage() {
  return (
    <PublicShell hideNavActions>
      <div className="flex min-h-[calc(100vh-3.75rem-56px)] items-center justify-center bg-muted/30 px-4 py-14">
        <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-sm md:p-8">
          <h1 className="text-2xl font-semibold text-foreground">This link did not work</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            It may have expired, been used already, or been opened in a different browser. If you were confirming your email address, try signing in: it may already be confirmed.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link href="/login" className={buttonVariants({ variant: "primary", size: "md" })}>Sign in</Link>
            <Link href="/forgot-password" className={buttonVariants({ variant: "outline", size: "md" })}>Reset password</Link>
          </div>
        </div>
      </div>
    </PublicShell>
  )
}
